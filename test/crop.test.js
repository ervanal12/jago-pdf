// Uji Crop Pages (gaya Acrobat) + pangkas bebas + pangkas perspektif: node test/crop.test.js
const assert = require('assert'), fs = require('fs'), path = require('path'), zlib = require('zlib');
require('../lib/core.js'); require('../lib/layout.js'); require('../lib/color.js'); require('../lib/impose.js'); require('../lib/gang.js'); require('../lib/tools.js'); require('../lib/crop.js');
const KT = globalThis.KT, { degrees, PDFName, PDFDict } = KT.L, mm = KT.mm, out = path.join(__dirname, 'out'); fs.mkdirSync(out, { recursive: true });
let fails = 0; const ok = (n, f) => Promise.resolve().then(f).then(() => console.log('ok  ', n), (e) => { fails++; console.log('FAIL', n, '-', (e.message || e).toString().split('\n')[0]); });
const near = (a, b, t = 0.05) => assert.ok(Math.abs(a - b) <= t, `${a} != ${b}`);
const box = (b) => [b.x, b.y, b.width, b.height];
const nearBox = (b, e, t = 0.05) => box(b).forEach((v, i) => near(v, e[i], t));
// PNG kecil RGB (tanpa dependency): untuk menguji penggantian halaman dengan gambar
const crcT = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc = (b) => { let c = 0xffffffff; for (const x of b) c = crcT[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
const chunk = (t, d) => { const l = Buffer.alloc(4); l.writeUInt32BE(d.length); const td = Buffer.concat([Buffer.from(t), d]), c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([l, td, c]); };
const png = (w, hgt) => { const ih = Buffer.alloc(13); ih.writeUInt32BE(w, 0); ih.writeUInt32BE(hgt, 4); ih[8] = 8; ih[9] = 2; const raw = Buffer.alloc((w * 3 + 1) * hgt, 200); for (let y = 0; y < hgt; y++) raw[y * (w * 3 + 1)] = 0;
  return new Uint8Array(Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ih), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))])); };
// gambar uji: merah = x, hijau = y (gradien), untuk memeriksa hasil pelurusan perspektif
const grad = (w, hgt) => { const d = new Uint8ClampedArray(w * hgt * 4); for (let y = 0; y < hgt; y++) for (let x = 0; x < w; x++) { const i = (y * w + x) * 4; d[i] = x; d[i + 1] = y; d[i + 2] = 0; d[i + 3] = 255; } return { width: w, height: hgt, data: d }; };

