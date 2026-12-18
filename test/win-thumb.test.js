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

  // Buat 2 PDF contoh (potret A4 berwarna & lanskap A5) lalu uji render thumbnail lewat DLL
  const pdf1 = path.join(out, 'sample-a4.pdf');
  const png1 = path.join(out, 'sample-a4-thumb.png');
  fs.writeFileSync(pdf1, await KT.sample({ count: 2, size: 'A4', color: true }));

  const psTest = `
    Add-Type -Path ${JSON.stringify(dllPath)}
    $asm = [JagoPdfThumb.PdfThumbnailProvider].Assembly.GetName().Version.ToString()
    if ($asm -ne '1.0.0.0') { throw "Versi assembly tidak sesuai: $asm" }
    [JagoPdfThumb.PdfThumbnailProvider]::RenderFileToPng(${JSON.stringify(pdf1)}, ${JSON.stringify(png1)}, 256, ${JSON.stringify(path.join(root, 'build', 'icon.png'))})
    # Uji antarmuka COM IInitializeWithFile + IThumbnailProvider.GetThumbnail berulang (simulasi banyak PDF)
    Add-Type -TypeDefinition 'using System; using System.Runtime.InteropServices; public class GdiHelper { [DllImport("gdi32.dll")] public static extern bool DeleteObject(IntPtr h); }'
    for ($k = 0; $k -lt 6; $k++) {
      $prov = New-Object JagoPdfThumb.PdfThumbnailProvider
      $hr1 = ([JagoPdfThumb.IInitializeWithFile]$prov).Initialize(${JSON.stringify(pdf1)}, 0)
      if ($hr1 -ne 0) { throw "Initialize gagal: $hr1" }
      $hbmp = [IntPtr]::Zero
      $alpha = [JagoPdfThumb.WTS_ALPHATYPE]::WTSAT_UNKNOWN
      $hr2 = ([JagoPdfThumb.IThumbnailProvider]$prov).GetThumbnail(256, [ref]$hbmp, [ref]$alpha)
      if ($hr2 -ne 0 -or $hbmp -eq [IntPtr]::Zero) { throw "GetThumbnail gagal: hr=$hr2" }
      [GdiHelper]::DeleteObject($hbmp) | Out-Null
    }
  `;
  execFileSync('powershell', ['-NoProfile', '-Command', psTest], { stdio: 'inherit' });

  assert.ok(fs.existsSync(png1), 'Gambar thumbnail PNG tidak terbentuk');
  const buf = fs.readFileSync(png1);
  assert.ok(buf.length > 1000 && buf[0] === 0x89 && buf[1] === 0x50, 'Bukan PNG yang valid');
  const w = buf.readUInt32BE(16), h = buf.readUInt32BE(20);
  assert.ok(w > 64 && h > 64 && Math.max(w, h) <= 256, `Ukuran thumbnail tidak wajar: ${w}x${h}`);
  console.log(`ok   JagoPdfThumb.dll merender halaman 1 PDF -> ${w}x${h} px (${buf.length} byte)`);
  console.log('SEMUA OK (win-thumb)');
})();
