<?php

declare(strict_types=1);

namespace Grav\Theme;

use Grav\Common\Data\Blueprint;
use Grav\Common\Grav;
use Grav\Common\Page\Interfaces\PageInterface;
use Grav\Common\Page\Media;
use Grav\Common\Page\Medium\Medium;
use Grav\Common\Theme;
use Grav\Common\File\CompiledYamlFile;
use Grav\Common\Utils;
use Grav\Common\Cache;
use Grav\Common\Filesystem\Folder;
use Grav\Framework\Psr7\Response;
use Twig\TwigFunction;
use RocketTheme\Toolbox\Event\Event;
use Symfony\Component\Yaml\Yaml;

class Wingspread extends Theme
{
    /** Page templates that make up a documentation tree. */
    private const array DOCS_TEMPLATES = ['docs', 'chapter'];

    /**
     * Font settings, in the order they are written to the page, with the elements each sets the font of.
     * A setting with no font uses the first setting in FONT_FALLBACK that has one; with none, the theme font.
     */
    private const array FONT_TARGETS = [
        'body' => 'html',
        'heading' => 'h1, h2, h3, h4, h5, h6, .uk-h1, .uk-h2, .uk-h3, .uk-h4, .uk-h5, .uk-h6, .uk-heading-small, .uk-heading-medium, .uk-heading-large, .uk-heading-xlarge, .uk-heading-2xlarge, .uk-heading-3xlarge',
        'code' => 'code, kbd, pre, samp, pre code, :not(pre) > code, :not(pre) > kbd, :not(pre) > samp',
        'navbar' => '.uk-navbar-nav > li > a, .uk-navbar-item, .uk-navbar-toggle, .ws-mobile-nav .uk-nav > li > a, .ws-nav__dropdown, .ws-mobile-nav .uk-nav-sub',
        'logo' => '.uk-navbar-item.uk-logo',
        'card_subtext' => '.card',
        'card_name' => '.card .card__title',
    ];

    /** Where a font setting with no font of its own takes its font from, nearest first. */
    private const array FONT_FALLBACK = [
        'body' => [],
        'heading' => ['body'],
        'code' => [],
        'navbar' => ['body'],
        'logo' => ['heading', 'body'],
        'card_subtext' => ['body'],
        'card_name' => ['heading', 'body'],
    ];

    /** Selectors for a setting's font size where they differ from FONT_TARGETS (elements that set their own size). */
    private const array SIZE_TARGETS = [
        'body' => 'body',
        // Prefixed to outrank the bar's own em sizes in css/base.style.css.
        // Sub-menus: their chevron buttons, the bar's dropdowns and the collapsed menu's roll-outs (whose
        // links are a step smaller, in em; css/base.style.css).
        'navbar' => '.ws-header .ws-header__bar :is(.uk-navbar-nav > li > a, .uk-navbar-toggle, .ws-nav__parent > .ws-sub-button, .ws-nav__dropdown), .ws-mobile-nav .uk-nav > li > a, .ws-mobile-nav .ws-nav__parent > :is(.ws-sub-button, .uk-nav-sub), .ws-header .ws-header__bar .ws-afterdark .afterdark-toggle',
        'logo' => '.ws-header__bar .uk-logo',
        'card_subtext' => '.card .card__subtitle',
    ];

    /**
     * Heading levels and their selectors, with each level's size as a share of Heading 1's (the theme's
     * desktop sizes: 2.625, 2, 1.5, 1.25, 1 and 0.875rem). Heading Size is Heading 1's size.
     */
    private const array HEADING_SIZES = [
        'h1, .uk-h1, .uk-article-title, .ws-chapter h1' => 1,
        'h2, .uk-h2' => 2 / 2.625,
        'h3, .uk-h3' => 1.5 / 2.625,
        'h4, .uk-h4' => 1.25 / 2.625,
        'h5, .uk-h5' => 1 / 2.625,
        'h6, .uk-h6' => 0.875 / 2.625,
    ];

    /**
     * The shipped palette (also the Colours panel's defaults in blueprints.yaml), saved as
     * `palette.<key>`. Each becomes `--ws-<key>`, with underscores as dashes.
     */
    public const array PALETTE = [
        'background' => '#121220',
        'card_surface' => '#202443',
        'dark_surface' => '#121E29',
        'control_fill' => '#352B28',
        'control_border' => '#D9BF97',
        'control_text' => '#D9BF97',
        'active_button' => '#AD8753',
        'active_button_text' => '#FFFFFF',
        'accent' => '#EAB308',
        'highlight' => '#FEE78A',
        'selected_content' => '#FF3D5A',
        'detail_accent' => '#BA4438',
        'body_text' => '#E3E3DB',
        'header_text' => '#E3E3DB',
        'link_text' => '#C5ADD2',
        'highlight_text' => '#E3E3DB',
        'nav_text' => '#FEE78A',
        'nav_active_text' => '#EAB308',
        'banner_top' => '#0E0B23',
        'banner_bottom' => '#2C1966',
        'kb_notice_text' => '#666666',
        'kb_notice_label_text' => '#FFFFFF',
        'kb_info_bar' => '#F0B37E',
        'kb_info_bg' => '#FFF2DB',
        'kb_warning_bar' => '#D9534FCC',
        'kb_warning_bg' => '#FAE2E2',
        'kb_note_bar' => '#6AB0DE',
        'kb_note_bg' => '#E7F2FA',
        'kb_tip_bar' => '#5CB85CCC',
        'kb_tip_bg' => '#E6F9E6',
    ];

