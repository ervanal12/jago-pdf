// Uji mesin Pangkas dan Geser 3 langkah + Asisten Creep (lib/trimshift.js): node test/trimshift.test.js
const assert = require('assert');
require('../lib/core.js');
require('../lib/tools.js');
require('../lib/trimshift.js');

const KT = globalThis.KT;

(async () => {
  // 1. Seleksi halaman: semua, saat ini, rentang + ganjil/genap
  assert.deepStrictEqual(KT.trimSelectPages(6, { scope: 'all', parity: 'all' }), [0, 1, 2, 3, 4, 5]);
  assert.deepStrictEqual(KT.trimSelectPages(6, { scope: 'current', currentPage: 2, parity: 'all' }), [2]);
  assert.deepStrictEqual(KT.trimSelectPages(6, { scope: 'range', from: 2, to: 5, parity: 'odd' }), [2, 4]); // hal 3, 5 (0-based: 2, 4)
  assert.deepStrictEqual(KT.trimSelectPages(6, { scope: 'range', from: 2, to: 5, parity: 'even' }), [1, 3]); // hal 2, 4 (0-based: 1, 3)
  console.log('ok   trimSelectPages mendukung halaman saat ini, semua, rentang, dan ganjil/genap');

  // 2. Perhitungan Creep (booklet 16 halaman, totalShift 3 mm, geser halaman tengah)
  const cr = KT.calcCreepShifts(16, { sigMode: 'whole', amountMode: 'total', totalMm: 3, what: 'inside' });
  assert.strictEqual(cr.length, 16);
  assert.strictEqual(cr[0], 0);   // hal 1 (sampul luar) = 0
  assert.strictEqual(cr[15], 0);  // hal 16 (sampul belakang) = 0
  assert.ok(Math.abs(cr[6] - (-3)) < 0.01, `hal 7 harus -3 mm, dapat ${cr[6]}`);
  assert.ok(Math.abs(cr[7] - 3) < 0.01, `hal 8 harus +3 mm, dapat ${cr[7]}`);
  // Mode ketebalan kertas (0.1 mm per lembar pada 16 hal = 4 lembar -> 3 * 0.1 = 0.3 mm)
  const crTh = KT.calcCreepShifts(16, { sigMode: 'whole', amountMode: 'thickness', thicknessMm: 0.1, what: 'inside' });
  assert.ok(Math.abs(Math.abs(crTh[6]) - 0.3) < 0.01, `ketebalan 0.1 mm -> max 0.3 mm, dapat ${crTh[6]}`);
  console.log('ok   calcCreepShifts menghitung geseran creep (total mm & ketebalan kertas) dengan tepat');

  // 3. Pangkas tepi (trim 4 sisi sekaligus) pada A5 (148x210 mm) -> potong bawah 53 mm -> tinggi ~157 mm
  const a5 = await KT.sample({ count: 4, size: 'A5', color: false });
  const trimmed = await KT.trimShiftAdvanced(a5, {
    scope: 'all', parity: 'all',
    trimMode: 'trim', top: 0, bottom: 53, left: 10, right: 10,
    shiftMode: 'none',
  });
  const dTrim = await KT.L.PDFDocument.load(trimmed);
  const szTrim = dTrim.getPage(0).getSize();
  assert.ok(Math.abs((szTrim.width * 25.4) / 72 - 128) < 1, `lebar harus ~128 mm, dapat ${(szTrim.width * 25.4) / 72}`);
  assert.ok(Math.abs((szTrim.height * 25.4) / 72 - 157) < 1, `tinggi harus ~157 mm, dapat ${(szTrim.height * 25.4) / 72}`);
  console.log('ok   trimShiftAdvanced mode pangkas (4 sisi sekaligus) akurat');

  // 4. Tambah ruang kosong (pad) 15 mm di kiri (jilid) -> lebar 148 + 15 = 163 mm
  const padded = await KT.trimShiftAdvanced(a5, {
    scope: 'all', parity: 'all',
    trimMode: 'pad', top: 0, bottom: 0, left: 15, right: 0,
    shiftMode: 'alternate', shiftX: 5, shiftY: 0,
  });
  const dPad = await KT.L.PDFDocument.load(padded);
  const szPad = dPad.getPage(0).getSize();
  assert.ok(Math.abs((szPad.width * 25.4) / 72 - 163) < 1, `lebar harus ~163 mm, dapat ${(szPad.width * 25.4) / 72}`);
  console.log('ok   trimShiftAdvanced mode tambah ruang + geser bolak-balik akurat');

  // 5. Samakan ukuran semua halaman (campuran A5 & A4 -> ikuti terbesar = A4 210x297 mm)
  const mixDoc = await KT.L.PDFDocument.create();
  const pA = mixDoc.addPage([KT.mm(148), KT.mm(210)]); pA.drawRectangle({ x: 10, y: 10, width: 50, height: 50 });
  const pB = mixDoc.addPage([KT.mm(210), KT.mm(297)]); pB.drawRectangle({ x: 10, y: 10, width: 50, height: 50 });
  const mixBytes = await KT.save(mixDoc);
  const uni = await KT.trimShiftAdvanced(mixBytes, {
    scope: 'all', parity: 'all',
    trimMode: 'uniform', uniformTarget: 'largest',
    shiftMode: 'creep', sigMode: 'whole', amountMode: 'total', totalMm: 2, what: 'inside',
  });
  const dUni = await KT.L.PDFDocument.load(uni);
  const s0 = dUni.getPage(0).getSize(), s1 = dUni.getPage(1).getSize();
  assert.ok(Math.abs(s0.width - s1.width) < 0.5 && Math.abs(s0.height - s1.height) < 0.5, 'semua halaman harus sama ukurannya');
  assert.ok(Math.abs((s0.width * 25.4) / 72 - 210) < 1, 'lebar harus ~210 mm');
  console.log('ok   trimShiftAdvanced mode samakan semua halaman + creep berjalan lancar');

  console.log('SEMUA OK (trimshift)');
})();
