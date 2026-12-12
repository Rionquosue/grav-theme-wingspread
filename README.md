# Wingspread

Wingspread is a server-rendered [Grav CMS](https://getgrav.org/) theme for a personal site: a front page of social and store links, an about page, a media gallery, a product catalogue and a documentation section. It is built on [UIkit 3](https://getuikit.com/) and [PhotoSwipe 5](https://photoswipe.com/), and grew out of the Cardstack theme.

# Requirements

* Grav 2.2.36 or later (PHP 8.3+, tested on PHP 8.5)

Bundled libraries:

* UIkit 3.25.31
* PhotoSwipe 5.4.4
* PhotoSwipe Dynamic Caption plugin 1.2.7
* PhotoSwipe Video plugin 1.0.2
* hls.js 1.7.5 (Apache-2.0, `js/libs/hls/LICENSE`): plays HLS (`.m3u8`) videos in browsers without native HLS; preloaded with every page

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
footer_links:                     # Footer Elements: the footer's links, in order
  - { label: 'Contact Me', link: 'me@example.com' }   # an email address becomes a mailto link
  - { label: 'Terms & Conditions', link: '/terms' }   # a page route
  - { label: 'Licence', link: '/licence' }
  - { label: 'Discord', link: 'https://discord.gg/…' } # a full web address opens in a new tab
nav_order:                        # Navigation Order: page routes, listed pages first in this order
  - { route: /about }
  - { route: /gallery }
  - { route: /docs/getting-started }  # a sub-page orders its parent's sub-menu
default_card_image: ''            # product card image when a product has none: media://… or a URL; empty uses images/default_card_image.jpg
background_image: ''              # Global Background: image shown behind every page except docs; media://… or a URL
background_frame_opacity: 85      # Background Fade Strength: % of Page Background in the fade behind text over the image
logo: ''                          # Logo Override: image shown instead of the favicon, beside the site title; media://… or a URL
logo_size: 36                     # desktop logo height in pt (Logo Override image or favicon)
logo_size_mobile: ''              # mobile logo height in pt; empty follows the desktop size
logo_zoom: 100                    # Logo Zoom Factor in %: enlarges the logo image without changing its space
logo_underline: true              # underline the site title in the navigation bar
nav_spacing: 30                   # Navigation Spacing: px between the navigation bar's links
palette:                          # see Colours below; unset colours use the shipped palette
  accent: '#EAB308'
  link_text: '#C5ADD2'
  divider:                        # the navigation bar's divider, left to right; position in % (0-100)
    - { color: '#0A0A1A', position: 0 }
    - { color: '#FF3D5A', position: 50 }
    - { color: '#3A1A5A', position: 100 }
text_outline:                     # width in px of the edge on white text; see Colours below
  heading: 0.6
  body: 0.6
fonts:                            # font files from the Media library; see Fonts below
  body: ['media://fonts/Inter-Regular.woff2', 'media://fonts/Inter-Bold.woff2']
  heading: ['media://fonts/Display-Black.woff2']
font_size:                        # font sizes in pt; see Fonts below
  body: 12
  heading: 30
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

The theme settings pick font files (WOFF2, WOFF, TTF or OTF) from the Media library with Admin2's media picker. Upload them on the Media screen first. There are seven font settings. **Logo Font** and **Navbar Font** are with the logo settings; the rest are in the **Fonts** section:

| Setting | Text | Empty uses |
| --- | --- | --- |
| **Logo Font** | the site title | Heading Font, then Body Font |
| **Navbar Font** | navigation links, sub-menus, the menu button and the mobile menu | Body Font |
| **Body Font** | paragraphs and all other text, including the footer and buttons | the theme font |
| **Heading Font** | Headings 1 to 6 | Body Font |
| **Code Font** | code and preformatted text | the theme's code font |
| **Card Name Font** | product names on product cards | Heading Font, then Body Font |
| **Card Subtext Font** | subtitles and prices on product cards | Body Font |

Add one file per weight and style. The weight and style come from the file name: `Thin` 100, `ExtraLight` 200, `Light` 300, `Regular` 400, `Medium` 500, `SemiBold` 600, `Bold` 700, `ExtraBold` 800, `Black` 900, and `Italic` for italics (for example `Inter-SemiBoldItalic.woff2`). A name with `Variable` or `[wght` covers weights 100 to 900. Other names are read as regular weight.

Each font has a **Size** in points (pt), with a preview beside it: "Lorem Ipsum Dolor Amet..." in the font the site uses for that setting (its own, or the one it falls back to), at that size. Sizes don't fall back: an empty size keeps the theme's size for that kind of text. **Heading Font Size** is the size of Heading 1 (page and chapter titles too); Headings 2 to 6 keep the theme's proportions to it. **Card Subtext Font Size** sets the card subtitle; the price keeps its proportion to it. All text outside the navigation bar is 2pt larger than its size, set or not (`--ws-size-step` in `css/base.style.css`); Logo and Navbar sizes are used as given, and on the Front page the social link labels are 2pt smaller instead.

**Navigation Spacing** (with the logo settings) is the space in px between the navigation bar's links. Empty uses 30.

## Colours

All the colours are in one **Colours** section of the theme settings, using Admin2's colour picker (with an alpha slider for transparent colours). Each picker starts at the colour the site uses now; clearing one returns it to the shipped palette. The shipped palette, and the divider's default stops, are defined once in `wingspread.php` (`PALETTE` and `DIVIDER`).

| Group | Colour | Default | Used for |
| --- | --- | --- | --- |
| Surfaces | Page Background | `#121220` | The page, and the colour beneath background images and fades |
| | Card Surface | `#202443` | Product cards and code blocks |
| | Dark Surface | `#121E29` | Media backdrops, the lightbox, and dark text on bright Accent or Highlight fills |
| Controls | Control Fill | `#352B28` | Search, price fields, the sort menu, unselected filters, gallery category buttons |
| | Control Border | `#D9BF97` | Input and filter outlines, scrollbars and subdued trim |
| | Control Text | `#D9BF97` | Labels, placeholders and arrows on controls; lightbox icons |
| | Active Button Colour | `#AD8753` | Pressed filters |
| | Active Button Text | `#FFFFFF` | The label on pressed filters (their checkmark is Dark Surface) |
| Accents | Accent | `#EAB308` | Primary actions and focus indicators |
| | Highlight | `#FEE78A` | Primary button hover and text selection |
| | Selected Content | `#FF3D5A` | The marker for the current page, category or subcategory |
| | Detail Accent | `#BA4438` | The small rules beside the Products filter headings |
| Text | Body Text | `#E3E3DB` | Body copy, card descriptions and lightbox captions |
| | Headings | `#E3E3DB` | Headings, product titles and prices, and filter headings |
| | Links | `#C5ADD2` | Content links and the Front page's icons and their text |
| | Link Hover & Emphasis | `#E3E3DB` | Link hover, inline code and emphasized text |
| | Navigation Text | `#FEE78A` | The site title, navigation and footer links |
| | Active Navigation Text | `#EAB308` | Active and hovered navigation and footer links |

* **Banner gradient** (a dropdown): **Banner Top** (`#0E0B23`) and **Banner Bottom** (`#2C1966`) run down the navigation bar; Banner Bottom also fills the mobile menu and the footer. Under the bar is a 3px divider with its own list of colour stops, each a colour and a position from the left edge (0 to 100%). The stops are sorted by position (equal positions keep their order). With fewer than two valid stops the default six are used: `#0A0A1A` 0%, `#2E1A6A` 20%, `#FF3D5A` 40%, `#FFB347` 60%, `#FFF3C2` 80%, `#3A1A5A` 100%. The divider also underlines Knowledge Base chapter titles. Changing the banner background doesn't change the divider.
* **Background Images:** **Global Background** is shown behind every page and in the product view, except Docs and Chapter pages. Each page's **Background** setting (Options tab, on every Wingspread page template) picks what that page shows: **Global** (the Global Background; Docs and Chapter pages have none), **Image** (the page's **Background Override**, docs included; Global while it is empty) or **None** (Page Background, with no image). A page saved with an override before this setting existed keeps showing its override. A product's override also shows in its product view, and a product set to None shows no image there. The image covers the window and stays still while the page scrolls. Where text sits over an image, it fades into Page Background behind the text, feathered on every side: **Background Fade Strength** (0 to 100%, default 85) is how much Page Background shows there. On the Products page only the title, intro and filters get the fade, so the cards sit on the image; the Front page has none. With no image, everything sits directly on Page Background.
* **Advanced: Knowledge Base notices** (a dropdown): the text, label, stripe and background colours of the Info, Warning, Note and Tip notices. Everything else on Docs and Chapter pages follows the colours above.
* **White text edge:** white and near-white text (cream included) outside the navigation bar gets a very fine black edge (black at 45%, drawn under the letters) so it reads over any background. Its width is set in Text: **Heading Outline** for headings, product titles and prices, and **Body Outline** for all other text (both 0.6px by default; 0 turns it off). The Front page's link labels always get the edge, at Body Outline, whatever their colour. It follows whichever roles are white or near-white, including a custom white colour.
* **After Dark switch:** its colours are in the After Dark plugin's **Toggle Colours** settings (v0.2.4 and later). Constellation Background keeps its own colours.
* **Corners:** cards, buttons, controls and panels have a very small radius (3px), so they read as square.