    /** The navigation bar's divider (and the chapter underline): colours and their positions in %. */
    public const array DIVIDER = [
        ['color' => '#0A0A1A', 'position' => 0],
        ['color' => '#2E1A6A', 'position' => 20],
        ['color' => '#FF3D5A', 'position' => 40],
        ['color' => '#FFB347', 'position' => 60],
        ['color' => '#FFF3C2', 'position' => 80],
        ['color' => '#3A1A5A', 'position' => 100],
    ];

    /**
     * Where each text role is used, for the fine black edge white and near-white text gets so it reads
     * over any background (see colorsCss()). The navigation bar is left out whatever its colours.
     * In this order: later, more specific selectors override what earlier ones pass down.
     */
    private const array EDGE_TARGETS = [
        'body_text' => 'html',
        'header_text' => 'h1, h2, h3, h4, h5, h6, .uk-h1, .uk-h2, .uk-h3, .uk-h4, .uk-h5, .uk-h6, .uk-article-title, .uk-text-lead, .card__title, .card__price, .ws-store__heading, .uk-breadcrumb > :last-child > *',
        'link_text' => 'a, .uk-link, .uk-button-default, .uk-pagination > * > *',
        'highlight_text' => 'a:hover, .uk-link:hover, code, em, strong',
        'control_text' => '.ws-toggle, .uk-input, .uk-select, .uk-subnav-pill > * > a',
        'active_button_text' => '.ws-toggle[aria-pressed="true"]',
        'dark_surface' => '.uk-button-primary',
        'nav_text' => '.ws-footer',
        'nav_active_text' => '.ws-footer a:hover',
        'kb_notice_text' => 'blockquote > blockquote > blockquote p',
    ];

    /** The edge itself: drawn under the letters, so they keep their shape. */
    private const string EDGE = '-webkit-text-stroke: var(--ws-edge-width) rgb(0 0 0 / 45%); paint-order: stroke fill;';

    /** The Text Outline settings (px) and their defaults: the edge's width on headings and on all other text. */
    private const array OUTLINE = ['heading' => 0.6, 'body' => 0.6];

    /** The resolved palette, worked out once a request. */
    private static ?array $palette = null;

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

    /** Sub Categories rows saved before this save, by gallery category path (see onAdminSave). */
    private array $previousSubcategories = [];

    public static function getSubscribedEvents(): array
    {
        return [
            // Runs before every other listener, and before Grav handles tasks, actions and the API.
            'onThemeInitialized' => [['guardRequest', 100000], ['onThemeInitialized', 0]],
            'onTwigInitialized' => ['onTwigInitialized', 0],
            'onAdminSave' => ['onAdminSave', 0],
            'onAdminAfterSave'=> ['onAdminAfterSave',0],
            'onApiBlueprintResolved' => ['onApiBlueprintResolved', 0],
        ];
    }

    /**
     * Gives the theme settings' font size fields (admin-next/fields/font_size.js) the site Media library's
     * URL, so their previews can load the picked font files.
     */
    public function onApiBlueprintResolved(Event $event): void
    {
        if (($event['context'] ?? null) !== 'theme' || ($event['theme'] ?? null) !== 'wingspread'
            || !\is_array($event['fields'] ?? null)) {
            return;
        }
        $path = $this->grav['locator']->findResource('user://media', false);
        $url = \is_string($path) ? rtrim((string) Utils::url('/'), '/') . '/' . trim($path, '/') : '';
        $event['fields'] = self::withMediaUrl($event['fields'], $url);
    }

    /** The fields, with `media_url` on each `font_size` field, however deep. */
    private static function withMediaUrl(array $fields, string $url): array
    {
        foreach ($fields as $key => $field) {
            if (!\is_array($field)) {
                continue;
            }
            if (($field['type'] ?? null) === 'font_size') {
                $field['media_url'] = $url;
            }
            if (\is_array($field['fields'] ?? null)) {
                $field['fields'] = self::withMediaUrl($field['fields'], $url);
            }
            $fields[$key] = $field;
        }

        return $fields;
    }

    /** Lets the product blueprint's Store dropdown read its options from storeOptions(). */
    /** Footer Elements as the theme ships it (wingspread.yaml); Contact Me's link is the owner's email address. */
    private const array FOOTER_DEFAULT = [
        ['label' => 'Contact Me', 'link' => ''],
        ['label' => 'Terms & Conditions', 'link' => '/terms'],
        ['label' => 'Licence', 'link' => '/licence'],
    ];

