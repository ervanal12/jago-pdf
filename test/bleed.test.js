// Uji mesin Tentukan / Hapus Informasi Bleed (lib/bleed.js): node test/bleed.test.js
const assert = require('assert');
require('../lib/core.js');
require('../lib/tools.js');
require('../lib/trimshift.js');
require('../lib/bleed.js');

const KT = globalThis.KT;
const mm = KT.mm;
const close = (a, b, tol = 0.6) => Math.abs(a - b) <= tol;

(async () => {
  const a5 = await KT.sample({ count: 4, size: 'A5', color: false }); // ~419.53 x 595.28 pt (148x210 mm)

  // 1. Opsi 1: Setiap tepi bleed sama (3 mm) di DALAM tepi terlihat (outside=false)
  const b1 = await KT.bleedAdvanced(a5, { mode: 'all', bleed: 3, outside: false, scope: 'all', parity: 'all' });
  const d1 = await KT.L.PDFDocument.load(b1);
  const p1 = d1.getPage(0);
  const mb1 = p1.getMediaBox(), bb1 = p1.getBleedBox(), tb1 = p1.getTrimBox();
  assert.ok(close(bb1.width, mb1.width) && close(bb1.height, mb1.height), 'BleedBox harus sama dengan area terlihat');
  assert.ok(close(tb1.x, mb1.x + mm(3)) && close(tb1.y, mb1.y + mm(3)), 'TrimBox harus masuk 3 mm');
  assert.ok(close(tb1.width, mb1.width - mm(6)) && close(tb1.height, mb1.height - mm(6)), 'Lebar/tinggi TrimBox harus berkurang 6 mm');
  console.log('ok   Opsi 1: bleed 3 mm di dalam semua tepi (BleedBox & TrimBox tepat)');

  // 2. Opsi 2: Tiga tepi kecuali tepi lipatan (otomatis: hal ganjil tanpa kiri, hal genap tanpa kanan)
  const b2 = await KT.bleedAdvanced(a5, { mode: 'three', bleed: 4, foldEdge: 'auto', outside: false, scope: 'all', parity: 'all' });
  const d2 = await KT.L.PDFDocument.load(b2);
  const tbOdd = d2.getPage(0).getTrimBox(), mbOdd = d2.getPage(0).getMediaBox();
  const tbEven = d2.getPage(1).getTrimBox(), mbEven = d2.getPage(1).getMediaBox();
  // Halaman 1 (ganjil): lipatan di kiri -> x tetap 0, lebar berkurang 4 mm (kanan saja)
  assert.ok(close(tbOdd.x, mbOdd.x) && close(tbOdd.width, mbOdd.width - mm(4)), 'Hal ganjil: kiri tanpa bleed, kanan 4 mm');
  // Halaman 2 (genap): lipatan di kanan -> x maju 4 mm (kiri), lebar berkurang 4 mm
  assert.ok(close(tbEven.x, mbEven.x + mm(4)) && close(tbEven.width, mbEven.width - mm(4)), 'Hal genap: kanan tanpa bleed, kiri 4 mm');
  console.log('ok   Opsi 2: tiga tepi kecuali tepi lipatan (ganjil/genap otomatis tepat)');

  // 3. Opsi 3: Empat tepi terpisah (Atas 5, Bawah 2, Kiri 3, Kanan 4 mm)
  const b3 = await KT.bleedAdvanced(a5, { mode: 'separate', top: 5, bottom: 2, left: 3, right: 4, outside: false, scope: 'all', parity: 'all' });
  const d3 = await KT.L.PDFDocument.load(b3);
  const tb3 = d3.getPage(0).getTrimBox(), mb3 = d3.getPage(0).getMediaBox();
  assert.ok(close(tb3.x, mb3.x + mm(3)) && close(tb3.y, mb3.y + mm(2)), 'x=+3mm, y=+2mm');
  assert.ok(close(tb3.width, mb3.width - mm(7)) && close(tb3.height, mb3.height - mm(7)), 'w=-7mm, h=-7mm');
  console.log('ok   Opsi 3: empat tepi terpisah (Atas/Bawah/Kiri/Kanan tepat)');

  // 4. Opsi 4: TrimBox dari CropBox, BleedBox dari MediaBox
  const srcCrop = await KT.L.PDFDocument.load(a5);
  const pc = srcCrop.getPage(0), mbc = pc.getMediaBox();
  pc.setCropBox(mbc.x + mm(5), mbc.y + mm(5), mbc.width - mm(10), mbc.height - mm(10));
  const b4 = await KT.bleedAdvanced(await KT.save(srcCrop), { mode: 'crop-media', scope: 'current', currentPage: 0, parity: 'all' });
  const d4 = await KT.L.PDFDocument.load(b4);
  const p4 = d4.getPage(0);
  assert.ok(close(p4.getTrimBox().width, mbc.width - mm(10)), 'TrimBox mengikuti CropBox');
  assert.ok(close(p4.getBleedBox().width, mbc.width), 'BleedBox mengikuti MediaBox');
  console.log('ok   Opsi 4: batas dalam dari CropBox & batas luar dari MediaBox');

  // 5. Opsi 5: Hapus informasi bleed pada halaman genap saja
  const b5 = await KT.bleedAdvanced(b1, { mode: 'remove', scope: 'all', parity: 'even' });
  const d5 = await KT.L.PDFDocument.load(b5);
  const PDFName = KT.L.PDFName;
  assert.ok(d5.getPage(0).node.has(PDFName.of('BleedBox')), 'Hal 1 (ganjil) tetap punya BleedBox');
  assert.ok(!d5.getPage(1).node.has(PDFName.of('BleedBox')) && !d5.getPage(1).node.has(PDFName.of('TrimBox')), 'Hal 2 (genap) BleedBox & TrimBox terhapus');
  console.log('ok   Opsi 5: hapus informasi bleed hanya pada rentang terpilih (genap saja)');

  // 6. Centang "Bleed berada di luar area terlihat" (outside=true) + cermin tepi memperluas halaman
  const bOut = await KT.bleedAdvanced(a5, { mode: 'all', bleed: 3, outside: true, fill: 'mirror', scope: 'all', parity: 'all' });
  const dOut = await KT.L.PDFDocument.load(bOut);
  const pOut = dOut.getPage(0);
  assert.ok(close(pOut.getMediaBox().width, mb1.width + mm(6)), 'MediaBox melebar 6 mm');
  assert.ok(close(pOut.getTrimBox().width, mb1.width), 'TrimBox tetap ukuran asli');
  assert.ok(close(pOut.getBleedBox().width, mb1.width + mm(6)), 'BleedBox mencakup seluruh area bleed');
  console.log('ok   outside=true (bleed di luar area terlihat + cermin tepi) tepat');

  // 7. Halaman diputar 90°: bleed "Atas" 5 mm (terlihat) dipetakan benar pada koordinat PDF
  const rot90 = await KT.pageTool(a5, { action: 'rotate', pages: '1', deg: 90 });
  const bRot = await KT.bleedAdvanced(rot90, { mode: 'separate', top: 5, bottom: 0, left: 0, right: 0, outside: false, scope: 'current', currentPage: 0, parity: 'all' });
  const dRot = await KT.L.PDFDocument.load(bRot);
  const pRot = dRot.getPage(0), mbR = pRot.getMediaBox(), tbR = pRot.getTrimBox();
  // Pada halaman rotasi 90° CW: sisi "Atas" terlihat adalah tepi kiri (x) pada ruang mentah
  assert.ok(close(tbR.x, mbR.x + mm(5)) && close(tbR.width, mbR.width - mm(5)) && close(tbR.height, mbR.height),
    `Rotasi 90°: tepi atas terlihat harus memotong x mentah (${tbR.x - mbR.x})`);
  console.log('ok   halaman diputar 90° memetakan bleed tepi terlihat dengan tepat');

  console.log('SEMUA OK (bleed)');
})();
