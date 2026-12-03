<?php

declare(strict_types=1);

namespace Grav\Theme;

use Grav\Common\Page\Interfaces\PageInterface;
use Grav\Common\Theme;
use Twig\TwigFunction;

class Wingspread extends Theme
{
    /** Page templates that make up a documentation tree. */
    private const array DOCS_TEMPLATES = ['docs', 'chapter'];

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