    /**
     * The public site takes only plain page views. Anything that would act on the server is refused unless
     * the visitor is signed in as an administrator:
     *   - any method other than GET or HEAD (POST, PUT, DELETE, ...) to a page, and
     *   - a task or action (`task=`/`action=` in a form, or `/task:...` in the address), on any method.
     * The After Dark switch's own POST is handled earlier by its plugin, so it never reaches this. The API
     * has its own sign-in (Admin2 talks only to it), so its address is left to it. The admin page itself
     * is guarded like any other: it only needs GET.
     */
    public function guardRequest(): void
    {
        $config = $this->grav['config'];
        $route = '/' . trim((string) $this->grav['uri']->route(), '/');
        $api = '/' . trim((string) $config->get('plugins.api.route'), '/');
        if ($api !== '/' && ($route === $api || str_starts_with($route, $api . '/'))) {
            return;
        }

        $method = strtoupper($this->grav['request']->getMethod());
        $acts = $this->grav['task'] !== null || $this->grav['action'] !== null;
        if (!$acts && ($method === 'GET' || $method === 'HEAD')) {
            return;
        }

        $user = $this->grav['user'] ?? null;
        if ($user && $user->authenticated && ($user->authorize('admin.super') || $user->authorize('admin.login'))) {
            return;
        }

        $this->grav->close(new Response(
            $method === 'GET' || $method === 'HEAD' ? 403 : 405,
            ['Content-Type' => 'text/plain; charset=utf-8', 'Cache-Control' => 'no-store', 'Allow' => 'GET, HEAD'],
            'Not allowed.'
        ));
    }

    public function onThemeInitialized(): void
    {
        Blueprint::addAllowedDynamicCallable(self::class . '::storeOptions');

        // HLS videos: an .m3u8 playlist is a video (played by js/hls-video.js where the browser can't play
        // it natively); its .ts and .m4s segments are plain files beside it, so they can be uploaded too.
        $config = $this->grav['config'];
        foreach ([
            'm3u8' => ['type' => 'video', 'thumb' => 'media/thumb-m3u.png', 'mime' => 'application/vnd.apple.mpegurl'],
            'ts' => ['type' => 'file', 'thumb' => 'media/thumb.png', 'mime' => 'video/mp2t'],
            'm4s' => ['type' => 'file', 'thumb' => 'media/thumb.png', 'mime' => 'video/iso.segment'],
        ] as $extension => $type) {
            if ($config->get("media.types.{$extension}") === null) {
                $config->set("media.types.{$extension}", $type);
            }
        }

        // Until Footer Elements is changed from the theme's default list, the footer keeps the links of the
        // settings that came before it: Contact Me with the old Contact Email, and the old page routes.
        if ($config->get('themes.wingspread.footer_links') === self::FOOTER_DEFAULT) {
            $legacy = [
                (string) $config->get('themes.wingspread.contact_email', ''),
                (string) $config->get('themes.wingspread.terms_route', '/terms'),
                (string) $config->get('themes.wingspread.licence_route', '/licence'),
            ];
            $links = self::FOOTER_DEFAULT;
            foreach ($legacy as $i => $link) {
                $links[$i]['link'] = $link;
            }
            $config->set('themes.wingspread.footer_links', $links);
        }
    }

    /**
     * The Store dropdown's options: the name of each store in the theme's Stores setting.
     *
     * @return array<string, string>
     */
    public static function storeOptions(): array
    {
        $options = [];
        foreach ((array) Grav::instance()['config']->get('themes.wingspread.stores', []) as $store) {
            $name = trim((string) ($store['name'] ?? ''));
            if ($name !== '') {
                $options[$name] = $name;
            }
        }

        return $options;
    }

    /**
     * A product's storefront links that have a store and a link, in the product's store order: the
     * stores named in its `order` header first, in that order, then the rest in its Storefront Links order.
     *
     * @return list<array<string, mixed>>
     */
    public function storeLinks(PageInterface $page): array
    {
        $header = (array) $page->header();
        $rank = [];
        foreach ((array) ($header['order'] ?? []) as $name) {
            $name = trim((string) $name);
            if ($name !== '' && !isset($rank[$name])) {
                $rank[$name] = \count($rank);
            }
        }

        $sorted = [];
        foreach (array_values((array) ($header['stores'] ?? [])) as $i => $link) {
            $link = (array) $link;
            $store = trim((string) ($link['store'] ?? ''));
            if ($store !== '' && trim((string) ($link['url'] ?? '')) !== '') {
                $sorted[] = [$rank[$store] ?? PHP_INT_MAX, $i, $link];
            }
        }
        usort($sorted, static fn (array $a, array $b): int => [$a[0], $a[1]] <=> [$b[0], $b[1]]);

        return array_column($sorted, 2);
    }

