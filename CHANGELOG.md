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
