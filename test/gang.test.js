// Uji wizard Step & Repeat / N-up gaya Acrobat: tata letak otomatis, garis potong (1 garis jika jarak 0, 2 garis jika ada jarak), bingkai.
const assert = require('assert'), fs = require('fs'), path = require('path');
require('../lib/core.js'); require('../lib/layout.js'); require('../lib/color.js'); require('../lib/impose.js'); require('../lib/tools.js'); require('../lib/gang.js');
const KT = globalThis.KT, { PDFName, PDFDict } = KT.L, mm = KT.mm, out = path.join(__dirname, 'out'); fs.mkdirSync(out, { recursive: true });
let fails = 0; const ok = (n, f) => Promise.resolve().then(f).then(() => console.log('ok  ', n), (e) => { fails++; console.log('FAIL', n, '-', (e.message || e).toString().split('\n')[0]); });
const near = (a, b, t = 0.3) => assert.ok(Math.abs(a - b) <= t, `${a} != ${b}`);
const pagesOf = async (b) => (await KT.load(b)).getPages();
const copies = async (b, i = 0) => { const p = (await pagesOf(b))[i], xo = p.node.Resources().lookup(PDFName.of('XObject'), PDFDict); return xo ? xo.keys().length : 0; };
const dimsMm = async (b, i = 0) => { const s = (await pagesOf(b))[i].getSize(); return [Math.round(KT.toMm(s.width)), Math.round(KT.toMm(s.height))]; };
const A5 = [mm(148), mm(210)], A4 = [mm(210), mm(297)];
const lay = (o) => KT.gangLayout({ sheet: 'A3+', item: A5, orient: 'auto', maxCols: 0, maxRows: 0, align: 'center', scaleMode: 'none', trim: false, useMargins: false, edge: 0, gap: 0, marks: false, ...o });
(async () => {
  // ---------- tata letak ----------
  await ok('A5 pada A3+ tanpa margin = 2 kolom x 2 baris potret', () => { const l = lay({}); assert.deepEqual([l.ok, l.cols, l.rows, l.perSheet, l.orient], [true, 2, 2, 4, 'portrait']); near(KT.toMm(l.SW), 329); near(KT.toMm(l.SH), 483); assert.equal(l.rects.length, 4); });
  await ok('A4 pada A3+ paling pas = lanskap 2 x 1', () => { const l = lay({ item: A4 }); assert.deepEqual([l.cols, l.rows, l.orient], [2, 1, 'landscape']); near(KT.toMm(l.SW), 483); });
  await ok('A4 pada A3+ orientasi dipaksa potret/lanskap', () => { assert.equal(lay({ item: A4, orient: 'portrait' }).perSheet, 1); assert.equal(lay({ item: A4, orient: 'landscape' }).perSheet, 2); });
  await ok('batas kolom/baris maksimum (0 = bebas)', () => { const a = lay({ maxCols: 1 }), b = lay({ maxRows: 1 }); assert.deepEqual([a.cols, a.rows], [1, 2]); assert.deepEqual([b.cols, b.rows], [3, 1]); /* paling pas: lanskap memuat 3 kolom */ assert.deepEqual([lay({ maxRows: 1, orient: 'portrait' }).cols, lay({ maxRows: 1, orient: 'portrait' }).rows], [2, 1]); });
  await ok('margin tepi + jarak mengurangi ruang tetapi tetap muat', () => { const l = lay({ useMargins: true, edge: 10, gap: 5 }); assert.equal(l.perSheet, 4); near(KT.toMm(l.rects[0].x), 10 + (329 - 20 - 301) / 2, 0.5); });
  await ok('garis potong di luar memakan ruang tepi: A4 pada A3+ turun ke potret 1', () => { const m = { dist: 2.5, len: 15 }; const l = lay({ item: A4, useMargins: true, marks: true, mark: m }); assert.deepEqual([l.orient, l.perSheet], ['portrait', 1]); });
  await ok('garis potong di dalam (jarak negatif) tidak memakan ruang tepi', () => { const l = lay({ item: A4, useMargins: true, marks: true, mark: { dist: -0.1, len: 5 } }); assert.deepEqual([l.orient, l.perSheet], ['landscape', 2]); });
  await ok('perataan: kiri-atas, tengah, kanan-bawah', () => {
    const base = { maxCols: 1, maxRows: 1 }, a = lay({ ...base, align: 'topleft' }), c = lay({ ...base, align: 'center' }), z = lay({ ...base, align: 'bottomright' });
    near(a.rects[0].x, 0); near(a.rects[0].y, a.SH - A5[1]); near(c.rects[0].x, (c.SW - A5[0]) / 2); near(c.rects[0].y, (c.SH - A5[1]) / 2); near(z.rects[0].x, z.SW - A5[0]); near(z.rects[0].y, 0);
    const t = lay({ ...base, align: 'top' }), l = lay({ ...base, align: 'left' }); near(t.rects[0].x, (t.SW - A5[0]) / 2); near(t.rects[0].y, t.SH - A5[1]); near(l.rects[0].x, 0); near(l.rects[0].y, (l.SH - A5[1]) / 2);
  });
  await ok('hapus ruang kosong: lembar mengecil seukuran susunan + margin', () => {
    const a = lay({ trim: true }); near(KT.toMm(a.SW), 296); near(KT.toMm(a.SH), 420);
    const b = lay({ trim: true, useMargins: true, edge: 5, gap: 3 }); near(KT.toMm(b.SW), 309); near(KT.toMm(b.SH), 433);
  });
  await ok('lembar otomatis butuh kolom & baris; jika diisi, mengikuti susunan', () => {
    assert.equal(lay({ sheet: 'auto' }).ok, false); const l = lay({ sheet: 'auto', maxCols: 3, maxRows: 2 }); assert.deepEqual([l.ok, l.cols, l.rows], [true, 3, 2]); near(KT.toMm(l.SW), 444); near(KT.toMm(l.SH), 420);
  });
  await ok('skala "fit" (N-up): kolom x baris pasti, sel mengisi lembar', () => { const l = lay({ sheet: 'A4', item: A4, scaleMode: 'fit', maxCols: 2, maxRows: 2 }); assert.deepEqual([l.cols, l.rows], [2, 2]); near(KT.toMm(l.cell.w), 105); near(KT.toMm(l.cell.h), 148.5); });
  await ok('skala persen 50%: A4 pada A3+ = 9 per lembar (potret 3x3)', () => { const l = lay({ item: A4, scaleMode: 'pct', scalePct: 50 }); assert.deepEqual([l.perSheet, l.orient], [9, 'portrait']); });
  await ok('item lebih besar dari lembar -> tidak muat', () => { const l = lay({ sheet: 'A4', item: [mm(400), mm(500)] }); assert.equal(l.ok, false); assert.ok(/Tidak muat/.test(l.error)); });
  await ok('tanpa margin: pengaturan margin/garis diabaikan (abu-abu)', () => { const l = lay({ useMargins: false, edge: 20, gap: 20, marks: true, mark: { dist: 2.5, len: 5 } }); assert.equal(l.perSheet, 4); assert.equal(l.marks, false); });

  // ---------- garis potong ----------
  const two = (gapMm) => { const l = lay({ sheet: 'A4', item: [mm(90), mm(55)], maxCols: 2, maxRows: 1, useMargins: true, edge: 10, gap: gapMm }); return l.rects; };
  const MK = { style: 1, dist: 2.5, len: 5, width: 0 };
  await ok('jarak 0 -> 1 garis potong di tengah (x unik 3, total tanda 10)', () => { const g = KT.gangMarks(two(0), MK); assert.equal(g.segments.length, 10); assert.equal(g.segments.filter((s) => s.x1 === s.x2).length, 6); });
  await ok('jarak 3 mm -> 2 garis potong di tengah (x unik 4, total tanda 12)', () => { const g = KT.gangMarks(two(3), MK); assert.equal(g.segments.length, 12); assert.equal(g.segments.filter((s) => s.x1 === s.x2).length, 8); });
  await ok('tanda di luar (dist +): mulai di luar tepi atas/bawah susunan', () => {
    const r = two(0), by1 = Math.max(...r.map((q) => q.y + q.h)), by0 = Math.min(...r.map((q) => q.y)), g = KT.gangMarks(r, MK), v = g.segments.filter((s) => s.x1 === s.x2);
    assert.ok(v.some((s) => Math.abs(s.y1 - (by1 + mm(2.5))) < 0.01 && Math.abs(s.y2 - (by1 + mm(7.5))) < 0.01)); assert.ok(v.some((s) => Math.abs(s.y1 - (by0 - mm(2.5))) < 0.01 && Math.abs(s.y2 - (by0 - mm(7.5))) < 0.01));
  });
  await ok('tanda di dalam (dist -): tepat di dalam halaman', () => {
    const r = two(0), by1 = Math.max(...r.map((q) => q.y + q.h)), g = KT.gangMarks(r, { ...MK, dist: -2 }), v = g.segments.filter((s) => s.x1 === s.x2);
    assert.ok(v.some((s) => Math.abs(s.y1 - (by1 - mm(2))) < 0.01 && Math.abs(s.y2 - (by1 - mm(7))) < 0.01));
  });
  await ok('gaya 2 = hanya sudut luar (8 tanda untuk 2 halaman)', () => assert.equal(KT.gangMarks(two(3), { ...MK, style: 2 }).segments.length, 8));
  await ok('gaya 3 = garis tepi luar + celah dalam antar halaman', () => {
    assert.equal(KT.gangMarks(two(0), { ...MK, style: 3 }).segments.length, 10);
    assert.equal(KT.gangMarks(two(3), { ...MK, style: 3 }).segments.length, 14);
    const g2x2 = lay({ sheet: 'A4', item: [mm(90), mm(55)], maxCols: 2, maxRows: 2, useMargins: true, edge: 10, gap: 3 });
    assert.equal(KT.gangMarks(g2x2.rects, { ...MK, style: 3 }).segments.length, 24);
    const g2x2NoGap = lay({ sheet: 'A4', item: [mm(90), mm(55)], maxCols: 2, maxRows: 2, useMargins: true, edge: 10, gap: 0 });
    const m0 = KT.gangMarks(g2x2NoGap.rects, { ...MK, style: 3 });
    assert.equal(m0.segments.length, 14);
    const ix = g2x2NoGap.rects[0].x + g2x2NoGap.rects[0].w, iy = g2x2NoGap.rects[0].y, a = mm(5) / 2;
    assert.ok(m0.segments.some((s) => Math.abs(s.x1 - (ix - a)) < 0.01 && Math.abs(s.x2 - (ix + a)) < 0.01 && Math.abs(s.y1 - iy) < 0.01 && Math.abs(s.y2 - iy) < 0.01));
    assert.ok(m0.segments.some((s) => Math.abs(s.y1 - (iy - a)) < 0.01 && Math.abs(s.y2 - (iy + a)) < 0.01 && Math.abs(s.x1 - ix) < 0.01 && Math.abs(s.x2 - ix) < 0.01));
    const gWide = KT.gangMarks(two(20), { ...MK, style: 3 });
    assert.equal(gWide.segments.length, 16);
  });
  await ok('gaya 4 = putus-putus', () => { const g = KT.gangMarks(two(3), { ...MK, style: 4 }); assert.ok(g.segments.length === 12 && g.segments.every((s) => s.dash)); });
  await ok('gaya 5 = plus di tiap posisi potong (10 posisi x 2 garis)', () => assert.equal(KT.gangMarks(two(0), { ...MK, style: 5 }).segments.length, 20));
  await ok('bingkai: satu kotak per halaman', () => { const g = KT.gangMarks(two(3), { ...MK, frames: true }); assert.equal(g.frames.length, 2); });
  await ok('tebal garis: 0 = tipis standar 0,25 pt; 0,5 mm = 1,42 pt', () => { assert.equal(KT.gangMarks(two(0), MK).width, 0.25); near(KT.gangMarks(two(0), { ...MK, width: 0.5 }).width, 1.417, 0.01); });

  // ---------- hasil PDF ----------
  const a5 = await KT.sample({ count: 8, size: 'A5' }), a4 = await KT.sample({ count: 4, size: 'A4' }), card = await KT.sample({ count: 2, size: 'Kartu nama' });
  const base = { sheet: 'A3+', orient: 'auto', maxCols: 0, maxRows: 0, align: 'center', scale: 'none', trim: false, useMargins: true, edge: 0, gap: 0, marks: false };
  await ok('step & repeat A5 -> A3+: 1 lembar per halaman, 4 salinan, 329x483', async () => { const b = await KT.gang(a5, { ...base, mode: 'step', pages: '1' }); fs.writeFileSync(path.join(out, 'g-step.pdf'), b); assert.equal((await pagesOf(b)).length, 1); assert.equal(await copies(b), 4); assert.deepEqual(await dimsMm(b), [329, 483]); });
  await ok('step & repeat 2 halaman asli -> 2 lembar', async () => { const b = await KT.gang(a5, { ...base, mode: 'step', pages: '1-2' }); assert.equal((await pagesOf(b)).length, 2); });
  await ok('n-up A5 8 halaman -> A3+: 2 lembar x 4', async () => { const b = await KT.gang(a5, { ...base, mode: 'nup' }); fs.writeFileSync(path.join(out, 'g-nup.pdf'), b); assert.equal((await pagesOf(b)).length, 2); assert.equal(await copies(b), 4); });
  await ok('n-up skala ke sel: 4 halaman A4 -> 1 lembar A4 (2x2)', async () => { const b = await KT.gang(a4, { ...base, mode: 'nup', sheet: 'A4', scale: 'fit', maxCols: 2, maxRows: 2 }); assert.equal((await pagesOf(b)).length, 1); assert.equal(await copies(b), 4); });
  await ok('kartu nama di A3+ dengan garis potong + bingkai, bisa dilepas', async () => { const b = await KT.gang(card, { ...base, mode: 'step', pages: '1', gap: 3, edge: 5, marks: true, mark: { style: 1, dist: 2.5, len: 5, width: 0, color: 'reg' }, frames: true }); fs.writeFileSync(path.join(out, 'g-card.pdf'), b); const r = await KT.peel(b, 'marks'); assert.ok(r.removed >= 1); });
  await ok('hapus ruang kosong: ukuran lembar hasil = susunan + margin', async () => { const b = await KT.gang(a5, { ...base, mode: 'step', pages: '1', trim: true, edge: 5, gap: 3 }); assert.deepEqual(await dimsMm(b), [309, 433]); });
  await ok('mode pasangan depan-belakang: 2 lembar per pasangan halaman', async () => { const b = await KT.gang(card, { ...base, mode: 'step', pair: true, gap: 2 }); assert.equal((await pagesOf(b)).length, 2); });
  await ok('lembar otomatis tanpa kolom/baris ditolak; terlalu besar ditolak', async () => { await assert.rejects(() => KT.gang(a5, { ...base, mode: 'step', sheet: 'auto' }), /kolom/i); await assert.rejects(() => KT.gang(a5, { ...base, mode: 'step', sheet: 'A5', scale: 'pct', scalePct: 300 }), /Tidak muat/); });
  await ok('jarak 0 dengan garis potong tidak error (dulu ditolak)', async () => { const b = await KT.gang(card, { ...base, mode: 'step', pages: '1', gap: 0, edge: 5, marks: true, mark: { style: 1, dist: 2.5, len: 5, width: 0, color: 'black' } }); assert.equal((await pagesOf(b)).length, 1); });
  console.log(fails ? `ADA ${fails} YANG GAGAL` : 'SEMUA OK (gang)'); process.exit(fails ? 1 : 0);
})();

