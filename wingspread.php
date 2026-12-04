<?php

declare(strict_types=1);

namespace Grav\Theme;

use Grav\Common\Page\Interfaces\PageInterface;
use Grav\Common\Page\Media;
use Grav\Common\Page\Medium\Medium;
use Grav\Common\Theme;
use Grav\Common\File\CompiledYamlFile;
use Grav\Common\Utils;
use Twig\TwigFunction;

class Wingspread extends Theme
{
    /** Page templates that make up a documentation tree. */
    private const array DOCS_TEMPLATES = ['docs', 'chapter'];

    /**
     * Font settings, in the order they are written to the page, with the elements each applies to.
     * `default` is the fallback for every other setting.
     */
    /** Selectors for a setting's font size where they differ from FONT_TARGETS (elements that set their own size). */
    private const array SIZE_TARGETS = [
        'h1' => 'h1, .uk-h1, .uk-article-title, .ws-chapter h1',
        'navbar' => '.uk-navbar-nav > li > a, .uk-navbar-toggle, .ws-mobile-nav .uk-nav > li > a, .ws-afterdark .afterdark-toggle',
        'footer' => '.ws-footer, .ws-footer .uk-subnav > * > :first-child',
    ];

    private const array FONT_TARGETS = [
        'default' => 'html',
        'body' => 'body',
        'h1' => 'h1, .uk-h1',
        'h2' => 'h2, .uk-h2',
        'h3' => 'h3, .uk-h3',
        'h4' => 'h4, .uk-h4',
        'h5' => 'h5, .uk-h5',
        'h6' => 'h6, .uk-h6',
        'code' => 'code, kbd, pre, samp, pre code, :not(pre) > code, :not(pre) > kbd, :not(pre) > samp',
        'navbar' => '.uk-navbar-nav > li > a, .uk-navbar-item, .uk-navbar-toggle, .ws-mobile-nav .uk-nav > li > a',
        'logo' => '.uk-navbar-item.uk-logo',
        'footer' => '.ws-footer',
        'buttons' => '.uk-button',
        'cards' => '.card',
    ];

    /** Font file formats by extension. */
    private const array FONT_FORMATS = ['woff2' => 'woff2', 'woff' => 'woff', 'ttf' => 'truetype', 'otf' => 'opentype'];

    /** Weights named in font file names, longest names first so "ExtraBold" is not read as "Bold". */
    private const array FONT_WEIGHTS = [
        'extralight' => 200, 'ultralight' => 200, 'extrabold' => 800, 'ultrabold' => 800,
        'semibold' => 600, 'demibold' => 600, 'hairline' => 100, 'regular' => 400, 'medium' => 500,
        'normal' => 400, 'black' => 900, 'heavy' => 900, 'light' => 300, 'thin' => 100, 'bold' => 700,
    ];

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
        $twig->addFunction(new TwigFunction('theme_fonts_css', $this->fontsCss(...)));
        $twig->addFunction(new TwigFunction('theme_colors_css', $this->colorsCss(...)));
        $twig->addFunction(new TwigFunction('site_favicon', $this->siteFavicon(...)));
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
     * The favicon set in Admin2 (Settings, Site Defaults, Branding, Favicon), as its URL and MIME type.
     * Admin2 keeps the file name in `admin-next.ui.branding.favicon` and the file in `user/media/admin-next/`.
     * Null when no favicon is set or its file is missing.
     *
     * @return array{url: string, type: string}|null
     */
    public function siteFavicon(): ?array
    {
        $name = $this->grav['config']->get('admin-next.ui.branding.favicon');
        if ($name === null) {
            $file = $this->grav['locator']->findResource('config://admin-next.yaml', true);
            if (\is_string($file) && is_file($file)) {
                $name = CompiledYamlFile::instance($file)->content()['ui']['branding']['favicon'] ?? null;
            }
        }
        $name = basename(trim((string) $name));
        if ($name === '' || $name === '.') {
            return null;
        }
        $path = $this->grav['locator']->findResource('user://media/admin-next/' . $name, false);
        if (!\is_string($path) || !is_file(GRAV_ROOT . '/' . $path)) {
            return null;
        }

        $extension = strtolower(pathinfo($name, PATHINFO_EXTENSION));
        $type = (string) $this->grav['config']->get("media.types.{$extension}.mime", '');
        if ($extension === 'ico') {
            $type = 'image/x-icon';
        }
        $url = rtrim((string) Utils::url('/'), '/') . '/' . implode('/', array_map('rawurlencode', explode('/', $path)));

        return ['url' => $url, 'type' => $type];
    }