### Colours saved by earlier versions

Colours saved before v0.2.19 (under `colors` and `divider_stops` in `user/config/themes/wingspread.yaml`) are ignored, so a site updated from an earlier version shows the shipped palette until colours are picked again. The old keys can be deleted from that file.

# Layout

* **Navigation bar:** a 10% gap on each side, then three boxes on one line: the logo image, the site title and the navigation (visible top-level pages in the Navigation Order, the menu button and the After Dark switch, whose container is as wide as its text). Logo and title sit on the left, the navigation on the right, at full size. When the three boxes don't fit the bar's full width, the links collapse into the menu button, the title wraps between words, and the menu button opens a dropdown, right-aligned under it and laid over the page (nothing else moves or resizes), with the links and the After Dark switch as its last row. A small script (`js/navbar-fit.js`) only measures whether they fit and sets one class; the collapsing is all CSS, and the menu button is a label for a checkbox, so it works without JavaScript. Without JavaScript (and until the script has run), a breakpoint Twig estimates from the theme's font sizes, the logo's proportions and the title, link and After Dark text stands in.
* **Navigation Order:** a list of pages in the theme settings, picked with the page picker and dragged into order: the navigation bar shows them first, left to right, then the visible top-level pages left off the list, in folder order. Sub-pages on the list order their parent's sub-menu the same way. The list only orders pages; `visible: false` still keeps a page out.
* **Sub-menus:** turn on **Navigation Sub-menu** in a top-level page's Options (`nav_submenu: true`) to list its visible sub-pages under it. On the bar, a chevron button sits after the page's link, and the sub-pages are a dropdown right-aligned under the two: it opens while the mouse is over the page, while the keyboard is on it, or with the button (for touch screens, where hover isn't used). In the collapsed menu they roll out below the page with the button, open from the start on one of its pages. The buttons are labels for checkboxes and the opening is CSS, so both work without JavaScript; `js/menu.js` adds closing with Escape or a click outside, one dropdown open at a time, and the button's expanded state for screen readers. The page's own link still opens the page.
* **Favicon:** the favicon set in Admin2 (Settings, Site Defaults, Branding, Favicon) is the browser tab icon and sits beside the site title in the navigation bar. With none set, neither is shown.
* **Logo:** the top left renders `templates/partials/logo.html.twig`, which shows the favicon and the site title. The **Logo Override** setting (an image from the Media library or a URL) replaces the favicon beside the site title. **Desktop Logo Size** and **Mobile Logo Size** set the navigation image's height in pt. Both apply to the override image or the favicon. Leaving the mobile setting empty uses the desktop size. **Logo Zoom Factor** (default 100%) enlarges the logo image inside its space, for images with empty margins or odd framing; the space it takes in the bar keeps its size. The browser tab keeps the favicon. **Underline Logo Text** underlines the site title; disabled, it has no underline, including on hover and with Firefox's "Always underline links" setting. Override the partial with your own `partials/logo.html.twig` in an inheriting theme.
* **After Dark toggle:** when the After Dark plugin is enabled, the theme's Twig puts the switch's container, a flexbox, at the end of the navigation bar, at every width. Only the switch itself uses JavaScript. Pages with `afterdark: true` in their frontmatter are hidden until a visitor switches it on. The navigation menus and the page content are After Dark regions, so switching updates them without a page reload.
* **Footer:** the **Footer Elements** list, in order: add as many links as you like, each with its text and a link (a page route, a full web address, which opens in a new tab, or an email address). It starts with Contact Me (put your email address in its link), Terms & Conditions and Licence. Elements without text or a link are left out. Until the list is changed from that default, the footer keeps the older `contact_email`, `terms_route` and `licence_route` settings' links.

# Page presets

Pick a preset by the name of the page's markdown file (e.g. `gallery.md`) or its `template:` header.

## `front`

The page content, then a set of icons, each a link to its destination, like a link-in-bio page. Add them on the page's **Links** tab:

* **Title**: names the link for screen readers and in the Links list. It is not shown on the page.
* **Icon**: an image picked with the media picker, from the page, the Media library or a URL. A plain [UIkit icon name](https://getuikit.com/docs/icon) such as `instagram` still shows that UIkit icon.
* **Destination**: the URL the icon links to.
* **Text** (optional): shown under the icon.

Every icon sits in a square box of the same size (three to a row on phones) and is scaled to fit inside it, whatever its own shape. The boxes sit in a centred row and wrap onto the next row when the row is full, and the content and rows are centred vertically on the page. Links open in a new tab. The page's text and each icon's Text are bold, about twice the size of other pages' text (scaled down on narrow screens so a heading still fits), and with the fine edge white text gets, so they read over any background. A Front page gets no fade.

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

The gallery page has one child folder per category. Each category picks its images and videos in its **Gallery Media** field (Gallery tab in Admin2), which uses Admin2's media picker: files from the site Media library, the category page's own media, or a URL, in the order listed. One file in the Media library can be used by any number of categories and products. With the field empty, a category shows every image and video in its own folder. In the lightbox, the mouse wheel zooms images. While an image is zoomed in, its caption slides away to the right (to one line at the bottom on mobile) and a caption button appears next to the zoom button to show it again. Clicking a zoomed-in image zooms it back out before a further click closes the lightbox. To show a whole category, with everything in it, only after the After Dark toggle is switched on, set its **Afterdark** switch (Gallery tab in Admin2) to Enabled, which saves `afterdark: true` in its frontmatter. Sub-categories can also be switched from the **Afterdark** switch on their row in the parent's Sub Categories list, which updates the sub-category when the parent is saved.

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

* The gallery page shows every category's media with an All / per-category filter. A category page shows its own media and its sub-categories.
* **Sub-categories:** a Gallery Category page inside another category is a sub-category, at any depth. A category shows its own media first, then its sub-categories', each with the media of the categories inside it. The parent's `subcategories` header (Gallery tab in Admin2: **Sub-category Display** and **Sub Categories**) sets how they show:
  * `display: tab` (the default): selecting the category shows a row of buttons below the category buttons, with All and one button per sub-category. A sub-category with sub-categories of its own adds a further row when selected.
  * `display: section`: the sub-categories show one after another, each under a heading with a break above it, in the All view, under the category's button and on the category's page. Categories inside a section show as sections too.
  * `items`: add a row in **Sub Categories** for each child you want to configure. Enter its folder name without the number prefix, then use that row's **Gallery Media** picker to choose and order its images or videos. Drag sub-category rows to reorder them. The media picker can use files from the parent page, the site Media library or a URL. An empty picker uses the child page's own Gallery Media selection, or its folder media if it has no selection. Legacy `order` entries follow the configured rows, then any remaining children in folder order.

``` yaml
subcategories:
  display: section
  items:
    - slug: '2026'
      media:
        - 'media://events/second.jpg'
        - 'media://events/first.jpg'
    - slug: '2025'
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

The products page shows its visible child `product` pages as cards, with filters on the left and a sort menu level with the page title. Cards, filter buttons and fields have barely rounded corners. The search, price fields, sort menu and filter buttons are bronze controls (Control Fill, Control Border and Control Text); a pressed filter turns Active Button Colour with a checkmark, and keeps a separate focus ring. A short Detail Accent rule sits beside each filter heading. With a background image shown, the title, intro and filters fade into Page Background (see Colours). Clicking a card opens a modal that fills the screen, with a carousel of the product's images and videos. Thumbnails under the carousel select an item; video thumbnails show a play button. The mouse wheel zooms an image towards the pointer, and dragging pans a zoomed image. Slides keep a small gap between them as they move. On desktop the carousel takes two thirds of the width and the details sit in the right third; on mobile the details sit below. The carousel, thumbnails and text keep a small margin on both sides. The URL hash becomes `#product-<slug>`, so a link to `/products#product-<slug>` opens that product directly.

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
* The card's store icons, at its bottom right, follow the order of the product's **Storefront Links**. A product's `order` header changes it: the stores it lists come first, in that order, and the rest follow in Storefront Links order. Links without a Store or a Link are left out.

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

With the [Store Sync](https://github.com/Rionquosue/grav-plugin-storesync) plugin, a product with a storefront link on Jinxxy, itch.io, Gumroad, Lemon Squeezy or Sellfy (with its **Product ID**; Gumroad and Sellfy links can do without) takes its price, sales and release date from those stores:

* **Price:** by the plugin's price mode (highest, lowest, manual or one store), which a product page can override with `price_mode` and `price_source`.
* **Popularity:** the stores' sales added together (Sellfy gives none).
* **Recent:** the earliest store release date, or the page date when the stores have none.

A product with no such ID uses its own `price` header. Without the plugin, every product uses its `price` header and the page date, and popularity has no sales to sort by.

With Store Sync 0.2.0's price conversion on, prices show in the visitor's currency, with a line under the cards naming it and the date of the exchange rates, and the price filter and sorting use the same currency. The footer then shows "IP Geolocation by DB-IP" at the bottom left, as DB-IP's licence asks.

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