    /**
     * The icon set for a store in the theme's Stores setting, or null when it has none.
     *
     * @return array{url: string, type: string, alt: string, description: string, width: int, height: int, medium: ?Medium}|null
     */
    public function storeIcon(string $name): ?array
    {
        foreach ((array) $this->grav['config']->get('themes.wingspread.stores', []) as $store) {
            if (trim((string) ($store['name'] ?? '')) === $name) {
                $icon = $this->mediaItem((string) ($store['icon'] ?? ''));

                return $icon !== null && \in_array($icon['type'], ['image', 'animated', 'vector'], true) ? $icon : null;
            }
        }

        return null;
    }

    /**
     * The footer's links, in order, from the theme's Footer Elements setting. Each link is a page route
     * (`/terms`), a full URL or an email address; elements without text or a link are left out.
     * Until Footer Elements is changed from its default it holds the older settings' links (see onThemeInitialized).
     *
     * @return list<array{label: string, url: string, external: bool}>
     */
    public function footerLinks(): array
    {
        $items = (array) $this->grav['config']->get('themes.wingspread.footer_links', []);

        $base = rtrim((string) $this->grav['base_url'], '/');
        $links = [];
        foreach ($items as $item) {
            $item = (array) $item;
            $label = trim((string) ($item['label'] ?? ''));
            $link = trim((string) ($item['link'] ?? ''));
            if ($label === '' || $link === '') {
                continue;
            }
            $external = false;
            if (filter_var($link, FILTER_VALIDATE_EMAIL)) {
                $url = 'mailto:' . $link;
            } elseif (preg_match('#^(mailto|tel):#i', $link)) {
                $url = $link;
            } elseif (preg_match('#^https?://#i', $link)) {
                $url = $link;
                $external = true;
            } else {
                $url = $base . '/' . ltrim($link, '/');
            }
            $links[] = ['label' => $label, 'url' => $url, 'external' => $external];
        }

        return $links;
    }

    public function onTwigInitialized(): void
    {
        $twig = $this->grav['twig']->twig();
        $twig->addFunction(new TwigFunction('docs_root', $this->docsRoot(...)));
        $twig->addFunction(new TwigFunction('docs_sequence', $this->docsSequence(...)));
        $twig->addFunction(new TwigFunction('docs_trail', $this->docsTrail(...)));
        $twig->addFunction(new TwigFunction('page_media', $this->pageMedia(...)));
        $twig->addFunction(new TwigFunction('gallery_media', $this->galleryMedia(...)));
        $twig->addFunction(new TwigFunction('gallery_subcategories', $this->gallerySubcategories(...)));
        $twig->addFunction(new TwigFunction('nav_menu', $this->navMenu(...)));
        $twig->addFunction(new TwigFunction('media_item', $this->mediaItem(...)));
        $twig->addFunction(new TwigFunction('theme_fonts_css', $this->fontsCss(...)));
        $twig->addFunction(new TwigFunction('theme_colors_css', $this->colorsCss(...)));
        $twig->addFunction(new TwigFunction('site_favicon', $this->siteFavicon(...)));
        $twig->addFunction(new TwigFunction('theme_background_css', $this->backgroundCss(...)));
        $twig->addFunction(new TwigFunction('background_url', $this->backgroundUrl(...)));
        $twig->addFunction(new TwigFunction('store_icon', $this->storeIcon(...)));
        $twig->addFunction(new TwigFunction('store_links', $this->storeLinks(...)));
        $twig->addFunction(new TwigFunction('footer_links', $this->footerLinks(...)));
    }

    /**
     * Before a gallery category is saved, notes the Sub Categories rows its file on disk still has, so
     * onAdminAfterSave can tell which rows were removed.
     */
    public function onAdminSave(Event $event): void
    {
        $page = $event['page'] ?? $event['object'] ?? null;
        if (!$page instanceof PageInterface || $page->template() !== 'gallery_category') {
            return;
        }

        $file = $page->filePath();
        $header = [];
        if (\is_string($file) && is_file($file)
            && preg_match('/\A---\R(.*?)\R---(?=\R|$)/s', (string) file_get_contents($file), $match)) {
            try {
                $header = (array) (Yaml::parse($match[1]) ?? []);
            } catch (\Throwable) {
                $header = [];
            }
        }
        $this->previousSubcategories[$page->path()] = array_keys($this->subcategoryRows($header));
    }