(async () => {
  const a4 = await KT.sample({ count: 4, size: 'A4' }), W = mm(210), H = mm(297);
  // ---------- margin (gaya Acrobat) ----------
  await ok('margin atas/bawah/kiri/kanan -> CropBox (dari MediaBox)', async () => {
    const b = await KT.cropPages(a4, { margins: { top: 10, bottom: 20, left: 30, right: 40 } }); fs.writeFileSync(path.join(out, 'crop-margin.pdf'), b);
    const p = (await KT.load(b)).getPage(0); nearBox(p.getCropBox(), [mm(30), mm(20), W - mm(70), H - mm(30)]); nearBox(p.getMediaBox(), [0, 0, W, H]);
  });
  await ok('margin 0 mengembalikan halaman utuh (Jadikan nol)', async () => {
    const c = await KT.cropPages(a4, { margins: { top: 10, bottom: 10, left: 10, right: 10 } }), z = await KT.cropPages(c, { margins: {} });
    nearBox((await KT.load(z)).getPage(0).getCropBox(), [0, 0, W, H]);
  });
  await ok('rentang + hanya ganjil / hanya genap', async () => {
    const odd = await KT.load(await KT.cropPages(a4, { margins: { top: 10 }, apply: 'odd' })), even = await KT.load(await KT.cropPages(a4, { pages: '1-3', margins: { top: 10 }, apply: 'even' }));
    assert.deepEqual(odd.getPages().map((p) => Math.round(KT.toMm(p.getCropBox().height))), [287, 297, 287, 297]);
    assert.deepEqual(even.getPages().map((p) => Math.round(KT.toMm(p.getCropBox().height))), [297, 287, 297, 297]);
  });
  await ok('rentang tanpa halaman cocok -> pesan jelas', () => assert.rejects(() => KT.cropPages(a4, { pages: '1', apply: 'even', margins: { top: 5 } }), /Tidak ada halaman/));
  await ok('margin terlalu besar ditolak', () => assert.rejects(() => KT.cropPages(a4, { margins: { left: 150, right: 100 } }), /terlalu besar/));
  await ok('pilihan kotak TrimBox: CropBox tidak berubah', async () => {
    const p = (await KT.load(await KT.cropPages(a4, { box: 'trim', margins: { top: 3, bottom: 3, left: 3, right: 3 } }))).getPage(0);
    nearBox(p.getTrimBox(), [mm(3), mm(3), W - mm(6), H - mm(6)]); nearBox(p.getCropBox(), [0, 0, W, H]);
  });
  for (const [rot, exp] of [[90, [mm(10), 0, W - mm(10), H]], [180, [0, mm(10), W, H - mm(10)]], [270, [0, 0, W - mm(10), H]]]) {
    await ok(`halaman diputar ${rot}°: margin atas (yang terlihat) dipetakan benar`, async () => {
      const d = await KT.load(a4); d.getPage(0).setRotation(degrees(rot)); const b = await KT.save(d);
      nearBox((await KT.load(await KT.cropPages(b, { pages: '1', margins: { top: 10 } }))).getPage(0).getCropBox(), exp);
    });
  }
  await ok('pageBoxes membaca margin pangkas yang sudah ada (untuk isi awal dialog)', async () => {
    const d = await KT.load(await KT.cropPages(a4, { margins: { top: 10, bottom: 20, left: 30, right: 40 } })); d.getPage(1).setRotation(degrees(90));
    const bx = await KT.pageBoxes(await KT.save(d));
    near(bx[0].vw, W); near(bx[0].vh, H); nearBox({ x: bx[0].crop.x, y: bx[0].crop.y, width: bx[0].crop.w, height: bx[0].crop.h }, [mm(30), mm(10), W - mm(70), H - mm(30)]);
    near(bx[1].vw, H); near(bx[1].vh, W); assert.equal(bx[1].rot, 90);
  });
  await ok('marginsOf: kotak terlihat -> margin mm', () => { const m = KT.cropMarginsOf({ vw: W, vh: H }, { x: mm(5), y: mm(6), w: W - mm(12), h: H - mm(14) }); near(m.left, 5, 0.01); near(m.top, 6, 0.01); near(m.right, 7, 0.01); near(m.bottom, 8, 0.01); });
  await ok('perPage: tiap halaman bisa punya margin sendiri (Buang margin putih)', async () => {
    const d = await KT.load(await KT.cropPages(a4, { pages: '1-2', margins: { top: 1 }, perPage: { 1: { top: 20 } } }));
    assert.deepEqual(d.getPages().slice(0, 2).map((p) => Math.round(KT.toMm(p.getCropBox().height))), [296, 277]);
  });
  // ---------- ubah ukuran halaman (Change Page Size) ----------
  await ok('ukuran tetap A5 di tengah: MediaBox = CropBox = A5 di tengah halaman', async () => {
    const p = (await KT.load(await KT.cropPages(a4, { pageSize: { w: 148, h: 210, center: true } }))).getPage(0), e = [(W - mm(148)) / 2, (H - mm(210)) / 2, mm(148), mm(210)];
    nearBox(p.getMediaBox(), e); nearBox(p.getCropBox(), e);
  });
  await ok('ukuran kustom tanpa tengah + geser X/Y', async () => {
    const p = (await KT.load(await KT.cropPages(a4, { margins: { left: 10, top: 10 }, pageSize: { w: 100, h: 50, center: false, xoff: 5, yoff: 5 } }))).getPage(0);
    nearBox(p.getMediaBox(), [mm(15), H - mm(10) - mm(50) + mm(5), mm(100), mm(50)]);
  });
  // ---------- perspektif ----------
  await ok('homography memetakan 4 titik dengan tepat', () => {
    const src = [[10, 10], [90, 20], [80, 90], [20, 80]], dst = [[0, 0], [50, 0], [50, 60], [0, 60]], M = KT.homography(src, dst);
    src.forEach((s, i) => { const [u, v] = KT.applyH(M, s[0], s[1]); near(u, dst[i][0], 1e-6); near(v, dst[i][1], 1e-6); });
  });
  await ok('titik segaris ditolak', () => assert.throws(() => KT.homography([[0, 0], [1, 1], [2, 2], [3, 3]], [[0, 0], [1, 0], [1, 1], [0, 1]]), /tidak valid/));
  await ok('warpPerspective: trapesium -> persegi panjang, sudut-sudutnya benar', () => {
    const q = [[10, 10], [90, 20], [80, 90], [20, 80]], r = KT.warpPerspective(grad(100, 100), q, 50, 60), px = (x, y) => { const i = (y * r.width + x) * 4; return [r.data[i], r.data[i + 1]]; };
    assert.deepEqual([r.width, r.height], [50, 60]);
    const tl = px(0, 0), tr = px(49, 0), br = px(49, 59), bl = px(0, 59);
    near(tl[0], 10, 2); near(tl[1], 10, 2); near(tr[0], 90, 2); near(tr[1], 20, 2); near(br[0], 80, 2); near(br[1], 90, 2); near(bl[0], 20, 2); near(bl[1], 80, 2);
  });
  await ok('quadSize: lebar = sisi atas/bawah terpanjang, tinggi = sisi kiri/kanan terpanjang', () => { const [w, hh] = KT.quadSize([[0, 0], [100, 0], [90, 50], [10, 50]]); near(w, 100); near(hh, Math.hypot(10, 50)); });
  await ok('perspectiveOut: otomatis mengikuti bentuk; kertas mengikuti orientasi', () => {
    const q = [[0, 0], [200, 0], [200, 100], [0, 100]], a = KT.perspectiveOut(q, 2, 'auto'), b = KT.perspectiveOut(q, 2, 'A4'), c = KT.perspectiveOut([[0, 0], [100, 0], [100, 200], [0, 200]], 2, 'A4');
    near(a[0], 100); near(a[1], 50); near(b[0], H); near(b[1], W); near(c[0], W); near(c[1], H);
  });
  await ok('whiteBounds: menemukan batas isi yang tidak putih', () => {
    const w = 40, hh = 30, d = new Uint8ClampedArray(w * hh * 4).fill(255); for (let y = 8; y <= 20; y++) for (let x = 5; x <= 30; x++) { const i = (y * w + x) * 4; d[i] = d[i + 1] = d[i + 2] = 0; }
    assert.deepEqual(KT.whiteBounds({ width: w, height: hh, data: d }), { x0: 5, y0: 8, x1: 30, y1: 20 }); assert.equal(KT.whiteBounds({ width: 2, height: 2, data: new Uint8ClampedArray(16).fill(255) }), null);
  });
  await ok('replacePageImages: halaman diganti gambar, ukuran sesuai, halaman lain tetap', async () => {
    const b = await KT.replacePageImages(a4, [{ index: 1, img: png(20, 10), w: 300, h: 150 }]); fs.writeFileSync(path.join(out, 'crop-persp.pdf'), b);
    const d = await KT.load(b), p = d.getPage(1); assert.equal(d.getPageCount(), 4); nearBox(p.getMediaBox(), [0, 0, 300, 150]); nearBox(d.getPage(0).getMediaBox(), [0, 0, W, H]);
    const xo = p.node.Resources().lookup(PDFName.of('XObject'), PDFDict); assert.ok(xo && xo.keys().length === 1);
  });
  console.log(fails ? `ADA ${fails} YANG GAGAL` : 'SEMUA OK (crop)'); process.exit(fails ? 1 : 0);
})();
