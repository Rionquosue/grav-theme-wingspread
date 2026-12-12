# v0.2.73
## 12/12/2026

1. [](#new)
    * Seven font settings: **Logo Font** and **Navbar Font** (with the logo settings), and **Body**, **Heading**, **Code**, **Card Name** and **Card Subtext** fonts (in Fonts). An empty font falls back: Logo and Card Name to Heading, then Body; Heading, Navbar and Card Subtext to Body
    * Each font size shows a preview beside it, "Lorem Ipsum Dolor Amet..." in the font the site uses for that setting, at that size, updating as the size or font changes
    * **Navigation Spacing** setting: the space in px between the navigation bar's links (default 30)
2. [](#improved)
    * **Heading Font Size** sets Heading 1, and Headings 2 to 6 keep the theme's proportions to it
3. [](#bugfix)
    * Breaking: the old font settings (Default, Headings 1 to 6, Navigation Bar, Logo Text, Footer, Buttons, Product Cards) are no longer read; pick fonts again in the new settings

# v0.2.72
## 12/11/2026

1. [](#new)
    * **Navigation Order** theme setting: pick pages with the page picker and drag them into order. The navigation bar shows them first, then the other visible top-level pages in folder order; sub-pages on the list order their parent's sub-menu the same way
    * **Navigation Sub-menu** page option (`nav_submenu: true`): the page's visible sub-pages open in a dropdown under it on the navigation bar (on hover, keyboard focus or its chevron button) and roll out under it in the collapsed menu, open on its own pages. Works without JavaScript; with it, Escape and an outside click close it
2. [](#improved)
    * The navigation bar's fit estimate counts the sub-menu buttons, and the Navbar font settings apply to the sub-menus

# v0.2.71
## 12/09/2026

1. [](#new)
    * Product carousel works without JavaScript: swipe or scroll through the slides, use the arrows either side (they wrap around), or pick a thumbnail; the current thumbnail is highlighted
2. [](#improved)
    * The product page's details stay beside the carousel without JavaScript, and drop below it where the navigation bar collapses (with or without JavaScript) instead of at a fixed 960px

# v0.2.70
## 12/09/2026

1. [](#new)
    * HLS videos (`.m3u8` playlists, from the page folder or a URL) play through hls.js in browsers without native HLS; Safari, iOS and Chrome keep their own player. Without JavaScript, the browser plays what it can natively
    * `.m3u8` is a video type in page media; `.ts` and `.m4s` segments can be uploaded beside the playlist
    * Bundles hls.js 1.7.5 (Apache-2.0), preloaded with every page
2. [](#improved)
    * An HLS video is a typed source, so browsers that can't play it natively show an empty player instead of an error before hls.js takes over

# v0.2.69
## 12/09/2026

1. [](#new)
    * Backdrop Blur setting (after the logo settings): how far the backdrop behind text over a background image softens out at its edges, 0-200px. 0 gives hard edges; the default stays 40px

# v0.2.68
## 12/09/2026

1. [](#improved)
    * Menu dropdown: links are centred; it closes on a click outside it (without JavaScript too) and on Escape; the menu button is a 44px target; the dropdown never runs past the bottom of the window
    * The After Dark age and blocked dialogs are a centred card in the theme's colours, outlined with the divider gradient, with theme buttons
    * Gallery filter buttons link to their category pages, so they work without JavaScript; the selected one is marked as current for screen readers
    * Gallery sub-category buttons are smaller with a fainter outline, so they read as secondary to the category row
    * Gallery thumbnails always have a name: their alt text, else their description, else the category title
    * Product page: the carousel takes the first image's shape (at most 640px tall) and sits beside the details, instead of a fixed 4:3 box with empty sides; images are never cropped
    * Product thumbnails are fitted whole in their square, on 80% black, instead of cropped
    * Product filter toggles are uppercase like the other buttons; filter headings are h2 (same look)
    * Error pages link onward: home, products and documentation
2. [](#bugfix)
    * The product page and modal showed blank store buttons for rows without a store or link; they use the same store list as the products page
    * The product page had no h1: the title is h1 there (h2 in the modal), with the same look
    * The sort menu showed no focus: its focus border now applies, with the theme's focus glow

# v0.2.67
## 12/09/2026

1. [](#improved)
    * The menu button expands into the dropdown: when open, the dropdown wraps around the button (in its top right corner), then the links and the After Dark switch, all right-aligned with even space around them
    * The dropdown's outline is 3px, as wide as the divider under the header, in the divider's colours run corner to corner

# v0.2.66
## 12/09/2026

1. [](#improved)
    * The menu dropdown grows out of the menu button: its top right corner sits just under the button's icon, and it opens by scaling out from there
    * The dropdown has slightly rounded corners and a thin outline in the divider's gradient colours

# v0.2.65
## 12/09/2026

1. [](#improved)
    * The menu button opens a dropdown, right-aligned under the button and laid over the page, instead of expanding the whole header: nothing else moves or resizes. The links and the After Dark switch (its last row) are right-aligned. All HTML and CSS

# v0.2.64
## 12/09/2026

1. [](#improved)
    * The navigation bar collapses into the menu button exactly when the logo, title and navigation (After Dark included) stop fitting the bar's full width. A small script (`js/navbar-fit.js`) only measures and sets one class; the collapsing is all CSS
    * Without JavaScript, and until the script runs, Twig estimates the breakpoint from the theme's font sizes, the logo's proportions and the title, link and After Dark text, and writes it into the page, replacing the fixed 960px breakpoints
    * The collapse rules are in one place (`templates/partials/navbar-collapse.css.twig`), used for both

# v0.2.63
## 12/09/2026

1. [](#bugfix)
    * With After Dark enabled, the navigation bar collapses until the bar itself has room for the After Dark switch (960px + 18.75rem of page: its 15rem width, as the bar is 80% of the page)

# v0.2.62
## 12/09/2026

1. [](#bugfix)
    * Removing a row from a gallery category's Sub Categories list and saving deletes that sub-category's page, so it leaves the gallery. Child categories that were never in the list stay
    * The site title is vertically centred on the navigation text

# v0.2.61
## 12/09/2026

1. [](#bugfix)
    * The After Dark switch's container is as wide as its text, so larger fonts and Navbar Text Sizes no longer overflow it
2. [](#improved)
    * With After Dark enabled, the navigation bar collapses up to 960px plus 15rem, an estimate of the switch's width

# v0.2.60
## 12/09/2026

1. [](#improved)
    * With After Dark enabled, the navigation bar collapses into the menu button up to 960px plus the After Dark switch's width (its container is a fixed 11.25rem), so the switch never crowds the bar
    * When the bar is collapsed, the After Dark switch is the last row of the menu, shown with it; all CSS
2. [](#bugfix)
    * Logo Text Size and Navbar Text Size were overridden by the bar's own sizes; both now apply
    * The logo text was always 0.875em instead of its 1.5em default
    * Underline Logo Text is the only thing that underlines the site title: the link's underline no longer reaches it

# v0.2.59
## 12/09/2026

1. [](#improved)
    * Request guard: the public site takes only page views. Any method other than GET or HEAD, and any Grav task or action (a form field or `/task:` in the address), is refused (405 or 403) unless the visitor is signed in as an administrator. The API keeps its own sign-in, and the After Dark switch is handled before this by its plugin

# v0.2.58
## 12/09/2026

1. [](#improved)
    * The navigation bar is HTML and CSS only: logo and title on the left, navigation on the right, at full size, with the links collapsing into the menu button below 960px wide (a fixed breakpoint)
    * The menu button is a label for a checkbox, so the menu opens and closes without JavaScript
    * The After Dark switch sits in its own flexbox container at the end of the navigation bar at every width; only the switch itself uses JavaScript
    * The site title's font and size settings sit directly beneath Underline Logo Text in the theme settings
2. [](#removed)
    * The navigation bar's fitting script (`js/navfit.js`) and shrinking, and the script that moved the After Dark switch into the menu (`js/header.js`)

# v0.2.57
## 12/09/2026

1. [](#improved)
    * The navigation bar stays at full size, logo and title on the left and navigation on the right, until its boxes collide; only then do they shrink with the bar (the title and navigation to half size, then the logo to 80%)
    * The title stays on one line beside the links
2. [](#bugfix)
    * The links no longer collapse into the menu button while there is room for them

# v0.2.56
## 12/09/2026

1. [](#improved)
    * The navigation bar is built in flexbox and sized in relative units: the logo, title and navigation boxes can't overlap, and they scale with the bar's width in CSS (the title and navigation down to half size, then the logo to 80%)
    * The script only switches the links into the menu button when they no longer fit, and back when they do; the logo, title and button return to full size while collapsed
    * Without JavaScript the navigation wraps onto its own line rather than leave the bar
2. [](#bugfix)
    * The site title and links no longer overlap each other at some window widths

# v0.2.55
## 12/09/2026

1. [](#improved)
    * The navigation bar is a fixed-width box, 80% of the page with a 10% margin on each side, and nothing in it can reach into the margins
    * Every page and link works without JavaScript: the menu button and the documentation's Contents button open their lists, product cards link to each product's own page, and icon-only links show their name until their icon is drawn
2. [](#bugfix)
    * The After Dark switch no longer reaches into the right-hand margin of the navigation bar

# v0.2.54
## 12/09/2026

1. [](#improved)
    * The navigation bar resizes smoothly with the window: its shrinking is worked out by the browser's CSS from the bar's width, and the script only measures the bar when its content changes (page, fonts, links, After Dark)

# v0.2.53
## 12/09/2026

1. [](#new)
    * **Logo Zoom Factor** theme setting (default 100%): enlarges the logo image inside its space, for images with empty margins or odd framing, without changing the space it takes in the navigation bar
2. [](#improved)
    * The navigation bar is three boxes (logo, site title, navigation) between 10% gaps on each side. The title and navigation shrink together down to half size first, then the logo down to 80%; past that the links collapse into the menu button and the logo and bar return to full size
    * The navigation bar's size no longer depends on the page, category or previous window size: the same width always gives the same result
3. [](#bugfix)
    * The navigation never reaches into the right-hand gap, including after switching After Dark adds or removes links
    * A gallery page with a single category shows that category's sub-category row

# v0.2.52
## 12/09/2026

1. [](#bugfix)
    * The page never scrolls sideways: long words and URLs, code blocks, tables, embedded media and product thumbnails wrap or shrink to fit, and a long site title wraps beside the menu button on phones
    * The navigation bar is always exactly as wide as the page, including while it stays at the top of the screen

# v0.2.51
## 12/09/2026

1. [](#bugfix)
    * The page keeps the scrollbar's space whether or not it scrolls, so the layout and navigation bar no longer change width when switching gallery categories
    * The navigation bar re-fits after switching After Dark, when its links change

# v0.2.50
## 12/09/2026

1. [](#new)
    * Gallery categories have their own **Afterdark** switch (Enabled | Disabled) on the Gallery tab, so a whole top-level category can be After Dark only, not just sub-categories

# v0.2.34
## 12/07/2026

1. [](#improved)
    * Give gallery subcategories their own ordered media pickers and draggable rows.

# v0.2.33
## 12/06/2026

1. [](#new)
    * **Mobile Logo Size** sets the mobile navigation logo or favicon height independently of **Desktop Logo Size**. Leaving it empty keeps the existing size.

# v0.2.27
## 12/06/2026

1. [](#new)
    * **Footer Elements** setting: any number of footer links in order, each a page route, a web address (opens in a new tab) or an email address. It starts with Contact Me, Terms & Conditions and Licence, and replaces the Contact Email, Terms & Conditions Route and Licence Route settings (their links stay until the list is changed)
2. [](#improved)
    * On desktop the navigation bar always stays on one line in the same order, and the logo image keeps its size: when it doesn't fit, the site title, link texts and After Dark label shrink together instead of wrapping

# v0.2.26
## 12/06/2026

1. [](#bugfix)
    * Scrolling past the top or bottom of a page no longer bounces, so no gap opens above the banner or below the footer

# v0.2.25
## 12/06/2026

1. [](#improved)
    * Every part of a product card's hover takes 0.75 seconds: the image, price and store icon zooms, the card's lift and shadow, the image area shortening, the details growing, the image fade and the title and subtitle blur

# v0.2.24
## 12/06/2026

1. [](#improved)
    * A product card's image stays at full size on hover: the image area's shortening crops it instead of squashing it, and it still zooms in 10%
    * A card's store icons are twice the size, and on hover they and the price zoom in slightly, the icons growing up and to the left from the card's corner
    * With Store Sync 0.2.0, prices show in the visitor's currency, with a line under the cards naming it and the date of the exchange rates, and "IP Geolocation by DB-IP" at the bottom left of the page as DB-IP's licence asks

# v0.2.23
## 12/06/2026

1. [](#bugfix)
    * Product cards expand on hover again as before v0.2.22 (the image area shortens, the details grow upward and the card lifts); only the image's zoom (10% over half a second) changed
2. [](#improved)
    * A card's store icons (bottom right) follow the order of the product's Storefront Links, after any stores in its `order` header, instead of the theme's Stores order

# v0.2.22
## 12/06/2026

1. [](#improved)
    * Hovering a product card zooms its image in 10% over half a second, instead of shrinking the image and moving the card

# v0.2.21
## 12/06/2026

1. [](#improved)
    * The Front page's link labels get the fine black edge too, at Body Outline, whatever their colour

# v0.2.20
## 12/06/2026

1. [](#new)
    * **Heading Outline** and **Body Outline** (Colours, Text): the width of the fine black edge on white and near-white headings, and on all other such text
2. [](#improved)
    * All text outside the navigation bar is 2pt larger, including sizes set in Fonts; the navigation bar and logo keep their sizes
    * Front page social link labels are 2pt smaller

# v0.2.19
## 12/06/2026

1. [](#bugfix)
    * Colours saved by earlier versions are ignored, so the shipped palette shows as intended. Before, old light-theme colours carried over into the new roles: on an updated site the Products page's fields and filter buttons could come out as blank pale boxes, with fill, border and text all the same colour. The Colours panel now saves under `palette` (the divider under `palette.divider`), so colours must be picked again

# v0.2.18
## 12/06/2026

1. [](#new)
    * A new palette by default: near-black ink violet page, midnight blue cards, dark bronze controls, warm cream text and antique-gold pressed filters, under a purple navigation bar
    * One **Colours** section replaces the seven colour sections: Surfaces, Controls, Accents and Text, a **Banner gradient** dropdown (Banner Top and Bottom, and the divider as a list of colour stops, each with its own position), Background Images and an **Advanced: Knowledge Base notices** dropdown
    * White and near-white text outside the navigation bar gets a very fine black edge
    * Pressed filters show a checkmark; the current page, category and contents entry carry a Selected Content marker; filter headings have a small Detail Accent rule
2. [](#improved)
    * **Background Fade Strength** (formerly Background Frame Opacity, same value): text over a background image sits on a fade into Page Background, feathered on every side, instead of a frame
    * Cards, buttons, controls and panels have barely rounded corners (3px), so they read as square
    * The After Dark switch takes its colours from the After Dark plugin's new Toggle Colours settings
    * Colours saved by earlier versions are kept: changed ones carry over to their new role or stay on their own part, and ones left at their old defaults give way to the new palette. Nothing in the site's settings is rewritten
3. [](#bugfix)
    * The current page in a breadcrumb takes the Headings colour (UIkit's grey won before)
    * The Knowledge Base Notice Label Text colour now applies

# v0.2.17
## 12/06/2026

1. [](#improved)
    * Front page icons each sit in a square box of the same size and are scaled to fit inside it, whatever their own shape; three to a row on phones
    * On narrow screens the After Dark switch is in the burger menu, in its own row under the links, instead of squeezed into the navigation bar
    * Front page text is bold, about twice the size (scaled down on narrow screens) and outlined in the new **Front Page Outline** colour (white by default, Colours: Fonts), instead of sitting on backing boxes

# v0.2.16
## 12/06/2026

1. [](#new)
    * **In-page Navigation** (on by default): links to other pages swap in the new page's content instead of loading the whole page, so a live background keeps running; back, forward and scroll positions work as before

# v0.2.15
## 12/05/2026

1. [](#new)
    * **Background** (Options tab, every Wingspread page template): Global, Image (the page's Background Override) or None, so a page can show the plain Background colour even when a Global Background is set. Pages saved with an override keep it
1. [](#improved)
    * Unpressed Products page filter buttons are filled with Subtle Highlight, so they look clickable; the override is **Category Unselected** (Colours: Product Cards), which replaces the Button Background palette field

# v0.2.14
## 12/04/2026

1. [](#new)
    * **Button Background** (Colours: Palette) fills the Products page filter buttons; empty uses Tertiary
1. [](#improved)
    * Product cards have slightly rounded corners
    * The Products page sort menu sits level with the page title
    * Products page filter buttons have a solid body; pressed buttons use Highlight with Header Text (Active Filter Background and Active Filter Text still override)
    * Products pages with a background image no longer get a frame; the title and each paragraph get their own backing and the filter sidebar gets a panel

# v0.2.13
## 12/04/2026

1. [](#improved)
    * Front pages with a background image no longer get a frame; the heading, each paragraph and each icon's Text get their own backing instead

# v0.2.12
## 12/04/2026

1. [](#new)
    * **Text Body Background** and **Text Body Transparency** (Colours: Product Cards): a panel behind the text of the maximized product view
    * **Button Primary**, **Button Secondary** and **Button Highlight** (Colours: Palette) colour standalone icons: close buttons, the mobile menu button, docs arrows, icons in buttons, card store link icons and Front page UIkit icons
1. [](#improved)
    * Theme colours and text colours are separate. Colours: Palette is Primary, Secondary, Tertiary, Background, Highlight, Subtle Highlight, Accent and Subtle Accent and colours only backgrounds, borders, lines and icons. Colours: Fonts holds Primary, Secondary, Branding, Body, Header (with Header 2 to 6 in a Subheader Text dropdown), Highlight and Link Text, then the per-kind overrides
    * Override fields that colour text are named "… Text"; Card Shadow moves to Product Cards, which gains Filter Button Border and Active Filter Background, and Header, Footer and Media gains Lightbox Caption Link Text
    * Colour setting keys are renamed: colours saved under the old keys are no longer read and need setting again
    * Keyboard focus outlines use Accent

# v0.2.11
## 12/04/2026

1. [](#improved)
    * The `socials` preset is combined into `front`: each link has a **Title** (screen readers only), an **Icon** from the media picker, a **Destination** and an optional **Text** shown under the icon, in the Socials layout with the page content above; a plain UIkit icon name still works
    * Front page links are no longer limited to 16

# v0.2.10
## 12/04/2026

1. [](#new)
    * Gallery sub-categories: Gallery Category pages inside a category, shown as a row of buttons (`subcategories.display: tab`) or as sections under headings (`section`), in the order set by `subcategories.order`
    * **Background Override** (Options tab) on every Wingspread page template replaces the global background on that page; a product's override also shows in its product view
1. [](#improved)
    * **Background Image** is now **Global Background** and no longer applies to Docs and Chapter pages
    * The colour and font sections of the theme settings collapse
    * Card store icons follow the order of the theme's Stores; a product's `order` header (a list of stores) puts those stores first
1. [](#bugfix)
    * Firefox's "Always underline links" setting no longer underlines the logo text

# v0.2.9
## 12/04/2026

1. [](#new)
    * **Stores** theme setting: each store's name and icon, picked with the media picker; the icon shows on product cards and on the store's button in the product view
1. [](#improved)
    * Storefront Links pick their **Store** from the theme's Stores, with a **Link** and a **Product ID** (for Store Sync 0.1.1); the per-link Title and Icon and the product's Jinxxy Product ID and Game/Asset ID fields are removed
    * Product card taglines show up to two lines

# v0.2.8
## 12/04/2026

1. [](#new)
    * **Background Image** setting (Colours, Palette) replaces the page background colour with an image from the Media library or a URL; without one the page background colour is used
    * Pages with text get one frame behind the text in the page background colour when a background image is set, with its opacity set by **Background Frame Opacity**
    * `socials` page preset: up to 16 icons, each a link to its destination, centred and wrapping onto new rows

# v0.2.7
## 12/04/2026

1. [](#bugfix)
    * **Logo Override** replaces the logo (the favicon) in the navigation bar; the site title stays beside it
    * **Logo Size** also sets the favicon's height when no override is set

# v0.2.6
## 12/04/2026

1. [](#bugfix)
    * The navigation bar grows with the logo and keeps space above and below it
    * The active navigation underline stays under the link text at any bar height

# v0.2.5
## 12/04/2026

1. [](#improved)
    * Palette colours are named for what they colour: Dark, Primary, Subtle Accent, Accent, Accent Text, Highlight, Light Text, Muted Light Text, Page Background and Body Text (saved settings keep working)

# v0.2.4
## 12/04/2026

1. [](#new)
    * **Colours** theme settings for the palette, each kind of text (Fonts), content, forms, header, footer, media, product cards and the knowledge base, with Admin2's colour picker
    * **Logo Override** setting replaces the site title in the navigation bar with an image from the Media library or a URL, sized by **Logo Size** in pt
    * **Underline Logo Text** setting turns the site title's underline on or off
    * A size in pt for each Fonts setting
1. [](#improved)
    * The product view gives the carousel two thirds of the width, with a margin on both sides of the carousel, thumbnails and text

# v0.2.3
## 12/04/2026

1. [](#new)
    * **Fonts** theme settings pick font files from the Media library for default, body, each heading level, code, the navigation bar, logo text, footer, buttons and product cards
    * The favicon set in Admin2's Branding settings is the browser tab icon and sits beside the site title in the navigation bar
1. [](#improved)
    * itch.io ID field is labelled **Game/Asset ID**
    * Theme details link to Rionquosue's GitHub

# v0.2.2
## 12/04/2026

1. [](#new)
    * **Card** media picker on a product's Product tab chooses the image on its card

# v0.2.1
## 12/04/2026

1. [](#new)
    * Product **Carousel** and gallery category **Gallery Media** fields pick images and videos with Admin2's media picker, from the site Media library, the page's own media or a URL, in a set order. One Media library file can be used by any number of pages
    * **Default Card Image** theme setting for cards with no image
1. [](#bugfix)
    * Alt text from a media file's metadata now reaches the carousel and gallery

# v0.2.0
## 12/03/2026

1. [](#new)
    * Products page as a store: search, category and store toggles, price range and Free only filters, and a sort menu (price, popularity, recent). Cards float into place when filters change
    * Cards show the title, tagline, price and store icon links
    * Price, sales and release dates from the Store Sync plugin, with a price mode and price store per product
    * After Dark categories on the products page
    * Error page template for 404 and other errors
1. [](#improved)
    * Card details cover half of the card on hover

# v0.1.0
## 12/03/2026

1. [](#new)
    * First release of Wingspread, reworked from Cardstack: UIkit 3 page presets (front, about, gallery, products, docs), PhotoSwipe gallery with captions, full-screen product modal with a zoomable carousel, After Dark toggle support, Learn2-style documentation pages