    /**
     * Creates gallery subcategory folders when a gallery category page is saved.
     * Reads configured subcategories from the page header and creates corresponding
     * folders with gallery_category.md files for each valid entry.
     */
    public function onAdminAfterSave(Event $event): void
    {
        $page = $event['page'] ?? $event['object'] ?? null;

        if (!$page instanceof PageInterface ||
            $page->template() !== 'gallery_category') {
            return;
        }

        $rows = $this->gallerySubcategoryRows($page);
        $created = $this->deleteRemovedSubcategories($page, array_keys($rows));

        foreach ($rows as $slug => $row) {
            // Reject invalid folder names.
            $slug = (string) $slug;
            if (!preg_match('/^[a-zA-Z0-9_-]+$/', $slug)) {
                continue;
            }

            // Check for existing numbered or unnumbered folders.
            $exists = false;

            foreach (glob($page->path() . '/*', GLOB_ONLYDIR) ?: [] as $dir) {
                $name = preg_replace('/^\d+\./', '', basename($dir));

                if ($name === $slug) {
                    $exists = true;
                    break;
                }
            }

            if ($exists) {
                $file = $dir . '/gallery_category.md';
                if (is_file($file)) {
                    $content = file_get_contents($file);
                    $this->grav['log']->warning(
                        'Afterdark sync: ' . $slug
                        . ' | Value: ' . var_export($row['afterdark'] ?? null, true)
                        . ' | File: ' . $file
                    );
                    $afterdark = filter_var(
                        $row['afterdark'] ?? false,
                        FILTER_VALIDATE_BOOLEAN
                    );

                    $content = preg_replace_callback(
                        '/\A---\R(.*?)\R---(?=\R|$)/s',
                        static function ($match) use ($afterdark) {
                            $header = Yaml::parse($match[1]) ?? [];
                            $header['afterdark'] = $afterdark;

                            return "---\n" . Yaml::dump($header, 10) . "---";
                        },
                        $content
                    );
                    if (file_put_contents($file, $content) === false) {
                        throw new \RuntimeException(
                            "Failed to update subcategory: {$slug}"
                        );
                    }
                }
                continue;
            }

            $path = $page->path() . '/' . $slug;

            Folder::create($path);

            $header = [
                'title' => $slug,
                'visible' => true,
                'published' => true,
                'afterdark' => filter_var(
                    $row['afterdark'] ?? false,
                    FILTER_VALIDATE_BOOLEAN
                ),
            ];

            $content = "---\n"
                . Yaml::dump($header)
                . "---\n";

            if (file_put_contents(
                $path . '/gallery_category.md',
                $content
            ) === false) {
                throw new \RuntimeException(
                    "Could not create gallery subcategory: {$slug}"
                );
            }

            $created = true;
        }

        if ($created) {
            Cache::clearCache('standard');
        }
    }

    /**
     * Deletes the child category page of every Sub Categories row removed in this save. Only rows that
     * were in the list before the save are deleted; child categories that were never listed stay.
     *
     * @param string[] $current The rows' slugs after the save.
     */
    private function deleteRemovedSubcategories(PageInterface $page, array $current): bool
    {
        $previous = $this->previousSubcategories[$page->path()] ?? [];
        unset($this->previousSubcategories[$page->path()]);

        $deleted = false;
        foreach (array_diff($previous, $current) as $slug) {
            $slug = (string) $slug;
            if (!preg_match('/^[a-z0-9_-]+$/', $slug)) {
                continue;
            }
            foreach (glob($page->path() . '/*', GLOB_ONLYDIR) ?: [] as $dir) {
                if (preg_replace('/^\d+\./', '', basename($dir)) === $slug
                    && is_file($dir . '/gallery_category.md')) {
                    Folder::delete($dir);
                    $deleted = true;
                }
            }
        }

        return $deleted;
    }

    /**
     * The navigation bar's pages: the site's top-level pages, each with the sub-pages of its menu (empty
     * unless its frontmatter turns on nav_submenu).
     *
     * @return list<array{page: PageInterface, children: list<PageInterface>}>
     */
    public function navMenu(): array
    {
        $menu = [];
        foreach ($this->navChildren($this->grav['pages']->root()) as $page) {
            $header = (array) $page->header();
            $menu[] = [
                'page' => $page,
                'children' => !empty($header['nav_submenu']) ? $this->navChildren($page) : [],
            ];
        }

        return $menu;
    }

    /**
     * A page's published, visible children in the theme's Navigation Order: listed pages first, in the
     * list's order, then the rest in folder order. The list holds page routes, and orders sub-pages
     * among their siblings the same way.
     *
     * @return list<PageInterface>
     */
    private function navChildren(PageInterface $parent): array
    {
        $children = [];
        $routes = [];
        foreach ($parent->children()->published()->visible() as $child) {
            $children[$child->path()] = $child;
            // The home page answers to / as well as its own route.
            foreach ([$child->route(), $child->rawRoute()] as $route) {
                $routes['/' . trim((string) $route, '/')] = $child->path();
            }
        }

        $ordered = [];
        foreach ((array) $this->grav['config']->get('themes.wingspread.nav_order', []) as $row) {
            $route = '/' . trim((string) (is_array($row) ? ($row['route'] ?? '') : $row), " /");
            $path = $routes[$route] ?? null;
            if ($path !== null && isset($children[$path])) {
                $ordered[] = $children[$path];
                unset($children[$path]);
            }
        }

        return [...$ordered, ...array_values($children)];
    }

    public function gallerySubcategories(PageInterface $page): array
    {
        $children = [];
        foreach ($page->children()->visible() as $child) {
            if ($child->template() === 'gallery_category') {
                $children[$child->slug()] = $child;
            }
        }

        $subcategories = ((array) $page->header())['subcategories'] ?? [];
        $legacy = $subcategories['order'] ?? [];
        $order = [...array_keys($this->gallerySubcategoryRows($page)), ...(array) $legacy];
        $ordered = [];
        foreach ($order as $slug) {
            $slug = trim((string) $slug, " /");
            if (isset($children[$slug])) {
                $ordered[] = $children[$slug];
                unset($children[$slug]);
            }
        }

        return [...$ordered, ...array_values($children)];
    }

