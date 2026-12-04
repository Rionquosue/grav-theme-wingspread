<?php

declare(strict_types=1);

namespace Grav\Theme;

use Grav\Common\Page\Interfaces\PageInterface;
use Grav\Common\Page\Media;
use Grav\Common\Page\Medium\Medium;
use Grav\Common\Theme;
use Twig\TwigFunction;

class Wingspread extends Theme
{
    /** Page templates that make up a documentation tree. */
    private const array DOCS_TEMPLATES = ['docs', 'chapter'];

    /** Site Media library folders already loaded, by path under `media://`. */
    private array $mediaFolders = [];

    public static function getSubscribedEvents(): array
    {
        return [
            'onTwigInitialized' => ['onTwigInitialized', 0],
        ];
    }

    public function onTwigInitialized(): void
    {
        $twig = $this->grav['twig']->twig();
        $twig->addFunction(new TwigFunction('docs_root', $this->docsRoot(...)));
        $twig->addFunction(new TwigFunction('docs_sequence', $this->docsSequence(...)));
        $twig->addFunction(new TwigFunction('docs_trail', $this->docsTrail(...)));
        $twig->addFunction(new TwigFunction('page_media', $this->pageMedia(...)));
        $twig->addFunction(new TwigFunction('media_item', $this->mediaItem(...)));
    }

    /**
     * A page's images and videos, in order, from a media picker field in its header.
     * Each item is a file in the page's own folder, a `media://` file from the site Media library,
     * or a URL. With the field empty, every image and video in the page's folder.
     * Items that can't be found, and files that are not images or videos, are left out.
     * `medium` is the Grav medium, for resizing; it is null for a URL.
     *
     * @return list<array{url: string, type: string, alt: string, description: string, width: int, height: int, medium: ?Medium}>
     */
    public function pageMedia(PageInterface $page, string $field): array
    {
        $header = (array) $page->header();
        $items = $header[$field] ?? null;
        if (\is_string($items)) {
            $items = array_map('trim', explode(',', $items));
        }

        $media = [];
        if (\is_array($items) && $items !== []) {
            foreach ($items as $item) {
                $entry = $this->mediaItem((string) $item, $page);
                if ($entry !== null) {
                    $media[] = $entry;
                }
            }
        } else {
            foreach ($page->media()->all() as $medium) {
                $media[] = $this->mediumEntry($medium);
            }
        }

        return array_values(array_filter($media, static fn (array $m): bool => \in_array($m['type'], ['image', 'video'], true)));
    }

    /**
     * One media picker value: a `media://` file from the site Media library, a URL,
     * or, with a page, a file in that page's folder. Null when it can't be found.
     *
     * @return array{url: string, type: string, alt: string, description: string, width: int, height: int, medium: ?Medium}|null
     */
    public function mediaItem(string $item, ?PageInterface $page = null): ?array
    {
        $item = trim($item);
        if ($item === '') {
            return null;
        }
        if (preg_match('#^(https?:)?//#i', $item)) {
            return $this->urlEntry($item);
        }
        if (str_starts_with($item, 'media://')) {
            $path = substr($item, 8);
            $dir = str_contains($path, '/') ? substr($path, 0, strrpos($path, '/')) : '';
            if (!\array_key_exists($dir, $this->mediaFolders)) {
                $found = $this->grav['locator']->findResource('media://' . $dir, true);
                $this->mediaFolders[$dir] = \is_string($found) && is_dir($found) ? new Media($found) : null;
            }
            $medium = $this->mediaFolders[$dir]?->get(basename($path));
        } else {
            $medium = $page?->media()->get($item);
        }

        return $medium instanceof Medium ? $this->mediumEntry($medium) : null;
    }

    /** @return array{url: string, type: string, alt: string, description: string, width: int, height: int, medium: ?Medium} */
    private function mediumEntry(Medium $medium): array
    {
        return [
            'url' => (string) $medium->url(),
            'type' => (string) $medium->get('type'),
            'alt' => (string) ($medium->get('alt') ?? ''),
            'description' => (string) ($medium->get('description') ?? ''),
            'width' => (int) ($medium->get('width') ?? 0),
            'height' => (int) ($medium->get('height') ?? 0),
            'medium' => $medium,
        ];
    }

    /** @return array{url: string, type: string, alt: string, description: string, width: int, height: int, medium: ?Medium} */
    private function urlEntry(string $url): array
    {
        $extension = strtolower(pathinfo((string) parse_url($url, PHP_URL_PATH), PATHINFO_EXTENSION));
        $type = \in_array($extension, ['mp4', 'webm', 'ogv', 'mov', 'm4v'], true) ? 'video' : 'image';

        return ['url' => $url, 'type' => $type, 'alt' => '', 'description' => '', 'width' => 0, 'height' => 0, 'medium' => null];
    }

    /**
     * The top page of the documentation tree the given page belongs to.
     */
    public function docsRoot(PageInterface $page): PageInterface
    {
        while (($parent = $page->parent()) && $this->isDocsPage($parent)) {
            $page = $parent;
        }

        return $page;
    }

    /**
     * Every visible page of a documentation tree in reading order (depth first, folder order).
     *
     * @return list<PageInterface>
     */
    public function docsSequence(PageInterface $root): array
    {
        $sequence = [$root];
        foreach ($root->children()->visible() as $child) {
            array_push($sequence, ...$this->docsSequence($child));
        }

        return $sequence;
    }

    /**
     * Pages from the documentation root down to the given page, for breadcrumbs.
     *
     * @return list<PageInterface>
     */
    public function docsTrail(PageInterface $page): array
    {
        $trail = [$page];
        while (($parent = $page->parent()) && $this->isDocsPage($parent)) {
            array_unshift($trail, $parent);
            $page = $parent;
        }

        return $trail;
    }

    private function isDocsPage(PageInterface $page): bool
    {
        return \in_array($page->template(), self::DOCS_TEMPLATES, true);
    }
}
