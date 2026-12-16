// Uji hitungan otomatis kolom/baris/orientasi dan gaya garis potong (node test/layout.test.js)
const assert = require('assert'), fs = require('fs'), path = require('path');
require('../lib/core.js'); require('../lib/layout.js'); require('../lib/color.js'); require('../lib/impose.js'); require('../lib/tools.js');
const KT = globalThis.KT, { PDFName, PDFDict } = KT.L, mm = KT.mm, out = path.join(__dirname, 'out'); fs.mkdirSync(out, { recursive: true });
let fails = 0; const ok = (n, f) => Promise.resolve().then(f).then(() => console.log('ok  ', n), (e) => { fails++; console.log('FAIL', n, '-', e.message.split('\n')[0]); });
const sv = (n, b) => fs.writeFileSync(path.join(out, n + '.pdf'), b);
const pagesOf = async (b) => (await KT.load(b)).getPages();
const copies = async (b, i = 0) => { const p = (await pagesOf(b))[i], xo = p.node.Resources().lookup(PDFName.of('XObject'), PDFDict); return xo ? xo.keys().length : 0; };
const dimsMm = async (b, i = 0) => { const p = (await pagesOf(b))[i], s = p.getSize(); return [Math.round(KT.toMm(s.width)), Math.round(KT.toMm(s.height))]; };
const grid = (sheet, item, o = {}) => KT.autoGrid({ sheet: KT.paperPt(sheet), item: [mm(item[0]), mm(item[1])], gap: mm(o.gap ?? 3), margin: mm(o.margin ?? 5), markMargin: o.mk ? mm(o.mk) : 0, orient: o.orient });
(async () => {
  const a4 = await KT.sample({ count: 4, size: 'A4' }), a5 = await KT.sample({ count: 8, size: 'A5' }), card = await KT.sample({ count: 2, size: 'Kartu nama' });
  await ok('autoGrid A5 di A3+ = 2 kolom x 2 baris (potret)', () => { const g = grid('A3+', [148, 210]); assert.deepEqual([g.cols, g.rows, g.count, g.orient], [2, 2, 4, 'portrait']); });
  await ok('autoGrid A4 di A3+ = 2 (lanskap lebih banyak)', () => { const g = grid('A3+', [210, 297]); assert.equal(g.count, 2); assert.equal(g.orient, 'landscape'); assert.equal(g.portrait.count, 1); });
  await ok('autoGrid kartu nama 90x55 di A3+ memilih orientasi terbanyak', () => { const g = grid('A3+', [90, 55]), mx = Math.max(g.portrait.count, g.landscape.count); assert.equal(g.count, mx); assert.equal(g.count, 25); assert.equal(g.orient, 'landscape'); assert.equal(g.portrait.count, 24); });
  await ok('autoGrid orientasi manual dihormati', () => { assert.equal(grid('A3+', [210, 297], { orient: 'portrait' }).orient, 'portrait'); assert.equal(grid('A3+', [210, 297], { orient: 'portrait' }).count, 1); assert.equal(grid('A3+', [210, 297], { orient: 'landscape' }).count, 2); });
  await ok('autoGrid tidak pernah melebihi lembar', () => { for (const sh of ['A4', 'A3', 'A3+', 'SRA3', 'F4']) for (const it of [[90, 55], [105, 148], [148, 210], [210, 297], [50, 50]]) for (const mk of [0, 8]) { const g = grid(sh, it, { mk }), [W, H] = [g.SW, g.SH]; if (g.count) assert.ok(g.usedW + 2 * (mm(5) + mm(mk)) <= W + 0.3 && g.usedH + 2 * (mm(5) + mm(mk)) <= H + 0.3, `${sh} ${it}`); } });
  await ok('autoGrid: item lebih besar dari lembar -> tidak muat', () => { const g = grid('A4', [400, 500]); assert.equal(g.count, 0); assert.ok(/Tidak muat/.test(KT.describeGrid(g))); });
  await ok('nup otomatis: 8 halaman A5 -> A3+ = 4 per lembar, 2 lembar', async () => { const b = await KT.nup(a5, { grid: 'auto', sheet: 'A3+', orient: 'auto', margin: 5, gap: 3 }); sv('l-nup-a5-a3plus', b); assert.equal((await pagesOf(b)).length, 2); assert.equal(await copies(b), 4); assert.deepEqual(await dimsMm(b), [329, 483]); });
  await ok('nup otomatis A4 -> A3+ memilih lanskap, 2 per lembar', async () => { const b = await KT.nup(a4, { grid: 'auto', sheet: 'A3+', margin: 5, gap: 3 }); assert.equal((await pagesOf(b)).length, 2); assert.equal(await copies(b), 2); assert.deepEqual(await dimsMm(b), [483, 329]); });
  await ok('step & repeat otomatis A5 -> A3+ = 4 (tidak dipaksa 6)', async () => { const b = await KT.stepRepeat(a5, { grid: 'auto', sheet: 'A3+', pages: '1', margin: 5, gap: 3 }); sv('l-step-a5-a3plus', b); assert.equal(await copies(b), 4); assert.deepEqual(await dimsMm(b), [329, 483]); });
  await ok('step & repeat otomatis A4 -> A3+ = 2 lanskap', async () => { const b = await KT.stepRepeat(a4, { grid: 'auto', sheet: 'A3+', pages: '1', margin: 5, gap: 3 }); assert.equal(await copies(b), 2); assert.deepEqual(await dimsMm(b), [483, 329]); });
  await ok('step & repeat otomatis kartu nama -> A3+ penuh', async () => { const b = await KT.stepRepeat(card, { grid: 'auto', sheet: 'A3+', pages: '1', margin: 5, gap: 3 }); sv('l-step-card', b); const g = grid('A3+', [90, 55]); assert.equal(await copies(b), g.count); });
  await ok('step & repeat manual yang tidak muat ditolak (bukan keluar lembar)', async () => { await assert.rejects(() => KT.stepRepeat(a5, { grid: 'manual', cols: 3, rows: 3, sheet: 'A3+', pages: '1' }), /Tidak muat/); });
  await ok('step & repeat manual yang muat berhasil dan orientasi dipilih otomatis', async () => { const b = await KT.stepRepeat(a4, { grid: 'manual', cols: 2, rows: 1, sheet: 'A3+', pages: '1', margin: 5, gap: 3 }); assert.deepEqual(await dimsMm(b), [483, 329]); });
  await ok('step & repeat mode pasangan (depan-belakang) tetap jalan', async () => { const b = await KT.stepRepeat(card, { grid: 'auto', sheet: 'A4', pair: true, margin: 5, gap: 3 }); assert.equal((await pagesOf(b)).length, 2); });
  for (const style of ['lurus', 'putus', 'siku', 'plus']) for (const w of [0.25, 0.5, 1]) for (const color of ['reg', 'black'])
    await ok(`garis potong ${style} ${w}pt ${color} (luar+dalam, step & nup)`, async () => {
      const mo = { marksOuter: true, marksInner: true, markStyle: style, markWeight: w, markColor: color };
      const b1 = await KT.stepRepeat(card, { grid: 'auto', sheet: 'A4', pages: '1', margin: 5, gap: 4, ...mo }), b2 = await KT.nup(a5, { grid: 'auto', sheet: 'A3+', margin: 5, gap: 4, ...mo });
      if (w === 1 && color === 'reg') { sv(`l-marks-${style}-step`, b1); sv(`l-marks-${style}-nup`, b2); }
      for (const b of [b1, b2]) { const r = await KT.peel(b, 'marks'); assert.ok(r.removed >= 1, 'tanda tidak ditemukan'); }
    });
  await ok('garis potong dalam tanpa jarak ditolak dengan pesan jelas', async () => { await assert.rejects(() => KT.stepRepeat(card, { grid: 'auto', sheet: 'A4', pages: '1', gap: 0, marksInner: true, marksOuter: false }), /minimal 1,5 mm/); await assert.rejects(() => KT.nup(a5, { grid: 'auto', sheet: 'A3+', gap: 0, marksInner: true }), /minimal 1,5 mm/); });
  await ok('opsi lama (marks:true) tetap berfungsi', async () => { const b = await KT.nup(a5, { cols: 2, rows: 2, sheet: 'A4', marks: true }); assert.equal((await pagesOf(b)).length, 2); });
  await ok('printLayout: A4 pada A3+ "pas ke kertas" memusat dan membesar', () => { const L = KT.printLayout({ page: [KT.mm(210) , KT.mm(297)], paper: 'A3+', orient: 'auto', scale: 'fit' }); assert.ok(Math.abs(L.sheetW - 329) < 0.5 && Math.abs(L.sheetH - 483) < 0.5); assert.ok(Math.abs(L.scale - 483 / 297) < 0.01 || Math.abs(L.scale - 329 / 210) < 0.01); assert.ok(Math.abs(L.x + L.w / 2 - L.sheetW / 2) < 0.01); });
  await ok('printLayout: ikut halaman = tanpa skala; lanskap otomatis', () => { const L = KT.printLayout({ page: [KT.mm(297), KT.mm(210)], paper: 'auto' }); assert.equal(Math.round(L.sheetW), 297); assert.equal(L.scale, 1); const M = KT.printLayout({ page: [KT.mm(297), KT.mm(210)], paper: 'A4', orient: 'auto', scale: 'fit' }); assert.ok(M.sheetW > M.sheetH); });
  await ok('printLayout: skala "perkecil jika perlu" tidak membesar; "asli" = 100%', () => { assert.equal(KT.printLayout({ page: [KT.mm(100), KT.mm(100)], paper: 'A4', scale: 'shrink' }).scale, 1); assert.equal(KT.printLayout({ page: [KT.mm(500), KT.mm(500)], paper: 'A4', scale: 'actual' }).scale, 1); assert.ok(KT.printLayout({ page: [KT.mm(500), KT.mm(500)], paper: 'A4', scale: 'shrink' }).scale < 1); });
  await ok('mode warna: asli tidak berubah, hitam-putih netral, CMYK menjaga putih & gelap', () => {
    const px = () => new Uint8ClampedArray([255, 255, 255, 255, 0, 0, 0, 255, 255, 0, 0, 255, 120, 130, 200, 255]);
    const a = px(); KT.colorMode(a, 'native'); assert.deepEqual([...a], [...px()]);
    const g = px(); KT.colorMode(g, 'gray'); for (let i = 0; i < 16; i += 4) assert.ok(g[i] === g[i + 1] && g[i + 1] === g[i + 2]);
    const c = px(); KT.colorMode(c, 'cmyk'); assert.deepEqual([...c.slice(0, 3)], [255, 255, 255]); assert.ok(c[4] < 60 && c[5] < 60); assert.ok(c[8] <= 255 && c[8] > 200 && c[9] < 40 && c[10] < 40);
    assert.throws(() => KT.colorMode(px(), 'xyz'), /tidak dikenal/); });
  console.log(fails ? `ADA ${fails} YANG GAGAL` : 'SEMUA OK (layout)'); process.exit(fails ? 1 : 0);
})();