    /** @return array<string, array> Configured rows keyed by child slug, in picker order. */
    private function gallerySubcategoryRows(PageInterface $page): array
    {
        return $this->subcategoryRows((array) $page->header());
    }

    /** @return array<string, array> A page header's Sub Categories rows keyed by child slug, in order. */
    private function subcategoryRows(array $header): array
    {
        $rows = [];
        foreach ((array) ($header['subcategories']['items'] ?? []) as $row) {
            if (!\is_array($row)) {
                continue;
            }
            $slug = strtolower(trim((string) ($row['slug'] ?? '')));
            $slug = preg_replace('/[^a-z0-9_-]+/', '-', $slug);
            $slug = trim($slug, '-');
            if ($slug !== '' && !isset($rows[$slug])) {
                $rows[$slug] = $row;
            }
        }

        return $rows;
    }

public function galleryMedia(PageInterface $page): array
{
    $parent = $page->parent();

    if ($parent && $parent->template() === 'gallery_category') {
        $row = $this->gallerySubcategoryRows($parent)[$page->slug()] ?? [];
        $items = $this->mediaReferences($row['media'] ?? null);

        $this->grav['log']->debug(
            'Gallery slug: ' . $page->slug()
            . ' | Row: ' . json_encode($row)
            . ' | Media: ' . json_encode($items)
        );

        if ($items !== []) {
            $media = $this->selectedPageMedia($parent, $items);

            if ($media !== []) {
                return $media;
            }

            $this->grav['log']->warning(
                'Gallery media resolution failed: ' . $page->slug()
            );
        }
    }

    return $this->pageMedia($page, 'gallery');
}
    private function mediaReferences(mixed $value): array
    {
        $items = \is_string($value) ? explode(',', $value) : (array) $value;

        return array_values(array_filter(array_map(
            static fn ($item): string => \is_string($item) ? trim($item) : '',
            $items
        ), static fn (string $item): bool => $item !== ''));
    }

