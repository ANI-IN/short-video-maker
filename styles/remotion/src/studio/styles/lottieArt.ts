// Small Lottie (bodymovin) animations written as data here: no downloaded files, so no third-party asset licences.
type V = number[];
const still = (k: unknown) => ({ a: 0, k });
const keys = (frames: [number, V][]) => ({ a: 1, k: frames.map(([t, s], i) => (i === frames.length - 1 ? { t, s } : { t, s, i: { x: [0.4], y: [1] }, o: { x: [0.6], y: [0] } })) });
const hex = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).concat(1);
type Prop = object;
const tr = (p: Prop = still([0, 0]), s: Prop = still([100, 100]), r: Prop = still(0), o: Prop = still(100)) => ({ ty: 'tr', p, a: still([0, 0]), s, r, o });
const rect = (x: number, y: number, w: number, h: number, c: string, rad = 16, t = tr()) => ({ ty: 'gr', it: [{ ty: 'rc', p: still([x, y]), s: still([w, h]), r: still(rad) }, { ty: 'fl', c: still(hex(c)), o: still(100) }, t] });
const dot = (x: number, y: number, d: number, c: string, t = tr()) => ({ ty: 'gr', it: [{ ty: 'el', p: still([x, y]), s: still([d, d]) }, { ty: 'fl', c: still(hex(c)), o: still(100) }, t] });
const ring = (x: number, y: number, w: number, h: number, c: string, sw = 10, t = tr()) => ({ ty: 'gr', it: [{ ty: 'el', p: still([x, y]), s: still([w, h]) }, { ty: 'st', c: still(hex(c)), o: still(100), w: still(sw), lc: 2, lj: 2 }, t] });
// shapes are listed front-to-back, as Lottie paints them
const doc = (shapes: object[], op = 60) => ({ v: '5.7.4', fr: 30, ip: 0, op, w: 400, h: 400, assets: [], layers: [{ ddd: 0, ind: 1, ty: 4, nm: 'art', sr: 1, ks: { o: still(100), r: still(0), p: still([200, 200, 0]), a: still([0, 0, 0]), s: still([100, 100, 100]) }, shapes, ip: 0, op, st: 0, bm: 0 }] });
const blink = (at: number) => tr(still([0, 0]), still([100, 100]), still(0), keys([[0, [30]], [at, [30]], [at + 6, [100]], [at + 18, [30]], [60, [30]]]));

const INK = '#2b2d42', W = '#ffffff';
export const laptop = doc([rect(0, -30, 230, 140, '#8ecae6', 8), rect(0, -30, 260, 172, INK, 18), rect(0, 76, 330, 26, INK, 13), dot(0, -30, 46, W, tr(still([0, 0]), keys([[0, [100, 100]], [30, [118, 118]], [60, [100, 100]]])))]);
export const server = (c: string) => doc([0, 1, 2].flatMap((i) => [dot(-70, -84 + i * 84, 24, '#7dffb0', blink(i * 12)), rect(40, -84 + i * 84, 90, 14, W, 7), rect(0, -84 + i * 84, 230, 68, c, 16)]));
export const globe = doc([ring(0, 0, 250, 250, INK, 12), ring(0, 0, 250, 90, INK, 8), { ty: 'gr', it: [{ ty: 'el', p: still([0, 0]), s: keys([[0, [20, 250]], [30, [180, 250]], [60, [20, 250]]]) }, { ty: 'st', c: still(hex(INK)), o: still(100), w: still(8) }, tr()] }, dot(0, 0, 250, '#bde0fe')]);
export const book = doc([rect(-62, -40, 90, 12, INK, 6), rect(-62, 0, 90, 12, INK, 6), rect(-62, 40, 90, 12, INK, 6), rect(62, -40, 90, 12, INK, 6), rect(62, 0, 90, 12, INK, 6), rect(62, 40, 90, 12, INK, 6), rect(0, 0, 8, 190, INK, 4), rect(0, 0, 260, 200, W, 14), rect(0, 6, 292, 222, '#ff7b54', 20)]);
export const packet = (c: string) => doc([ring(0, 0, 130, 130, c, 8, tr(still([0, 0]), keys([[0, [70, 70]], [30, [140, 140]]]), still(0), keys([[0, [100]], [30, [0]]]))), dot(0, 0, 96, c)], 30);
