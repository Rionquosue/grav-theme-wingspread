// Font size field for the theme's Fonts settings: the size in points, with a preview beside it that
// shows "Lorem Ipsum Dolor Amet..." in the font the site will use, at that size.
//
// Blueprint: `type: font_size` on `font_size.<key>`, which previews the files of `fonts.<key>`; `append`
// and `validate` min/max as for a number field. `media_url` (the site Media library's URL) is added by
// wingspread.php (onApiBlueprintResolved). A setting with no font previews the font it falls back to,
// as wingspread.php's FONT_FALLBACK does; with none, the theme font.

const TAG = window.__GRAV_FIELD_TAG || 'grav-wingspread--font_size';
const TEXT = 'Lorem Ipsum Dolor Amet...';

// Where a font setting with no font takes its font from, nearest first (wingspread.php FONT_FALLBACK).
const FALLBACK = {
    body: [],
    heading: ['body'],
    code: [],
    navbar: ['body'],
    logo: ['heading', 'body'],
    card_subtext: ['body'],
    card_name: ['heading', 'body'],
};

// The size each setting has on the site when its size is empty, in pt (the theme's own sizes, with the
// 2pt size step outside the navigation bar).
const THEME_SIZE = {
    body: 13.5, heading: 33.5, code: 12.5, navbar: 12.25, logo: 21, card_name: 18.5, card_subtext: 16.25,
};

// Loaded font files, by URL: the FontFace's family, or null while loading / when it failed.
const faces = new Map();
let counter = 0;

function loadFace(url) {
    if (faces.has(url)) return faces.get(url);
    const entry = { family: `ws-preview-${++counter}`, ready: null };
    entry.ready = new FontFace(entry.family, `url("${url}")`).load()
        .then((face) => { document.fonts.add(face); return entry.family; })
        .catch(() => null);
    faces.set(url, entry);
    return entry;
}

const fileList = (v) => (Array.isArray(v) ? v : typeof v === 'string' && v ? v.split(',') : [])
    .map((s) => String(s).trim()).filter(Boolean);

// Of a setting's files, the one shown: a regular upright face if there is one, otherwise the first.
function previewFile(files) {
    const plain = files.find((f) => !/(bold|black|heavy|light|thin|hairline|medium|italic|oblique)/i.test(f.split('/').pop()));
    return plain || files[0] || '';
}

class FontSizeField extends HTMLElement {
    #field = {};
    #value = '';
    #built = false;
    #frame = 0;
    #listen = () => {
        cancelAnimationFrame(this.#frame);
        this.#frame = requestAnimationFrame(() => this.#preview());
    };

    set field(f) { this.#field = f || {}; if (this.#built) this.#build(); }
    get field() { return this.#field; }

    set value(v) {
        this.#value = v ?? '';
        if (this.input && this.input.value !== String(this.#value)) this.input.value = String(this.#value);
        this.#listen();
    }
    get value() { return this.#value; }

    connectedCallback() {
        this.#build();
        document.addEventListener('change', this.#listen, true);
        document.addEventListener('input', this.#listen, true);
    }

    disconnectedCallback() {
        document.removeEventListener('change', this.#listen, true);
        document.removeEventListener('input', this.#listen, true);
        cancelAnimationFrame(this.#frame);
    }

    // The setting this sizes: font_size.<key> previews fonts.<key>.
    get key() { return String(this.#field.name || '').replace(/^.*\./, ''); }

    #build() {
        this.#built = true;
        const f = this.#field;
        const rules = f.validate || {};
        this.innerHTML = `
            <div class="flex flex-wrap items-start gap-3">
                <div class="flex w-36 shrink-0 items-stretch rounded-lg">
                    <input type="number" class="flex h-10 min-w-0 flex-1 rounded-l-lg border border-input bg-muted/50 px-3 py-2 text-sm transition-colors placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring">
                    <span class="flex items-center rounded-r-lg border border-l-0 border-input bg-muted px-3 text-sm text-muted-foreground"></span>
                </div>
                <div class="min-h-10 min-w-0 flex-1 basis-48 overflow-hidden rounded-lg border border-input bg-muted/50 px-3 py-1.5 text-foreground" style="overflow-wrap:anywhere;line-height:1.25" aria-label="Preview"></div>
            </div>`;
        this.input = this.querySelector('input');
        this.box = this.querySelector('[aria-label="Preview"]');
        this.box.textContent = TEXT;
        this.querySelector('span').textContent = f.append || 'pt';
        if (rules.min !== undefined) this.input.min = rules.min;
        if (rules.max !== undefined) this.input.max = rules.max;
        this.input.step = 'any';
        this.input.value = String(this.#value);
        this.input.addEventListener('input', () => {
            const raw = this.input.value.trim();
            this.#value = raw === '' || Number.isNaN(Number(raw)) ? '' : Number(raw);
            this.dispatchEvent(new CustomEvent('change', { detail: this.#value }));
            this.#preview();
        });
        this.#preview();
    }

    // The font the site uses for this setting: its own files, else its fallbacks'.
    #fontUrl() {
        const base = String(this.#field.media_url || '').replace(/\/+$/, '');
        for (const key of [this.key, ...(FALLBACK[this.key] || [])]) {
            const file = previewFile(fileList(this.getValue?.(`fonts.${key}`)));
            if (!file) continue;
            if (/^(https?:)?\/\//i.test(file)) return file;
            if (file.startsWith('media://') && base) {
                return `${base}/${file.slice(8).split('/').map(encodeURIComponent).join('/')}`;
            }
        }
        return '';
    }

    async #preview() {
        if (!this.box) return;
        const size = Number(this.#value);
        this.box.style.fontSize = `${size > 0 ? size : THEME_SIZE[this.key] || 12}pt`;
        const generic = this.key === 'code' ? 'monospace' : 'sans-serif';
        const url = this.#fontUrl();
        this.wanted = url;
        if (!url) {
            this.box.style.fontFamily = generic;
            return;
        }
        const family = await loadFace(url).ready;
        if (this.wanted !== url) return;
        this.box.style.fontFamily = family ? `"${family}", ${generic}` : generic;
    }
}

if (!customElements.get(TAG)) customElements.define(TAG, FontSizeField);
