// Uji mesin Ubin Halaman / Tile Pages ala Adobe Acrobat (lib/tile.js): node test/tile.test.js
const assert = require('assert');
require('../lib/core.js');
require('../lib/tools.js');
require('../lib/trimshift.js');
require('../lib/tile.js');

const KT = globalThis.KT;
const mm = KT.mm;
const close = (a, b, tol = 0.6) => Math.abs(a - b) <= tol;

(async () => {
  // Buat dokumen campuran: hal 1 = potret A5 (148x210), hal 2 = spread lanskap A4 (296x210), hal 3 = potret A5
  const mix = await KT.L.PDFDocument.create();
  const p1 = mix.addPage([mm(148), mm(210)]); p1.drawRectangle({ x: 10, y: 10, width: 40, height: 40 });
  const p2 = mix.addPage([mm(296), mm(210)]); p2.drawRectangle({ x: 10, y: 10, width: 200, height: 40 });
  const p3 = mix.addPage([mm(148), mm(210)]); p3.drawRectangle({ x: 10, y: 10, width: 40, height: 40 });
  const mixBytes = await KT.save(mix);

  // 1. Pecah hanya halaman lebar (width > height) 2 kolom x 1 baris, overlap 0 -> 3 hal jadi 4 hal (1 potret + 2 pecahan + 1 potret)
  const rWide = await KT.tileAdvanced(mixBytes, { cols: 2, rows: 1, overlap: 0, onlyWide: true, scope: 'all' });
  const dWide = await KT.L.PDFDocument.load(rWide);
  assert.strictEqual(dWide.getPageCount(), 4, `Harus 4 halaman, dapat ${dWide.getPageCount()}`);
  for (let i = 0; i < 4; i++) {
    const s = dWide.getPage(i).getSize();
    assert.ok(close(s.width, mm(148)) && close(s.height, mm(210)), `Hal ${i + 1} harus ~148x210 mm`);
  }
  console.log('ok   pecah hanya halaman lebar (2x1) memecah spread tanpa menyentuh halaman potret');

  // 2. Pecah 2x1 dengan overlap 6 mm + Jadikan tumpang tindih sebagai bleed
  // Spread 296x210 -> tiap pecahan lebar 148+3 = 151 mm, TrimBox lebar tepat 148 mm (bleed 3 mm di tepi potong dalam)
  const rBleed = await KT.tileAdvanced(mixBytes, {
    cols: 2, rows: 1, overlap: 6, overlapAsBleed: true, onlyWide: false, scope: 'current', currentPage: 1,
  });
  const dBleed = await KT.L.PDFDocument.load(rBleed);
  assert.strictEqual(dBleed.getPageCount(), 4);
  const leftTile = dBleed.getPage(1), rightTile = dBleed.getPage(2);
  assert.ok(close(leftTile.getMediaBox().width, mm(151)), `Ubin kiri harus ~151 mm, dapat ${leftTile.getMediaBox().width * 25.4 / 72}`);
  assert.ok(close(leftTile.getTrimBox().x, 0) && close(leftTile.getTrimBox().width, mm(148)), 'TrimBox ubin kiri harus x=0, w=148 mm');
  assert.ok(close(rightTile.getMediaBox().width, mm(151)), 'Ubin kanan harus ~151 mm');
  assert.ok(close(rightTile.getTrimBox().x, mm(3)) && close(rightTile.getTrimBox().width, mm(148)), 'TrimBox ubin kanan harus x=3mm, w=148 mm');
  console.log('ok   overlap 6 mm + jadikan tumpang tindih sebagai bleed -> TrimBox tepat 148 mm & BleedBox 151 mm');

  // 3. Pecah 2x2 pada rentang halaman (halaman 1 saja) -> 3 hal jadi 6 hal (4 pecahan + 2 sisa utuh)
  const rGrid = await KT.tileAdvanced(mixBytes, { cols: 2, rows: 2, overlap: 0, scope: 'range', from: 1, to: 1 });
  const dGrid = await KT.L.PDFDocument.load(rGrid);
  assert.strictEqual(dGrid.getPageCount(), 6);
  const s0 = dGrid.getPage(0).getSize();
  assert.ok(close(s0.width, mm(74)) && close(s0.height, mm(105)), 'Pecahan 2x2 dari 148x210 harus ~74x105 mm');
  console.log('ok   pecah 2x2 pada rentang halaman tertentu mempertahankan halaman lain utuh');

  console.log('SEMUA OK (tile)');
})();
