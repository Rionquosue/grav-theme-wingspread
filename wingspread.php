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

    /**
     * Text colour overrides in Colours: Fonts that are written as rules, only when set, for the elements each covers.
     * Unset, those elements keep their text colour from the theme's text colours.
     */
    private const array TEXT_RULES = [
        'default_text' => 'html',
        'code_text' => 'code, kbd, samp, pre, pre code',
        'navbar_text' => '.ws-header .uk-navbar-nav > li > a, .ws-mobile-nav .uk-nav-default > li > a, .ws-afterdark .afterdark-toggle',
        'footer_text' => '.ws-footer, .ws-footer .uk-subnav > * > a',
        'button_text' => '.uk-button, .uk-button:hover, .uk-button:focus, .uk-button-primary, .uk-button-primary:hover, .uk-button-primary:focus, .uk-button-default, .uk-button-default:hover, .uk-button-default:focus',
        'card_text' => '.card__title, .card__subtitle, .card__price',
    ];

    /** Rules for the Knowledge Base colours, written only when set so unchanged ones follow the site colours. */
    private const array KB_RULES = [
        'kb_bg' => ['.ws-docs', 'background'],
        'kb_body_text' => ['.ws-docs', 'color'],
        'kb_header_text' => ['.ws-docs h1, .ws-docs h2, .ws-docs h3, .ws-docs h4, .ws-docs h5, .ws-docs h6, .ws-docs .uk-article-title', 'color'],
        'kb_link_text' => ['.ws-docs a', 'color'],
        'kb_link_hover_text' => ['.ws-docs a:hover', 'color'],
        'kb_home_text' => ['.ws-docs .ws-docs__home', 'color'],
        'kb_sidebar_text' => ['.ws-docs .uk-nav-default > li > a, .ws-docs .uk-nav-default .uk-nav-sub a', 'color'],
        'kb_sidebar_hover_text' => ['.ws-docs .uk-nav-default > li > a:hover, .ws-docs .uk-nav-default .uk-nav-sub a:hover', 'color'],
        'kb_sidebar_active_text' => ['.ws-docs .uk-nav-default > li.uk-active > a, .ws-docs .uk-nav-default .uk-nav-sub li.uk-active > a', 'color'],
        'kb_breadcrumb_text' => ['.ws-docs .uk-breadcrumb > * > *', 'color'],
        'kb_breadcrumb_current_text' => ['.ws-docs .uk-breadcrumb > :last-child > *', 'color'],
        'kb_pagination_text' => ['.ws-docs .uk-pagination > * > *', 'color'],
        'kb_chapter_title_text' => ['.ws-docs .ws-chapter h1', 'color'],
    ];

    /**
     * The shipped palette, in one place: the Colours panel's picker defaults (colorDefault()) and the
     * CSS variables (palette(), colorsCss()) both come from here. Each becomes `--ws-<key>`, with
     * underscores as dashes. Keys that mean the same as a setting saved before the Colours panel
     * (background, accent, highlight, body_text, header_text, link_text, highlight_text and the
     * Knowledge Base notices) keep that setting's name.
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
     * Settings saved before the Colours panel that a role takes its colour from, in order, when the
     * role itself was never saved. Only a value changed from its old default counts (see LEGACY_DEFAULTS).
     */
    private const array LEGACY_SOURCES = [
        'card_surface' => ['card_bg', 'code_block_bg', 'tertiary'],
        'dark_surface' => ['secondary'],
        'control_fill' => ['input_bg', 'category_unselected', 'inline_code_bg', 'subtle_highlight', 'tertiary'],
        'control_border' => ['input_border', 'filter_border', 'code_block_border', 'subtle_highlight', 'subtle_accent'],
        'control_text' => ['subtle_highlight'],
        'active_button' => ['filter_active_bg', 'highlight'],
        'active_button_text' => ['filter_active_text', 'button_text', 'header_text'],
        'accent' => ['button_highlight'],
        'selected_content' => ['accent', 'required_text'],
        'detail_accent' => ['subtle_accent'],
        'body_text' => ['default_text'],
        'link_text' => ['button_primary'],
        'nav_text' => ['navbar_text', 'secondary_text', 'branding_text', 'button_secondary', 'footer_text'],
        'nav_active_text' => ['primary_text'],
        'banner_top' => ['secondary'],
        'banner_bottom' => ['primary'],
    ];

    /** The old palette colours each default divider stop followed. */
    private const array LEGACY_DIVIDER = ['secondary', 'primary', 'accent', 'highlight', 'subtle_highlight', 'subtle_accent'];

    /**
     * The shipped defaults of the colour settings before the Colours panel. Admin saved every field,
     * so a saved value equal to its old default was never chosen and gives way to the new palette.
     * Settings with no default (Category Unselected and the like) count whenever they are set.
     */
    private const array LEGACY_DEFAULTS = [
        'primary' => '#2E1A6A', 'secondary' => '#0A0A1A', 'tertiary' => '#FFFFFF', 'background' => '#FFFAE4',
        'highlight' => '#FFB347', 'subtle_highlight' => '#FFF3C2', 'accent' => '#FF3D5A', 'subtle_accent' => '#3A1A5A',
        'button_primary' => '#2E1A6A', 'button_secondary' => '#FFF3C2', 'button_highlight' => '#FF3D5A',
        'primary_text' => '#FFF3C2', 'secondary_text' => '#C0B2A8', 'branding_text' => '#FFF3C2', 'body_text' => '#54545F',
        'header_text' => '#0A0A1A', 'header2_text' => '#0A0A1A', 'header3_text' => '#0A0A1A', 'header4_text' => '#0A0A1A',
        'header5_text' => '#0A0A1A', 'header6_text' => '#0A0A1A', 'highlight_text' => '#C2304A', 'link_text' => '#2E1A6A',
        'front_outline' => '#FFFFFF', 'default_text' => '#54545F', 'code_text' => '#C2304A', 'navbar_text' => '#C0B2A8',
        'footer_text' => '#C0B2A8', 'button_text' => '#0A0A1A', 'card_text' => '#0A0A1A',
        'blockquote_text' => '#999999', 'blockquote_cite_text' => '#666666', 'inline_code_bg' => '#FFF3C2',
        'inline_code_text' => '#C2304A', 'code_block_bg' => '#F6F6F6', 'code_block_border' => '#DDDDDD',
        'code_block_text' => '#2E1A6A', 'input_bg' => '#FFFFFF', 'input_border' => '#DDDDDD',
        'input_border_hover' => '#C4C4C4', 'input_border_focus' => '#2E1A6A', 'input_focus_glow' => '#FF3D5A80',
        'input_inset' => '#0000000F', 'required_text' => '#F3443F', 'button_glow' => '#FF3D5A40',
        'toggle_track' => '#FFF3C238', 'toggle_glow' => '#FF3D5A73', 'footer_divider' => '#FFF3C24D',
        'scrollbar' => '#3A1A5A73', 'play_icon' => '#FFFFFF', 'thumb_overlay' => '#FFFAE473',
        'caption_border' => '#FFF3C22E', 'caption_bg' => '#0A0A1AAD', 'caption_bg_mobile' => '#0A0A1A99',
        'caption_link_text' => '#FFB347', 'card_bg' => '#FFFFFF', 'card_shadow' => '#2E1A6A1F',
        'card_shadow_hover' => '#2E1A6A40', 'card_title_blur' => '#00000099', 'card_subtitle_blur' => '#C2304A99',
        'filter_border' => '#C0B2A8', 'kb_bg' => '#00000000', 'kb_body_text' => '#54545F', 'kb_header_text' => '#0A0A1A',
        'kb_link_text' => '#2E1A6A', 'kb_link_hover_text' => '#C2304A', 'kb_home_text' => '#0A0A1A',
        'kb_sidebar_text' => '#54545F', 'kb_sidebar_hover_text' => '#C2304A', 'kb_sidebar_active_text' => '#2E1A6A',
        'kb_breadcrumb_text' => '#54545F', 'kb_breadcrumb_current_text' => '#0A0A1A', 'kb_pagination_text' => '#2E1A6A',
        'kb_chapter_title_text' => '#0A0A1A', 'kb_notice_text' => '#666666', 'kb_notice_label_text' => '#FFFFFF',
        'kb_info_bar' => '#F0B37E', 'kb_info_bg' => '#FFF2DB', 'kb_warning_bar' => '#D9534FCC', 'kb_warning_bg' => '#FAE2E2',
        'kb_note_bar' => '#6AB0DE', 'kb_note_bg' => '#E7F2FA', 'kb_tip_bar' => '#5CB85CCC', 'kb_tip_bg' => '#E6F9E6',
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
    private const string EDGE = '-webkit-text-stroke: 0.6px rgb(0 0 0 / 45%); paint-order: stroke fill;';

    /** The colour settings as saved in user/config (theme defaults not merged), read once a request. */
    private static ?array $saved = null;

    /** The resolved palette, worked out once a request. */
    private static ?array $palette = null;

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
            'onThemeInitialized' => ['onThemeInitialized', 0],
            'onTwigInitialized' => ['onTwigInitialized', 0],
        ];
    }

    /** Lets the product blueprint's Store dropdown read its options from storeOptions(). */
    public function onThemeInitialized(): void
    {
        Blueprint::addAllowedDynamicCallable(self::class . '::storeOptions');
        Blueprint::addAllowedDynamicCallable(self::class . '::colorDefault');
        Blueprint::addAllowedDynamicCallable(self::class . '::dividerDefault');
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
     * A product's storefront links that have a store and a link, in store order: the stores named in
     * the product's `order` header first, in that order, then the theme's Stores order. Links to a
     * store in neither keep their own order at the end.
     *
     * @return list<array<string, mixed>>
     */
    public function storeLinks(PageInterface $page): array
    {
        $header = (array) $page->header();
        $rank = [];
        foreach ([(array) ($header['order'] ?? []), array_keys(self::storeOptions())] as $names) {
            foreach ($names as $name) {
                $name = trim((string) $name);
                if ($name !== '' && !isset($rank[$name])) {
                    $rank[$name] = \count($rank);
                }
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

    public function onTwigInitialized(): void
    {
        $twig = $this->grav['twig']->twig();
        $twig->addFunction(new TwigFunction('docs_root', $this->docsRoot(...)));
        $twig->addFunction(new TwigFunction('docs_sequence', $this->docsSequence(...)));
        $twig->addFunction(new TwigFunction('docs_trail', $this->docsTrail(...)));
        $twig->addFunction(new TwigFunction('page_media', $this->pageMedia(...)));
        $twig->addFunction(new TwigFunction('gallery_subcategories', $this->gallerySubcategories(...)));
        $twig->addFunction(new TwigFunction('media_item', $this->mediaItem(...)));
        $twig->addFunction(new TwigFunction('theme_fonts_css', $this->fontsCss(...)));
        $twig->addFunction(new TwigFunction('theme_colors_css', $this->colorsCss(...)));
        $twig->addFunction(new TwigFunction('site_favicon', $this->siteFavicon(...)));
        $twig->addFunction(new TwigFunction('theme_background_css', $this->backgroundCss(...)));
        $twig->addFunction(new TwigFunction('background_url', $this->backgroundUrl(...)));
        $twig->addFunction(new TwigFunction('store_icon', $this->storeIcon(...)));
        $twig->addFunction(new TwigFunction('store_links', $this->storeLinks(...)));
    }

    /**
     * A gallery category's sub-categories: its visible child pages that use the gallery_category template.
     * Those named in the category's `subcategories.order` header (folder names without the number prefix)
     * come first, in that order; the rest follow in folder order.
     *
     * @return list<PageInterface>
     */
    public function gallerySubcategories(PageInterface $page): array
    {
        $children = [];
        foreach ($page->children()->visible() as $child) {
            if ($child->template() === 'gallery_category') {
                $children[$child->slug()] = $child;
            }
        }

        $order = ((array) $page->header())['subcategories']['order'] ?? [];
        $ordered = [];
        foreach (\is_array($order) ? $order : [$order] as $slug) {
            $slug = trim((string) $slug, " /");
            if (isset($children[$slug])) {
                $ordered[] = $children[$slug];
                unset($children[$slug]);
            }
        }

        return [...$ordered, ...array_values($children)];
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
     * over the image, a fade into Page Background at Background Fade Strength, feathered on every side,
     * keeps it readable (on phones, above the copy where the artwork sits, and below it). A product's own Background Override is set on its product view as
     * --ws-product-bg (see products.html.twig) and replaces the page's image there.
     */
    public function backgroundCss(): string
    {
        $strength = $this->grav['config']->get('themes.wingspread.background_frame_opacity', 85);
        $strength = is_numeric($strength) ? max(0, min(100, 0 + $strength)) : 85;
        $css = ":root { --ws-frame-opacity: {$strength}%; }";

        $image = $this->backgroundUrl();
        if ($image === null) {
            return $css;
        }
        $url = '"' . addcslashes($image, "\"\\\n\r") . '"';

        // The Front page has no fade: its text has its own edge (base.style.css). The Products page
        // fades behind its title, intro and filters only, so the cards sit on the image.
        $faded = '.ws-main--text > .uk-section:not(.ws-socials):not(.ws-store-page) > .uk-container, .ws-product-modal .ws-product-frame, .ws-store__title, .ws-store__intro > *, .ws-store__filters';

        return $css . "\nbody, .wrapper { background: transparent; }\n"
            . "body::before { content: ''; position: fixed; inset: 0; z-index: -1; background: url({$url}) center / cover no-repeat; pointer-events: none; }\n"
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

    /**
     * The colour settings as saved for the site (user/config/themes/wingspread.yaml and any environment
     * copy), without the theme's own defaults, so a key is there only if it was saved.
     */
    private static function saved(): array
    {
        if (self::$saved === null) {
            self::$saved = [];
            $files = Grav::instance()['locator']->findResources('config://themes/wingspread.yaml');
            foreach (array_reverse($files) as $file) {
                self::$saved = array_replace_recursive(self::$saved, (array) CompiledYamlFile::instance($file)->content());
            }
        }

        return self::$saved;
    }

    /** A colour as written for CSS, or null if it isn't one this theme writes (hex, functions, names). */
    private static function cssColor(mixed $value): ?string
    {
        $value = trim(is_scalar($value) ? (string) $value : '');

        return $value !== '' && preg_match('/^[#a-zA-Z0-9(),.%\s\/-]+$/', $value) ? $value : null;
    }

    /** A colour saved before the Colours panel, if it was changed from its old default. */
    private static function legacy(array $colors, string $key): ?string
    {
        $value = self::cssColor($colors[$key] ?? null);
        $old = self::LEGACY_DEFAULTS[$key] ?? null;

        return $value !== null && ($old === null || strcasecmp($value, $old) !== 0) ? $value : null;
    }

    /**
     * Each palette colour: as saved; else (never saved) from the settings it replaces, if one was
     * changed from its old default; else the shipped default. A setting saved empty resets to the
     * shipped default. A shared key saved at its old default counts as never saved.
     *
     * @return array<string, string>
     */
    public static function palette(): array
    {
        if (self::$palette !== null) {
            return self::$palette;
        }
        $colors = (array) (self::saved()['colors'] ?? []);
        $palette = [];
        foreach (self::PALETTE as $key => $default) {
            if (array_key_exists($key, $colors)) {
                if (trim((string) (is_scalar($colors[$key]) ? $colors[$key] : '')) === '') {
                    $palette[$key] = $default;
                    continue;
                }
                $value = self::legacy($colors, $key);
                if ($value !== null) {
                    $palette[$key] = $value;
                    continue;
                }
            }
            $palette[$key] = $default;
            foreach (self::LEGACY_SOURCES[$key] ?? [] as $source) {
                $value = self::legacy($colors, $source);
                if ($value !== null) {
                    $palette[$key] = $value;
                    break;
                }
            }
        }

        return self::$palette = $palette;
    }

    /** The Colours panel's default for a picker: the palette colour the site currently uses. */
    public static function colorDefault(string $key): ?string
    {
        return self::palette()[$key] ?? null;
    }

    /**
     * The divider stops: the saved list, sorted by position (equal positions keep their order), if it
     * has at least two valid stops (a colour and a position from 0 to 100). Otherwise the shipped stops,
     * each in the old palette colour it followed if the site changed that colour.
     *
     * @return list<array{color: string, position: float|int}>
     */
    public static function dividerStops(): array
    {
        $saved = self::saved()['divider_stops'] ?? null;
        if (is_array($saved)) {
            $stops = [];
            foreach (array_values($saved) as $i => $stop) {
                $color = self::cssColor(is_array($stop) ? ($stop['color'] ?? null) : null);
                $position = is_array($stop) ? ($stop['position'] ?? null) : null;
                if ($color !== null && is_numeric($position) && $position >= 0 && $position <= 100) {
                    $stops[] = ['color' => $color, 'position' => 0 + $position, 'i' => $i];
                }
            }
            if (count($stops) >= 2) {
                usort($stops, fn ($a, $b) => [$a['position'], $a['i']] <=> [$b['position'], $b['i']]);

                return array_map(fn ($s) => ['color' => $s['color'], 'position' => $s['position']], $stops);
            }
        }
        $colors = (array) (self::saved()['colors'] ?? []);
        $stops = self::DIVIDER;
        foreach (self::LEGACY_DIVIDER as $i => $key) {
            $stops[$i]['color'] = self::legacy($colors, $key) ?? $stops[$i]['color'];
        }

        return $stops;
    }

    /** The Banner gradient's divider list default in Admin: the stops the site currently uses. */
    public static function dividerDefault(): array
    {
        return self::dividerStops();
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

    /**
     * CSS for the colours: the palette as variables, the divider gradient, the white-text edge, and the
     * single-part colours saved before the Colours panel, which stay on the part they were set for.
     */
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
            $declarations[] = '--ws-divider: linear-gradient(90deg, ' . implode(', ', array_map(fn ($s) => "{$s['color']} {$s['position']}%", $stops)) . ');';
        }

        // Single-part colours saved before the Colours panel, changed from their old defaults.
        $colors = (array) (self::saved()['colors'] ?? []);
        $rules = [];
        $kbRules = [];
        $edge = [];
        foreach (array_keys($colors) as $name) {
            $name = (string) $name;
            if (!preg_match('/^[a-z0-9_]+$/', $name) || isset(self::PALETTE[$name])) {
                continue;
            }
            $value = self::legacy($colors, $name);
            if ($value === null) {
                continue;
            }
            if (isset(self::KB_RULES[$name])) {
                [$selector, $property] = self::KB_RULES[$name];
                $kbRules[$name] = "{$selector} { {$property}: {$value}; }";
            } elseif (isset(self::TEXT_RULES[$name])) {
                $rules[] = self::TEXT_RULES[$name] . " { color: {$value}; }";
                if (self::nearWhite($value)) {
                    $edge[] = self::TEXT_RULES[$name];
                }
            } elseif ($name === 'front_outline') {
                $rules[] = ".ws-socials__content, .ws-socials__text { -webkit-text-stroke: max(2px, 0.08em) {$value}; paint-order: stroke fill; }";
            } elseif ($name === 'kb_chapter_rule') {
                $declarations[] = "--ws-kb-chapter-rule: linear-gradient({$value}, {$value});";
            } elseif ($name === 'product_text_bg') {
                // Text Body Background: a panel behind the text of the maximized product view, at Text Body Transparency.
                $transparency = $this->grav['config']->get('themes.wingspread.product_text_transparency', 0);
                $opacity = 100 - (is_numeric($transparency) ? max(0, min(100, 0 + $transparency)) : 0);
                $rules[] = ".ws-product-modal .ws-product__panel { background: color-mix(in srgb, {$value} {$opacity}%, transparent); border-radius: var(--ws-radius); padding-top: 20px; padding-right: var(--ws-product-buffer); padding-bottom: 20px; }";
            } else {
                $declarations[] = '--ws-' . str_replace('_', '-', $name) . ": {$value};";
            }
        }

        // The fine edge on white and near-white text, role by role; other text has none.
        $roles = [];
        foreach (self::EDGE_TARGETS as $role => $selector) {
            $roles[] = "{$selector} { " . (self::nearWhite($palette[$role]) ? self::EDGE : '-webkit-text-stroke: 0;') . ' }';
        }
        if ($edge) {
            $roles[] = implode(', ', $edge) . ' { ' . self::EDGE . ' }';
        }
        $roles[] = '.ws-header, .ws-header *, .ws-mobile-nav, .ws-mobile-nav * { -webkit-text-stroke: 0 !important; }';

        $css = $declarations ? [':root { ' . implode(' ', $declarations) . ' }'] : [];
        // In KB_RULES order, so hover and active rules come after the plain ones.
        foreach (array_keys(self::KB_RULES) as $name) {
            if (isset($kbRules[$name])) {
                $rules[] = $kbRules[$name];
            }
        }

        return implode("\n", array_merge($css, $roles, $rules));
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