    private function selectedPageMedia(PageInterface $page, array $items): array
    {
        $media = [];
        foreach ($items as $item) {
            $entry = $this->mediaItem($item, $page);
            if ($entry !== null && \in_array($entry['type'], ['image', 'video'], true)) {
                $media[] = $entry;
            }
        }

        return $media;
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
        $items = $this->mediaReferences(((array) $page->header())[$field] ?? null);
        if ($items !== []) {
            return $this->selectedPageMedia($page, $items);
        }

        $media = [];
        foreach ($page->media()->all() as $medium) {
            $media[] = $this->mediumEntry($medium);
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
     * CSS for the Colours settings: a :root rule setting --ws-<name> for each colour that has a value,
     * and a color rule for each Fonts kind with a font_<kind> colour.
     * Values with characters a CSS colour can't contain are skipped.
     */
    /**
     * URL of a page's background image, by its Background setting: None has no image, Image is its
     * Background Override, and Global is the Global Background, which the docs (Docs and Chapter pages)
     * leave out. A page with an override and no Background setting (saved before it existed) uses the
     * override. With $global false, only the page's own image: null unless it uses its override.
     * The current page when none is given. Null without an image.
     */
    public function backgroundUrl(?PageInterface $page = null, bool $global = true): ?string
    {
        $page ??= $this->grav['page'] ?? null;
        $header = $page ? $page->header() : null;
        $mode = (string) ($header->background ?? '');
        if ($mode === 'none') {
            return null;
        }
        $override = (string) ($header->background_override ?? '');
        if ($mode === 'image' || ($mode === '' && $override !== '')) {
            $image = $this->imageUrl($override, $page);
            if ($image !== null || !$global) {
                return $image;
            }
        }
        if (!$global || ($page && \in_array($page->template(), self::DOCS_TEMPLATES, true))) {
            return null;
        }

        return $this->imageUrl((string) $this->grav['config']->get('themes.wingspread.background_image', ''));
    }

    private function imageUrl(string $item, ?PageInterface $page = null): ?string
    {
        $image = $this->mediaItem($item, $page);

        return $image !== null && \in_array($image['type'], ['image', 'animated', 'vector'], true) ? $image['url'] : null;
    }

    /**
     * CSS for the current page's background image (see backgroundUrl): the image covers the page behind
     * everything, and the product view. The Page Background colour stays underneath it. Where text sits
     * over the image, a fade into Page Background at Background Fade Strength, feathered on every side
     * over Backdrop Blur (--ws-feather),
     * keeps it readable (on phones, above the copy where the artwork sits, and below it). A product's own Background Override is set on its product view as
     * --ws-product-bg (see products.html.twig) and replaces the page's image there.
     */
public function backgroundCss(): string
{
    $strength = $this->grav['config']->get('themes.wingspread.background_frame_opacity', 85);
    $strength = is_numeric($strength) ? max(0, min(100, 0 + $strength)) : 85;
    $blur = $this->grav['config']->get('themes.wingspread.backdrop_blur', 40);
    $blur = is_numeric($blur) ? max(0, min(200, 0 + $blur)) : 40;
    $css = ":root { --ws-frame-opacity: {$strength}%; --ws-feather: {$blur}px; }";

    $image = $this->backgroundUrl();
    if ($image === null) {
        return $css;
    }
    $url = '"' . addcslashes($image, "\"\\\n\r") . '"';

    // The Front page uses outlined text. On Products, only the title, intro and filters get a fade.
    $faded = '.ws-main--text > .uk-section:not(.ws-socials):not(.ws-store-page) > .uk-container, .ws-product-modal .ws-product-frame, .ws-store__title, .ws-store__intro > *, .ws-store__filters';

    return $css . "\nbody, .wrapper { background: transparent; }\n"
        . "body::before { content: ''; position: fixed; inset: 0; z-index: -1; background: url({$url}) center / cover no-repeat; pointer-events: none; }\n"
        . "@media (max-width: 959px) {\n"
        . "  body { position: relative; }\n"
        . "  body::before { position: fixed; inset: 0 0 auto; margin-inline: auto; width: 100%; max-width: 100%; height: 100vh; height: 100lvh; background-position: center; }\n"
        . "}\n"
        . ".ws-product-modal .uk-modal-dialog { background: var(--ws-product-bg, url({$url})) center / cover no-repeat fixed, var(--ws-background); }\n"
        . ".ws-product-modal .uk-modal-close-full { background: transparent; }\n"
        . ".ws-product-modal .ws-product-frame { padding-top: 30px; padding-bottom: 30px; }\n"
        . ".ws-store__intro > * { width: fit-content; max-width: 100%; }\n"
        . ":is({$faded}) { position: relative; z-index: 0; }\n"
        . ":is({$faded})::before { " . self::FADE . ' }';
}

    /**
     * The fade behind text over a background image: Page Background, reaching a feather's width past
     * the text and feathered on every side (masked, so the colour itself stays one setting). Where the
     * text spans a phone's screen, the side feathers fall off screen and the fade runs edge to edge.
     */
    private const string FADE = "content: ''; position: absolute; inset: calc(-1 * var(--ws-feather)); z-index: -1; pointer-events: none; background: var(--ws-fade); -webkit-mask: var(--ws-fade-mask); mask: var(--ws-fade-mask); -webkit-mask-composite: source-in; mask-composite: intersect;";

    /** A colour as written for CSS, or null if it isn't one this theme writes (hex, functions, names). */
    private static function cssColor(mixed $value): ?string
    {
        $value = trim(is_scalar($value) ? (string) $value : '');

        return $value !== '' && preg_match('/^[#a-zA-Z0-9(),.%\s\/-]+$/', $value) ? $value : null;
    }

    /**
     * Each palette colour: as saved under `palette`, or the shipped default if unset, empty or invalid.
     * Colours saved by earlier versions (under `colors`) are ignored.
     *
     * @return array<string, string>
     */
    public static function palette(): array
    {
        if (self::$palette !== null) {
            return self::$palette;
        }
        $saved = (array) Grav::instance()['config']->get('themes.wingspread.palette', []);
        $palette = [];
        foreach (self::PALETTE as $key => $default) {
            $palette[$key] = self::cssColor($saved[$key] ?? null) ?? $default;
        }

        return self::$palette = $palette;
    }

    /**
     * The divider stops: the saved list, sorted by position (equal positions keep their order), if it
     * has at least two valid stops (a colour and a position from 0 to 100). Otherwise the shipped stops.
     *
     * @return list<array{color: string, position: float|int}>
     */
    public static function dividerStops(): array
    {
        $saved = Grav::instance()['config']->get('themes.wingspread.palette.divider');
        if (!is_array($saved)) {
            return self::DIVIDER;
        }
        $stops = [];
        foreach (array_values($saved) as $i => $stop) {
            $color = self::cssColor(is_array($stop) ? ($stop['color'] ?? null) : null);
            $position = is_array($stop) ? ($stop['position'] ?? null) : null;
            if ($color !== null && is_numeric($position) && $position >= 0 && $position <= 100) {
                $stops[] = ['color' => $color, 'position' => 0 + $position, 'i' => $i];
            }
        }
        if (count($stops) < 2) {
            return self::DIVIDER;
        }
        usort($stops, fn ($a, $b) => [$a['position'], $a['i']] <=> [$b['position'], $b['i']]);

        return array_map(fn ($s) => ['color' => $s['color'], 'position' => $s['position']], $stops);
    }

    /** Whether a colour is white or near-white (cream included): light, and close to grey. */
    private static function nearWhite(string $color): bool
    {
        if (!preg_match('/^#([0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/i', $color, $m)) {
            return strcasecmp($color, 'white') === 0;
        }
        $hex = $m[1];
        if (strlen($hex) <= 4) {
            $hex = preg_replace('/(.)/', '$1$1', $hex);
        }
        $rgb = array_map('hexdec', str_split(substr($hex, 0, 6), 2));

        return min($rgb) >= 0xC0 && max($rgb) - min($rgb) <= 0x40;
    }

    /** CSS for the colours: the palette as variables, the divider gradient and the white-text edge. */
    public function colorsCss(): string
    {
        $palette = self::palette();
        $declarations = [];
        foreach ($palette as $key => $value) {
            if (strcasecmp($value, self::PALETTE[$key]) !== 0) {
                $declarations[] = '--ws-' . str_replace('_', '-', $key) . ": {$value};";
            }
        }
        $stops = self::dividerStops();
        if ($stops !== self::DIVIDER) {
            $list = implode(', ', array_map(fn ($s) => "{$s['color']} {$s['position']}%", $stops));
            $declarations[] = "--ws-divider: linear-gradient(90deg, {$list});";
            $declarations[] = "--ws-divider-diagonal: linear-gradient(135deg, {$list});";
        }

        // The edge's width: Body Outline, and Heading Outline on headings (and what they contain).
        $outline = (array) $this->grav['config']->get('themes.wingspread.text_outline', []);
        foreach (self::OUTLINE as $key => $default) {
            $width = $outline[$key] ?? null;
            $width = is_numeric($width) && $width >= 0 && $width <= 5 ? 0 + $width : $default;
            if ($width != $default) {
                $declarations[] = "--ws-outline-{$key}: {$width}px;";
            }
        }

        // The fine edge on white and near-white text, role by role; other text has none.
        $rules = [self::EDGE_TARGETS['header_text'] . ' { --ws-edge-width: var(--ws-outline-heading); }'];
        foreach (self::EDGE_TARGETS as $role => $selector) {
            $rules[] = "{$selector} { " . (self::nearWhite($palette[$role]) ? self::EDGE : '-webkit-text-stroke: 0;') . ' }';
        }
        $rules[] = '.ws-header, .ws-header *, .ws-mobile-nav, .ws-mobile-nav * { -webkit-text-stroke: 0 !important; }';

        return implode("\n", array_merge($declarations ? [':root { ' . implode(' ', $declarations) . ' }'] : [], $rules));
    }

    /**
     * CSS for the Fonts settings: an @font-face for each picked file, a font-family rule for each setting
     * that has a font or a fallback with one (FONT_FALLBACK), and a font-size rule (in pt) for each
     * setting with a size. Also the Navigation Spacing between the bar's links.
     */
    public function fontsCss(): string
    {
        $theme = $this->grav['config']->get('themes.wingspread', []);
        $config = (array) ($theme['fonts'] ?? []);
        $sizes = (array) ($theme['font_size'] ?? []);
        $faces = [];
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
                $set[$name] = true;
            }
        }

        $rules = [];
        foreach (self::FONT_TARGETS as $name => $selector) {
            $font = null;
            foreach ([$name, ...self::FONT_FALLBACK[$name]] as $candidate) {
                if (isset($set[$candidate])) {
                    $font = $candidate;
                    break;
                }
            }
            if ($font !== null) {
                $generic = $name === 'code' ? 'monospace' : 'sans-serif';
                $rules[] = "{$selector} { font-family: \"ws-font-{$font}\", {$generic}; }";
            }
        }

        $sizeRules = [];
        foreach (array_keys(self::FONT_TARGETS) as $name) {
            $size = $sizes[$name] ?? null;
            if (!is_numeric($size) || $size <= 0 || $size > 500) {
                continue;
            }
            $size = 0 + $size;
            // Text outside the navigation bar gets --ws-size-step on top.
            $step = \in_array($name, ['navbar', 'logo'], true) ? '' : ' + var(--ws-size-step)';
            if ($name === 'heading') {
                foreach (self::HEADING_SIZES as $selector => $share) {
                    $sizeRules[] = "{$selector} { font-size: calc(" . round($size * $share, 3) . "pt{$step}); }";
                }
                continue;
            }
            $sizeRules[] = (self::SIZE_TARGETS[$name] ?? self::FONT_TARGETS[$name]) . " { font-size: calc({$size}pt{$step}); }";
            if ($name === 'card_subtext') {
                // The price keeps its size beside the subtitle (1.125em to 1.1875em in css/card.style.css).
                $sizeRules[] = '.card .card__price { font-size: calc(' . round($size * 1.125 / 1.1875, 3) . "pt{$step}); }";
            }
        }

        $spacing = $theme['nav_spacing'] ?? null;
        if (is_numeric($spacing) && $spacing >= 0 && $spacing <= 500) {
            $sizeRules[] = '.ws-header__bar .uk-navbar-nav { gap: ' . (0 + $spacing) . 'px; }';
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
        $type = \in_array($extension, ['mp4', 'webm', 'ogv', 'mov', 'm4v', 'm3u8'], true) ? 'video' : 'image';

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
