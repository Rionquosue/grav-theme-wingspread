// A minimal MaxMind DB (.mmdb) writer for the dummy DB-IP databases: IPv4 networks mapped to records
// with a country ISO code and, optionally, state/province names. Enough for Store Sync's country lookup
// and After Dark's country/region blocking. Format: https://maxmind.github.io/MaxMind-DB/

const ctrl = (type, size) => {
    const ext = type > 7;
    const head = [];
    let first = (ext ? 0 : type) << 5;
    if (size < 29) first |= size;
    else if (size < 285) { first |= 29; head.push(size - 29); }
    else if (size < 65821) { first |= 30; const s = size - 285; head.push(s >> 8, s & 255); }
    else { first |= 31; const s = size - 65821; head.push(s >> 16, (s >> 8) & 255, s & 255); }
    return Buffer.from(ext ? [first, type - 7, ...head] : [first, ...head]);
};
const uint = (type, n, bytes) => {
    const out = [];
    let v = BigInt(n);
    while (v > 0n) { out.unshift(Number(v & 255n)); v >>= 8n; }
    return Buffer.concat([ctrl(type, out.length), Buffer.from(out.slice(-bytes))]);
};

/** Encodes a JS value: strings, non-negative integers (uint32), arrays and plain objects. */
function encode(v) {
    if (typeof v === 'string') { const b = Buffer.from(v, 'utf8'); return Buffer.concat([ctrl(2, b.length), b]); }
    if (typeof v === 'number') return uint(6, v, 4);
    if (typeof v === 'bigint') return uint(9, v, 8);
    if (Array.isArray(v)) return Buffer.concat([ctrl(11, v.length), ...v.map(encode)]);
    const keys = Object.keys(v);
    return Buffer.concat([ctrl(7, keys.length), ...keys.flatMap((k) => [encode(k), encode(v[k])])]);
}
const u16 = (n) => uint(5, n, 2);

/**
 * @param {string} type database_type, e.g. DBIP-Country-Lite
 * @param {{cidr: string, record: object}[]} networks IPv4 networks
 * @returns {Buffer}
 */
function build(type, networks) {
    const nodes = [[null, null]]; // each side: node index, {data: i}, or null
    const data = [];
    const offsets = [];
    let size = 0;
    for (const { record } of networks) {
        const b = encode(record);
        offsets.push(size);
        data.push(b);
        size += b.length;
    }
    networks.forEach(({ cidr }, i) => {
        const [ip, bits] = cidr.split('/');
        const n = ip.split('.').reduce((a, o) => (a << 8n) | BigInt(o), 0n);
        let node = 0;
        for (let d = 0; d < Number(bits); d++) {
            const bit = Number((n >> BigInt(31 - d)) & 1n);
            if (d === Number(bits) - 1) { nodes[node][bit] = { data: i }; break; }
            if (typeof nodes[node][bit] !== 'number') { nodes.push([null, null]); nodes[node][bit] = nodes.length - 1; }
            node = nodes[node][bit];
        }
    });
    const count = nodes.length;
    const tree = Buffer.alloc(count * 6);
    const value = (side) => side === null ? count : typeof side === 'number' ? side : count + 16 + offsets[side.data];
    nodes.forEach(([l, r], i) => { tree.writeUIntBE(value(l), i * 6, 3); tree.writeUIntBE(value(r), i * 6 + 3, 3); });
    const meta = Buffer.concat([ctrl(7, 9),
        encode('node_count'), uint(6, count, 4), encode('record_size'), u16(24), encode('ip_version'), u16(4),
        encode('database_type'), encode(type), encode('languages'), encode(['en']),
        encode('binary_format_major_version'), u16(2), encode('binary_format_minor_version'), u16(0),
        encode('build_epoch'), uint(9, Math.floor(Date.now() / 1000), 8), encode('description'), encode({ en: 'Wingspread test data' })]);
    return Buffer.concat([tree, Buffer.alloc(16), ...data, Buffer.from('\xAB\xCD\xEFMaxMind.com', 'latin1'), meta]);
}

module.exports = { build };