    /**
     * CSS for the Colours settings: a :root rule setting --ws-<name> for each colour that has a value.
     * Values with characters a CSS colour can't contain are skipped.
     */
    public function colorsCss(): string
    {
        $declarations = [];
        foreach ((array) $this->grav['config']->get('themes.wingspread.colors', []) as $name => $value) {
            $value = trim((string) $value);
            if (!preg_match('/^[a-z0-9_]+$/', (string) $name) || $value === '' || !preg_match('/^[#a-zA-Z0-9(),.%\s\/-]+$/', $value)) {
                continue;
            }
            if ($name === 'kb_chapter_rule') {
                $value = "linear-gradient({$value}, {$value})";
            }
            $declarations[] = '--ws-' . str_replace('_', '-', $name) . ': ' . $value . ';';
        }

        return $declarations ? ':root { ' . implode(' ', $declarations) . ' }' : '';
    }

    /**
     * CSS for the Fonts settings: an @font-face for each picked file, a font-family rule for each setting,
     * and a font-size rule (in pt) for each setting with a size.
     * A setting with no font uses Default; with Default empty too, the only setting that has a font;
     * otherwise the theme's own font.
     */
    public function fontsCss(): string
    {
        $config = (array) $this->grav['config']->get('themes.wingspread.fonts', []);
        $sizes = (array) $this->grav['config']->get('themes.wingspread.font_size', []);
        $faces = [];
        $sizeRules = [];
        $set = [];
        foreach (array_keys(self::FONT_TARGETS) as $name) {
            $files = $config[$name] ?? [];
            $files = \is_string($files) ? array_map('trim', explode(',', $files)) : (array) $files;
            $sources = [];
            foreach ($files as $file) {
                $face = $this->fontFace("ws-font-{$name}", (string) $file);
                if ($face !== null) {
                    $sources[] = $face;
                }
            }
            if ($sources !== []) {
                $faces[] = implode("\n", $sources);
                $set[] = $name;
            }
        }
        $rules = [];
        foreach (self::FONT_TARGETS as $name => $selector) {
            $size = $sizes[$name] ?? null;
            if (is_numeric($size) && $size > 0 && $size <= 500) {
                $sizeRules[] = (self::SIZE_TARGETS[$name] ?? $selector) . ' { font-size: ' . (0 + $size) . 'pt; }';
            }
            if ($set === []) {
                continue;
            }
            $font = match (true) {
                \in_array($name, $set, true) => $name,
                \in_array('default', $set, true) => 'default',
                \count($set) === 1 => $set[0],
                default => null,
            };
            if ($font !== null) {
                $generic = $name === 'code' ? 'monospace' : 'sans-serif';
                $rules[] = "{$selector} { font-family: \"ws-font-{$font}\", {$generic}; }";
            }
        }

        return trim(implode("\n", $faces) . "\n" . implode("\n", $rules) . "\n" . implode("\n", $sizeRules));
    }

    /**
     * An @font-face for one `media://` font file. Its weight and style come from the file name
     * (such as `Inter-SemiBoldItalic.woff2`); a name with `Variable` or `[wght` covers weights 100 to 900.
     */
    private function fontFace(string $family, string $item): ?string
    {
        $item = trim($item);
        $extension = strtolower(pathinfo($item, PATHINFO_EXTENSION));
        if (!str_starts_with($item, 'media://') || !isset(self::FONT_FORMATS[$extension])) {
            return null;
        }
        $path = $this->grav['locator']->findResource($item, false);
        if (!\is_string($path) || !is_file(GRAV_ROOT . '/' . $path)) {
            return null;
        }

        $url = rtrim((string) Utils::url('/'), '/') . '/' . implode('/', array_map('rawurlencode', explode('/', $path)));
        $name = strtolower(pathinfo($item, PATHINFO_FILENAME));
        $weight = '400';
        if (preg_match('/variable|\\[wght/', $name)) {
            $weight = '100 900';
        } else {
            foreach (self::FONT_WEIGHTS as $word => $value) {
                if (str_contains($name, $word)) {
                    $weight = (string) $value;
                    break;
                }
            }
        }
        $style = preg_match('/italic|oblique/', $name) ? 'italic' : 'normal';
        $format = self::FONT_FORMATS[$extension];

        return "@font-face { font-family: \"{$family}\"; src: url(\"{$url}\") format(\"{$format}\"); font-weight: {$weight}; font-style: {$style}; font-display: swap; }";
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
