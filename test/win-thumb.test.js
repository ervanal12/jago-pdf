// Uji ekstensi thumbnail Windows Explorer (JagoPdfThumb.dll): node test/win-thumb.test.js
// Di non-Windows, tes dilewati agar npm test tetap jalan di Linux.
const assert = require('assert'), fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
if (process.platform !== 'win32') { console.log('skip win-thumb (khusus Windows)'); process.exit(0); }

require('../lib/core.js'); require('../lib/tools.js');
const KT = globalThis.KT, root = path.join(__dirname, '..');
const thumbDir = path.join(root, 'build', 'win-thumb');
const buildScript = path.join(thumbDir, 'build.ps1');
const out = path.join(__dirname, 'out', 'win-thumb');
const dllPath = path.join(out, 'JagoPdfThumb.test.dll');
fs.mkdirSync(out, { recursive: true });

(async () => {
  assert.ok(fs.existsSync(buildScript), 'build/win-thumb/build.ps1 belum ada');
  execFileSync('powershell', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', buildScript, '-OutPath', dllPath], { stdio: 'inherit' });
  assert.ok(fs.existsSync(dllPath), 'JagoPdfThumb.dll gagal dibuat');

  // Buat PDF contoh: A4 normal, PDF ber-BOM + header %PDF-2.0, dan spanduk lebar
  const pdf1 = path.join(out, 'sample-a4.pdf');
  const png1 = path.join(out, 'sample-a4-thumb.png');
  const normalBuf = Buffer.from(await KT.sample({ count: 2, size: 'A4', color: true }));
  fs.writeFileSync(pdf1, normalBuf);

  const v20Buf = Buffer.from(normalBuf);
  const hdrIdx = v20Buf.indexOf(Buffer.from('%PDF-'));
  assert.ok(hdrIdx >= 0);
  Buffer.from('%PDF-2.0').copy(v20Buf, hdrIdx);
  const pdfBomV20 = path.join(out, 'sample-bom-v20.pdf');
  const pngBomV20 = path.join(out, 'sample-bom-v20-thumb.png');
  fs.writeFileSync(pdfBomV20, Buffer.concat([Buffer.from([0xEF, 0xBB, 0xBF, 0x20, 0x0A]), v20Buf]));

  const psTest = `
    Add-Type -Path ${JSON.stringify(dllPath)}
    $asm = [JagoPdfThumb.PdfThumbnailProvider].Assembly.GetName().Version.ToString()
    if ($asm -ne '1.0.0.0') { throw "Versi assembly tidak sesuai: $asm" }
    # Uji normalisasi BOM + %PDF-2.0
    $raw = [System.IO.File]::ReadAllBytes(${JSON.stringify(pdfBomV20)})
    $norm = [JagoPdfThumb.PdfThumbnailProvider]::NormalizePdfBytes($raw, $true)
    $head = [System.Text.Encoding]::ASCII.GetString($norm, 0, 8)
    if ($head -ne '%PDF-1.7') { throw "Normalisasi header gagal: $head" }
    [JagoPdfThumb.PdfThumbnailProvider]::RenderFileToPng(${JSON.stringify(pdf1)}, ${JSON.stringify(png1)}, 256, ${JSON.stringify(path.join(root, 'build', 'icon.png'))})
    [JagoPdfThumb.PdfThumbnailProvider]::RenderFileToPng(${JSON.stringify(pdfBomV20)}, ${JSON.stringify(pngBomV20)}, 256, ${JSON.stringify(path.join(root, 'build', 'icon.png'))})
    # Uji antarmuka COM IInitializeWithFile + IThumbnailProvider.GetThumbnail berulang (simulasi banyak PDF)
    Add-Type -TypeDefinition 'using System; using System.Runtime.InteropServices; public class GdiHelper { [DllImport("gdi32.dll")] public static extern bool DeleteObject(IntPtr h); }'
    foreach ($f in @(${JSON.stringify(pdf1)}, ${JSON.stringify(pdfBomV20)})) {
      for ($k = 0; $k -lt 4; $k++) {
        $prov = New-Object JagoPdfThumb.PdfThumbnailProvider
        $hr1 = ([JagoPdfThumb.IInitializeWithFile]$prov).Initialize($f, 0)
        if ($hr1 -ne 0) { throw "Initialize gagal: $hr1" }
        $hbmp = [IntPtr]::Zero
        $alpha = [JagoPdfThumb.WTS_ALPHATYPE]::WTSAT_UNKNOWN
        $hr2 = ([JagoPdfThumb.IThumbnailProvider]$prov).GetThumbnail(256, [ref]$hbmp, [ref]$alpha)
        if ($hr2 -ne 0 -or $hbmp -eq [IntPtr]::Zero) { throw "GetThumbnail gagal: hr=$hr2" }
        [GdiHelper]::DeleteObject($hbmp) | Out-Null
      }
    }
  `;
  execFileSync('powershell', ['-NoProfile', '-Command', psTest], { stdio: 'inherit' });

  for (const [label, pngPath] of [['A4 normal', png1], ['BOM + PDF 2.0', pngBomV20]]) {
    assert.ok(fs.existsSync(pngPath), `Gambar thumbnail PNG tidak terbentuk (${label})`);
    const buf = fs.readFileSync(pngPath);
    assert.ok(buf.length > 1000 && buf[0] === 0x89 && buf[1] === 0x50, `Bukan PNG yang valid (${label})`);
    const w = buf.readUInt32BE(16), h = buf.readUInt32BE(20);
    assert.ok(w > 64 && h > 64 && Math.max(w, h) <= 256, `Ukuran thumbnail tidak wajar (${label}): ${w}x${h}`);
    console.log(`ok   JagoPdfThumb.dll (${label}) -> ${w}x${h} px (${buf.length} byte)`);
  }
  console.log('SEMUA OK (win-thumb)');
})();
