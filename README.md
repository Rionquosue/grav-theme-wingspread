# Wingspread

Wingspread is a server-rendered [Grav CMS](https://getgrav.org/) theme for a personal site: a front page of social and store links, an about page, a media gallery, a product catalogue and a documentation section. It is built on [UIkit 3](https://getuikit.com/) and [PhotoSwipe 5](https://photoswipe.com/), and grew out of the Cardstack theme.

# Requirements

* Grav 2.2.36 or later (PHP 8.3+, tested on PHP 8.5)

Bundled libraries:

* UIkit 3.25.31
* PhotoSwipe 5.4.4
* PhotoSwipe Dynamic Caption plugin 1.2.7
* PhotoSwipe Video plugin 1.0.2

Optional:

* [After Dark](https://github.com/Rionquosue/grav-plugin-afterdark) plugin, for the After Dark toggle in the navigation bar

# Installation

Download this repository and unzip it under `/your/site/grav/user/themes`, then rename the folder to `wingspread`. The folder name must be `wingspread`, because Grav loads the theme class from `wingspread.php`.

Set it as the active theme in `user/config/system.yaml`:

``` yaml
pages:
  theme: wingspread
```

Clear the cache with `bin/grav clear-cache`.

# Configuration

Copy `wingspread.yaml` to `user/config/themes/wingspread.yaml`, or use the Admin Panel.

``` yaml
default_lang: en
contact_email: 'me@example.com'   # footer "Contact Me" mailto link; hidden when empty
terms_route: '/terms'             # footer "Terms & Conditions" link
licence_route: '/licence'         # footer "Licence" link
default_card_image: ''            # product card image when a product has none: media://… or a URL; empty uses images/default_card_image.jpg
background_image: ''              # Global Background: image shown instead of the Background colour, except on docs; media://… or a URL
background_frame_opacity: 85      # % opacity of the frame behind a page's text when a background image is shown
logo: ''                          # Logo Override: image shown instead of the favicon, beside the site title; media://… or a URL
logo_size: 36                     # logo height in pt (Logo Override image, or the favicon without one)
logo_underline: true              # underline the site title in the navigation bar
colors:                           # see Colours below
  accent: '#FF3D5A'
  link_text: '#2E1A6A'
  front_outline: '#FFFFFF'
fonts:                            # font files from the Media library; see Fonts below
  body: ['media://fonts/Inter-Regular.woff2', 'media://fonts/Inter-Bold.woff2']
  h1: ['media://fonts/Display-Black.woff2']
font_size:                        # font sizes in pt; see Fonts below
  body: 12
  h1: 30
cardview:
  columns:                        # product tiles per row at each UIkit breakpoint
    small: 1
    medium: 2
    large: 3
    xlarge: 3
```

## In-page navigation

With **In-page Navigation** on (the default), a link to another page of the site fetches that page and swaps in its content (the navigation bar's links, the main area, the footer and the After Dark toggle), its styles and any scripts it adds, instead of loading the whole page. Everything else stays, so a live background such as Constellation Background keeps running from page to page; it is only taken down when the next page doesn't use it, and put back when a later page does. Back and forward work as usual and return to where the page was scrolled. Resting the mouse on a link for a moment fetches its page early. Links that open in a new tab, downloads, files, the admin, and pages outside the theme's layout load in full as before, as does any page whose swap fails.

The theme's scripts (gallery lightbox, product views, Products filters) start again on swapped-in content. A script of your own can listen for the `wingspread:navigate` event on `document`, dispatched after each swap.

## Fonts

The **Fonts** section of the theme settings picks font files (WOFF2, WOFF, TTF or OTF) from the Media library with Admin2's media picker. Upload them on the Media screen first. There is one setting for each kind of text:

* **Default**
* **Body**
* **Heading 1** to **Heading 6**
* **Code**
* **Navigation Bar** (links, the After Dark toggle and the mobile menu)
* **Logo Text**
* **Footer**
* **Buttons**
* **Product Cards**

Add one file per weight and style. The weight and style come from the file name: `Thin` 100, `ExtraLight` 200, `Light` 300, `Regular` 400, `Medium` 500, `SemiBold` 600, `Bold` 700, `ExtraBold` 800, `Black` 900, and `Italic` for italics (for example `Inter-SemiBoldItalic.woff2`). A name with `Variable` or `[wght` covers weights 100 to 900. Other names are read as regular weight.

A setting left empty uses **Default**. With Default empty too, it uses the only setting that has a font, and with more than one set it keeps the theme's own font.

Each setting also has a **Size** in points (pt). Sizes don't fall back: an empty size keeps the theme's size for that kind of text. **Default Size** sets the root size, which every size given in `rem` scales from. **Heading 1 Size** also covers page titles and chapter titles. **Product Cards Size** is the card's base size; the card title, subtitle and price scale from it.

## Colours

The **Colours** sections of the theme settings use Admin2's colour picker, with an alpha slider for transparent colours.

* **Global Background** (in the Palette section) replaces the Background colour on every page and in the product view, except Docs and Chapter pages. Each page's **Background** setting (Options tab, on every Wingspread page template) picks what that page shows: **Global** (the Global Background; Docs and Chapter pages have none), **Image** (the page's **Background Override**, docs included; Global while it is empty) or **None** (the Background colour, with no image, even when a Global Background is set). A page saved with an override before this setting existed keeps showing its override. A product's override also shows in its product view on the products page, and a product set to None shows no image there. The image covers the window and stays still while the page scrolls. Empty uses the Background colour, which also shows while the image loads. With a background image shown, the main area of every page that has text sits in one frame of the Background colour, at **Background Frame Opacity** (0 to 100%, default 85); the product view gets the same frame. A page with no text gets no frame.
Theme colours and text colours are kept apart: a palette colour never colours text, and a text colour never colours a background, border or icon.

* **Palette** (theme colours): Primary, Secondary, Tertiary (surfaces: cards and inputs), Background, Highlight, Subtle Highlight, Accent and Subtle Accent, then the icon colours Button Primary (icons on light backgrounds), Button Secondary (icons on dark backgrounds, such as the mobile menu button) and Button Highlight (hovered icons), which follow Primary, Subtle Highlight and Accent until set. Each field's help lists where it is used.
* **Fonts** (text colours): Primary Text (text on Primary and Secondary, such as hovered navigation links), Secondary Text (navigation and footer links), Branding Text (the site title), Body Text, Header Text (heading 1, page titles, card titles), **Subheader Text** (a dropdown with Header 2 to 6 Text), Highlight Text (link hover, subtitles, inline code), Link Text (every link, including the text under the Front page icons) and Front Page Outline (the outline round the Front page's text). After them come overrides that each cover one kind of text: Default Text, Code Text, Navigation Bar Text, Footer Text, Button Text and Product Card Text.
* **Content**, **Forms**, **Header, Footer and Media**, **Product Cards:** overrides for single parts of the site, such as code blocks, input borders, the After Dark switch, lightbox captions, card shadows and the store filter buttons. Their names end in Text when they colour text.
* **Text Body Background** and **Text Body Transparency** (Product Cards): a panel behind the text of the maximized product view (title, description and store buttons), in that colour at that transparency (0 is solid, 100 invisible). Without a colour there is no panel.
* **Knowledge Base:** the `docs` and `chapter` pages (background, text, headings, links, sidebar, breadcrumb, previous/next links, chapter title and its underline) and the Info, Warning, Note and Tip notices. Until changed, docs pages use the site and Fonts colours; a changed Knowledge Base colour takes precedence on docs pages.

Each field shows the colour in use. A field you have not changed is not saved, so a colour that follows the palette (for example the inline code background, which is Subtle Highlight) keeps following it when the palette changes. A changed field has a revert arrow beside its label that returns it to its default. **Chapter Title Underline** shows black until set, as its default is the palette gradient.

# Layout

* **Navigation bar:** visible top-level pages, in folder order. Below 960px it collapses into a burger button that drops the links down under the bar.
* **Favicon:** the favicon set in Admin2 (Settings, Site Defaults, Branding, Favicon) is the browser tab icon and sits beside the site title in the navigation bar. With none set, neither is shown.
* **Logo:** the top left renders `templates/partials/logo.html.twig`, which shows the favicon and the site title. The **Logo Override** setting (an image from the Media library or a URL) replaces the favicon beside the site title. **Logo Size** sets the logo's height in pt, for the override image or, without one, the favicon; the browser tab keeps the favicon. **Underline Logo Text** underlines the site title; disabled, it has no underline, including on hover and with Firefox's "Always underline links" setting. Override the partial with your own `partials/logo.html.twig` in an inheriting theme.
* **After Dark toggle:** when the After Dark plugin is enabled, its switch sits right of the last navigation link; on narrow screens it moves into the menu under the burger button, in its own row under the links. Pages with `afterdark: true` in their frontmatter are hidden until a visitor switches it on. The navigation menus and the page content are After Dark regions, so switching updates them without a page reload.
* **Footer:** Contact Me, Terms & Conditions, Licence, configured above.

# Page presets

Pick a preset by the name of the page's markdown file (e.g. `gallery.md`) or its `template:` header.

## `front`

The page content, then a set of icons, each a link to its destination, like a link-in-bio page. Add them on the page's **Links** tab:

* **Title**: names the link for screen readers and in the Links list. It is not shown on the page.
* **Icon**: an image picked with the media picker, from the page, the Media library or a URL. A plain [UIkit icon name](https://getuikit.com/docs/icon) such as `instagram` still shows that UIkit icon.
* **Destination**: the URL the icon links to.
* **Text** (optional): shown under the icon.

Every icon sits in a square box of the same size (three to a row on phones) and is scaled to fit inside it, whatever its own shape. The boxes sit in a centred row and wrap onto the next row when the row is full, and the content and rows are centred vertically on the page. Links open in a new tab. The page's text and each icon's Text are bold, about twice the size of other pages' text (scaled down on narrow screens so a heading still fits), and outlined in **Front Page Outline** (white by default, in Colours: Fonts), so they read over any background. A Front page gets no frame.

``` yaml
links:
  - title: Bluesky
    icon: bluesky.svg
    url: https://bsky.app/profile/example
    text: '@example'
  - title: Etsy
    icon: etsy
    url: https://etsy.com/shop/example
```

## `default`

A plain article. Use it for the about page, terms and licence. Set `visible: false` on terms and licence to keep them out of the navigation bar.

## `gallery` and `gallery_category`

The gallery page has one child folder per category. Each category picks its images and videos in its **Gallery Media** field (Gallery tab in Admin2), which uses Admin2's media picker: files from the site Media library, the category page's own media, or a URL, in the order listed. One file in the Media library can be used by any number of categories and products. With the field empty, a category shows every image and video in its own folder. In the lightbox, the mouse wheel zooms images. While an image is zoomed in, its caption slides away to the right (to one line at the bottom on mobile) and a caption button appears next to the zoom button to show it again. Clicking a zoomed-in image zooms it back out before a further click closes the lightbox. Set `afterdark: true` on a category to show it only after the After Dark toggle is switched on.

``` yaml
gallery:
  - 'media://gallery/tree.jpg'
  - 'media://gallery/walk.mp4'
  - local.jpg
```

```
03.gallery/gallery.md
  01.landscapes/gallery_category.md
    tree.jpg
    tree.jpg.meta.yaml
    walk.mp4
    walk.mp4.meta.yaml
  02.events/gallery_category.md
    ...
```

* The gallery page shows every category's media with an All / per-category filter. A category page shows only its own media.
* **Sub-categories:** a Gallery Category page inside another category is a sub-category, at any depth. A category shows its own media first, then its sub-categories', each with the media of the categories inside it. The parent's `subcategories` header (Gallery tab in Admin2: **Sub-category Display** and **Sub-category Order**) sets how they show:
  * `display: tab` (the default): selecting the category shows a row of buttons below the category buttons, with All and one button per sub-category. A sub-category with sub-categories of its own adds a further row when selected.
  * `display: section`: the sub-categories show one after another, each under a heading with a break above it, in the All view, under the category's button and on the category's page. Categories inside a section show as sections too.
  * `order`: folder names of the sub-categories, without the number prefix, in the order they show. Those not listed follow in folder order.

``` yaml
subcategories:
  display: section
  order: ['2026', '2025']
```

```
03.gallery/gallery.md
  02.events/gallery_category.md      # subcategories: display: section
    01.2025/gallery_category.md
    02.2026/gallery_category.md
```
* Clicking an item opens it full screen in PhotoSwipe with zoom. The description sits on the right on desktop. On mobile it sits at the bottom and shrinks to one line while zoomed in.
* `.meta.yaml` sidecar fields (the Media manager and the page media panel edit these):
  * `description`: caption text; line breaks are kept.
  * `alt`: image alt text.
  * `width`, `height`: video size in pixels (default 1920 × 1080). Image sizes are read from the file.

## `products` and `product`

The products page shows its visible child `product` pages as cards, with filters on the left and a sort menu level with the page title. Cards have slightly rounded corners. The filter buttons are filled with Subtle Highlight (override: **Category Unselected** in Product Cards) and turn Highlight when pressed. With a background image shown, the products page gets no frame: the title and each paragraph get their own backing, and the filter sidebar sits on a panel, in the Background colour at Background Frame Opacity. Clicking a card opens a modal that fills the screen, with a carousel of the product's images and videos. Thumbnails under the carousel select an item; video thumbnails show a play button. The mouse wheel zooms an image towards the pointer, and dragging pans a zoomed image. Slides keep a small gap between them as they move. On desktop the carousel takes two thirds of the width and the details sit in the right third; on mobile the details sit below. The carousel, thumbnails and text keep a small margin on both sides. The URL hash becomes `#product-<slug>`, so a link to `/products#product-<slug>` opens that product directly.

``` yaml
title: 'Red Shoes'
subtitle: 'Walk the brick road'
taxonomy:
  category: [shoes]
stores:
  - { store: Jinxxy, url: 'https://jinxxy.com/creator/red-shoes', product_id: 'abc123' }
  - { store: itch.io, url: 'https://creator.itch.io/red-shoes', product_id: '1234567' }
support: /docs/products/red-shoes
card: 'media://products/red-shoes-card.jpg'
carousel:
  - 'media://products/red-shoes-front.jpg'
  - 'media://products/red-shoes-side.jpg'
  - 'media://products/red-shoes.mp4'
```

* **Carousel** (Product tab in Admin2) picks the carousel's images and videos with Admin2's media picker: files from the site Media library, the product page's own media, or a URL. Add them with **Add media…** and set the order with each item's move earlier and move later buttons. One file in the Media library can be used by any number of products and gallery categories. With the field empty, the carousel shows every image and video in the product's own folder.
* **Card** (Product tab in Admin2) picks the card's image with the same media picker. Empty uses the first image in the carousel.
* A card shows its **Card** image, else the first image in the carousel (or the theme's **Default Card Image** setting, picked from the Media library or a URL; empty uses `images/default_card_image.jpg`), its title, its `subtitle` on up to two lines, its price at the bottom left, and an icon link to each of its `stores`. On hover the text covers half of the card.
* **Storefront Links** (Product tab in Admin2): each link picks its **Store** from a dropdown of the theme's **Stores** setting, with its **Link** (`url`) and **Product ID** (`product_id`, for Store Sync).
* **Stores** (theme settings) lists each store's **Name** and **Icon**, picked with the media picker from the Media library or a URL. The icon shows on the card and on the store's button in the product view. A store without an icon gets the `link` icon on the card and no icon on its button.
* The card's store icons follow the order of the theme's **Stores**. A product's `order` header changes it: the stores it lists come first, in that order, and the rest follow in the theme's order.

``` yaml
order: [itch.io, Jinxxy]
```
* `support` is a site route or a full URL.

### Filters and sorting

* **Search** matches the title and subtitle.
* **Categories** lists each `taxonomy.category` of the shown cards as a toggle. With several on, a card must be in all of them; with none on, every card shows.
* **Stores** lists each store of the shown cards as a toggle, combined the same way.
* **Price** keeps cards between the minimum and maximum; **Free only** keeps cards priced 0.
* The sort menu orders cards by price (high to low or low to high), popularity (sales) or recent (release date). Cards without a price go last when sorting by price.
* Cards float to their new places over 0.1 seconds as filters and sorting change.

### Price, sales and release date

With the [Store Sync](https://github.com/Rionquosue/grav-plugin-storesync) plugin, a product with a **Product ID** on a Jinxxy or itch.io storefront link takes its price, sales and release date from Jinxxy and itch.io:

* **Price:** by the plugin's price mode (highest, lowest, manual or one store), which a product page can override with `price_mode` and `price_source`.
* **Popularity:** Jinxxy and itch.io sales added together.
* **Recent:** the earliest store release date, or the page date when the stores have none.

A product with no such ID uses its own `price` header. Without the plugin, every product uses its `price` header and the page date, and popularity has no sales to sort by.

### After Dark categories

Categories named in the products page's `afterdark_categories` header are After Dark only. While After Dark is off, their toggles are not shown and every card in them is left out.

``` yaml
title: Products
afterdark_categories: [nsfw-base]
```

## `docs` and `chapter`

A documentation section built from folders and subfolders, ported from Learn2:

* A sidebar tree of the section, numbered at the top level. A branch expands when you are on it or inside it.
* Breadcrumbs.
* Previous and next links in reading order (depth first, folder order).

The top `docs` page is the root of the tree. Every `docs` or `chapter` page below it joins the tree, and `chapter` pages render as a centred chapter title page.

```
05.docs/docs.md
  01.getting-started/chapter.md
    01.installation/docs.md
    02.configuration/docs.md
  02.products/chapter.md
    01.red-shoes/docs.md
```

# Demo content

`_demo/pages` holds a sample site using every preset. Copy it to `user/pages`. The Eclipse Print product includes an example video. The Eclipse Print and Starfield Lamp products and the After Dark gallery category are flagged `afterdark: true`, so they appear once the After Dark toggle is switched on. The Eclipse Print, Starfield Lamp and After Dark images and the video were generated for the demo with ffmpeg.

# Languages

`en`, `fr`.
