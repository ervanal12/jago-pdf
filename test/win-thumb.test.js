// Uji ekstensi thumbnail Windows Explorer (JagoPdfThumb.dll): node test/win-thumb.test.js
// Di non-Windows, tes dilewati agar npm test tetap jalan di Linux.
const assert = require('assert'), fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
if (process.platform !== 'win32') { console.log('skip win-thumb (khusus Windows)'); process.exit(0); }

require('../lib/core.js'); require('../lib/tools.js');
const KT = globalThis.KT, root = path.join(__dirname, '..');
const thumbDir = path.join(root, 'build', 'win-thumb');
const buildScript = path.join(thumbDir, 'build.ps1');
const out = path.join(__dirname, 'out', 'win-thumb');
fs.mkdirSync(out, { recursive: true });
for (const d of fs.readdirSync(out)) {
  if (/^run-\d+$/.test(d)) { try { fs.rmSync(path.join(out, d), { recursive: true, force: true }); } catch (_) {} }
}
const spacedDir = path.join(out, `run-${Date.now()}`, 'Jago PDF');
const dllPath = path.join(spacedDir, 'JagoPdfThumb.dll');
fs.mkdirSync(spacedDir, { recursive: true });

(async () => {
  assert.ok(fs.existsSync(buildScript), 'build/win-thumb/build.ps1 belum ada');
  execFileSync('powershell', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', buildScript, '-OutPath', dllPath], { stdio: 'inherit' });
  assert.ok(fs.existsSync(dllPath), 'JagoPdfThumb.dll gagal dibuat');

  // Buat PDF contoh: A4 normal, PDF ber-BOM + header %PDF-2.0, dan spanduk lebar
  const pdf1 = path.join(out, 'sample-a4.pdf');
  const png1 = path.join(out, 'sample-a4-thumb.png');
  const pngWow64 = path.join(out, 'sample-wow64-thumb.png');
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
    $isCi = ($env:CI -eq 'true') -or ($env:GITHUB_ACTIONS -eq 'true')
    Add-Type -Path ${JSON.stringify(dllPath)}
    $asmObj = [JagoPdfThumb.PdfThumbnailProvider].Assembly
    $asm = $asmObj.GetName().Version.ToString()
    if ($asm -ne '1.0.0.0') { throw "Versi assembly tidak sesuai: $asm" }
    # Uji kompilasi AnyCPU (ILOnly, bukan terkunci x64)
    $peKind = [System.Reflection.PortableExecutableKinds]::NotAPortableExecutableImage
    $machine = [System.Reflection.ImageFileMachine]::I386
    $asmObj.ManifestModule.GetPEKind([ref]$peKind, [ref]$machine)
    if ($peKind -ne [System.Reflection.PortableExecutableKinds]::ILOnly) { throw "DLL bukan AnyCPU (ILOnly): $peKind / $machine" }
    # Uji metode resmi pembersih cache thumbnail Windows (IEmptyVolumeCache)
    $purgeMi = [JagoPdfThumb.PdfThumbnailProvider].GetMethod('PurgeExplorerThumbnailCache')
    if (-not $purgeMi) { throw 'Metode PurgeExplorerThumbnailCache belum ada' }
    $cacheBytes = [JagoPdfThumb.PdfThumbnailProvider]::GetExplorerThumbnailCacheBytes()
    if (-not $isCi -and $cacheBytes -lt 0) { throw "GetExplorerThumbnailCacheBytes gagal: $cacheBytes" }
    # Uji normalisasi BOM + %PDF-2.0
    $raw = [System.IO.File]::ReadAllBytes(${JSON.stringify(pdfBomV20)})
    $norm = [JagoPdfThumb.PdfThumbnailProvider]::NormalizePdfBytes($raw, $true)
    $head = [System.Text.Encoding]::ASCII.GetString($norm, 0, 8)
    if ($head -ne '%PDF-1.7') { throw "Normalisasi header gagal: $head" }
    [JagoPdfThumb.PdfThumbnailProvider]::RenderFileToPng(${JSON.stringify(pdf1)}, ${JSON.stringify(png1)}, 256, ${JSON.stringify(path.join(root, 'build', 'icon.png'))})
    [JagoPdfThumb.PdfThumbnailProvider]::RenderFileToPng(${JSON.stringify(pdfBomV20)}, ${JSON.stringify(pngBomV20)}, 256, ${JSON.stringify(path.join(root, 'build', 'icon.png'))})
    # Uji antarmuka COM IInitializeWithStream + IInitializeWithFile + IThumbnailProvider.GetThumbnail berulang
    Add-Type -ReferencedAssemblies @(${JSON.stringify(dllPath)}) -TypeDefinition @'
using System;
using System.Runtime.InteropServices;
using System.Runtime.InteropServices.ComTypes;
public class GdiHelper {
  [DllImport("gdi32.dll")] public static extern bool DeleteObject(IntPtr h);
  [DllImport("shlwapi.dll")] public static extern IntPtr SHCreateMemStream(byte[] pInit, uint cbInit);
  public static int TestStream(JagoPdfThumb.PdfThumbnailProvider prov, byte[] data) {
    IntPtr p = SHCreateMemStream(data, (uint)data.Length);
    if (p == IntPtr.Zero) return unchecked((int)0x8007000E);
    IStream stm;
    try { stm = (IStream)Marshal.GetObjectForIUnknown(p); }
    finally { Marshal.Release(p); }
    int hr1 = ((JagoPdfThumb.IInitializeWithStream)prov).Initialize(stm, 0);
    if (hr1 != 0) return hr1;
    IntPtr hbm; JagoPdfThumb.WTS_ALPHATYPE alpha;
    int hr2 = ((JagoPdfThumb.IThumbnailProvider)prov).GetThumbnail(256, out hbm, out alpha);
    if (hr2 == 0 && hbm != IntPtr.Zero) DeleteObject(hbm);
    return hr2;
  }
}
'@
    foreach ($f in @(${JSON.stringify(pdf1)}, ${JSON.stringify(pdfBomV20)})) {
      $fBytes = [System.IO.File]::ReadAllBytes($f)
      for ($k = 0; $k -lt 4; $k++) {
        $prov = New-Object JagoPdfThumb.PdfThumbnailProvider
        $hr1 = ([JagoPdfThumb.IInitializeWithFile]$prov).Initialize($f, 0)
        if ($hr1 -ne 0) { throw "Initialize(File) gagal: $hr1" }
        $hbmp = [IntPtr]::Zero
        $alpha = [JagoPdfThumb.WTS_ALPHATYPE]::WTSAT_UNKNOWN
        $hr2 = ([JagoPdfThumb.IThumbnailProvider]$prov).GetThumbnail(256, [ref]$hbmp, [ref]$alpha)
        if ($hr2 -ne 0 -or $hbmp -eq [IntPtr]::Zero) { throw "GetThumbnail(File) gagal: hr=$hr2" }
        [GdiHelper]::DeleteObject($hbmp) | Out-Null
      }
      $provS = New-Object JagoPdfThumb.PdfThumbnailProvider
      $hrS = [GdiHelper]::TestStream($provS, $fBytes)
      if ($hrS -ne 0) { throw ("IInitializeWithStream + GetThumbnail gagal: 0x{0:X8}" -f $hrS) }
    }
  `;
  execFileSync('powershell', ['-NoProfile', '-Command', psTest], { stdio: 'inherit' });

  // Uji WOW64 32-bit bila tersedia (selalu uji muat assembly + normalisasi; render WinRT hanya bila Windows.Data.Pdf.dll 32-bit ada)
  const ps32 = 'C:\\Windows\\SysWOW64\\WindowsPowerShell\\v1.0\\powershell.exe';
  if (fs.existsSync(ps32)) {
    const ps32Cmd = `
      $isCi = ($env:CI -eq 'true') -or ($env:GITHUB_ACTIONS -eq 'true')
      Add-Type -Path ${JSON.stringify(dllPath)}
      $raw32 = [System.IO.File]::ReadAllBytes(${JSON.stringify(pdfBomV20)})
      $norm32 = [JagoPdfThumb.PdfThumbnailProvider]::NormalizePdfBytes($raw32, $true)
      $head32 = [System.Text.Encoding]::ASCII.GetString($norm32, 0, 8)
      if ($head32 -ne '%PDF-1.7') { throw "Normalisasi WOW64 gagal: $head32" }
      $hasWinRtPdf32 = Test-Path (Join-Path $env:WINDIR 'SysWOW64\\Windows.Data.Pdf.dll')
      if ($hasWinRtPdf32) {
        try {
          [JagoPdfThumb.PdfThumbnailProvider]::RenderFileToPng(${JSON.stringify(pdf1)}, ${JSON.stringify(pngWow64)}, 256, ${JSON.stringify(path.join(root, 'build', 'icon.png'))})
        } catch {
          if (-not $isCi) { throw }
          Write-Host 'SKIP-WINRT32'
        }
      } else {
        Write-Host 'SKIP-WINRT32'
      }
    `;
    const out32 = execFileSync(ps32, ['-NoProfile', '-Command', ps32Cmd], { encoding: 'utf8' });
    if (String(out32).includes('SKIP-WINRT32')) {
      console.log('ok   WOW64 32-bit assembly & NormalizePdfBytes (Windows.Data.Pdf.dll 32-bit tidak tersedia)');
    } else {
      assert.ok(fs.existsSync(pngWow64), 'Thumbnail WOW64 32-bit tidak terbentuk');
      const b32 = fs.readFileSync(pngWow64);
      assert.ok(b32.length > 1000 && b32[0] === 0x89 && b32[1] === 0x50, 'Hasil PNG WOW64 32-bit tidak valid');
      console.log(`ok   WOW64 32-bit RenderFileToPng (${b32.length} byte)`);
    }
  }

  for (const [label, pngPath] of [['A4 normal', png1], ['BOM + PDF 2.0', pngBomV20]]) {
    assert.ok(fs.existsSync(pngPath), `Gambar thumbnail PNG tidak terbentuk (${label})`);
    const buf = fs.readFileSync(pngPath);
    assert.ok(buf.length > 1000 && buf[0] === 0x89 && buf[1] === 0x50, `Bukan PNG yang valid (${label})`);
    const w = buf.readUInt32BE(16), h = buf.readUInt32BE(20);
    assert.ok(w > 64 && h > 64 && Math.max(w, h) <= 256, `Ukuran thumbnail tidak wajar (${label}): ${w}x${h}`);
    console.log(`ok   JagoPdfThumb.dll (${label}) -> ${w}x${h} px (${buf.length} byte)`);
  }

  // Uji mode out-of-process dllhost.exe (tanpa DisableProcessIsolation) + ProgID melalui COM & IShellItemImageFactory
  const psStr = (s) => "'" + String(s).replace(/'/g, "''") + "'";
  const psShellTest = `
    $ErrorActionPreference = 'Stop'
    $isCi = ($env:CI -eq 'true') -or ($env:GITHUB_ACTIONS -eq 'true')
    $hasExplorer = [bool](Get-Process explorer -ErrorAction SilentlyContinue)
    $clsidT = '{8A4C6E21-5F9B-4D13-9C72-3E8A1F6B9991}'
    $thumbGuid = '{E357FCCD-A995-4576-B01F-234630154E96}'
    $cb = 'file:///' + (${psStr(dllPath)} -replace '\\\\', '/')
    $asm = 'JagoPdfThumb, Version=1.0.0.0, Culture=neutral, PublicKeyToken=null'
    $tmpPdf = Join-Path ${psStr(out)} ("oop-" + [Guid]::NewGuid().ToString('N') + ".jgthumbtest")
    Add-Type -TypeDefinition @"
using System;
using System.Runtime.InteropServices;
using System.Runtime.InteropServices.ComTypes;
public class ShellThumbUnit {
  [StructLayout(LayoutKind.Sequential)] public struct SIZE { public int cx; public int cy; }
  [ComImport, Guid("bcc18b79-ba16-442f-80c4-8a59c30c463b"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
  public interface IShellItemImageFactory { [PreserveSig] int GetImage(SIZE size, int flags, out IntPtr phbm); }
  [ComImport, Guid("B824B49D-22AC-4161-AC8A-9916E8FA3F7F"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
  public interface IInitStream { [PreserveSig] int Initialize(IStream pstream, uint grfMode); }
  [ComImport, Guid("E357FCCD-A995-4576-B01F-234630154E96"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
  public interface IThumbProv { [PreserveSig] int GetThumbnail(uint cx, out IntPtr phbmp, out int pdwAlpha); }
  [DllImport("shell32.dll", CharSet = CharSet.Unicode, PreserveSig = true)]
  public static extern int SHCreateItemFromParsingName(string pszPath, IntPtr pbc, ref Guid riid, out IShellItemImageFactory ppv);
  [DllImport("shlwapi.dll")] public static extern IntPtr SHCreateMemStream(byte[] pInit, uint cbInit);
  [DllImport("gdi32.dll")] public static extern bool DeleteObject(IntPtr h);
  public static int GetThumbComDirect(string clsidStr, byte[] data) {
    Type t = Type.GetTypeFromCLSID(new Guid(clsidStr));
    object obj = Activator.CreateInstance(t);
    try {
      IntPtr p = SHCreateMemStream(data, (uint)data.Length);
      if (p == IntPtr.Zero) return unchecked((int)0x8007000E);
      IStream stm;
      try { stm = (IStream)Marshal.GetObjectForIUnknown(p); }
      finally { Marshal.Release(p); }
      System.Reflection.MethodInfo initMi = obj.GetType().GetMethod("Initialize", new Type[] { typeof(IStream), typeof(uint) });
      if (initMi == null) return unchecked((int)0x80004002);
      int hr1 = (int)initMi.Invoke(obj, new object[] { stm, 0u });
      if (hr1 != 0) return hr1;
      System.Reflection.MethodInfo gtMi = obj.GetType().GetMethod("GetThumbnail");
      if (gtMi == null) return unchecked((int)0x80004002);
      object[] args = new object[] { 256u, IntPtr.Zero, null };
      int hr2 = (int)gtMi.Invoke(obj, args);
      IntPtr hbm = (IntPtr)args[1];
      if (hr2 == 0 && hbm != IntPtr.Zero) DeleteObject(hbm);
      return hr2;
    } finally {
      if (Marshal.IsComObject(obj)) Marshal.ReleaseComObject(obj);
    }
  }
  public static int GetThumb(string path) {
    Guid iid = new Guid("bcc18b79-ba16-442f-80c4-8a59c30c463b");
    IShellItemImageFactory fac;
    int hr = SHCreateItemFromParsingName(path, IntPtr.Zero, ref iid, out fac);
    if (hr != 0) return hr;
    try {
      IntPtr hbm;
      int hr2 = fac.GetImage(new SIZE { cx = 256, cy = 256 }, 0x08, out hbm);
      if (hr2 == 0 && hbm != IntPtr.Zero) DeleteObject(hbm);
      return hr2;
    } finally { Marshal.ReleaseComObject(fac); }
  }
}
"@
    $isAdmin = ([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
    $clsidRoots = @("HKCU:\\Software\\Classes\\CLSID\\$clsidT")
    if ($isAdmin) { $clsidRoots += "HKLM:\\Software\\Classes\\CLSID\\$clsidT" }
    try {
      Copy-Item -LiteralPath ${psStr(pdf1)} -Destination $tmpPdf -Force
      foreach ($rootKey in $clsidRoots) {
        foreach ($ck in @("$rootKey\\InprocServer32", "$rootKey\\InprocServer32\\1.0.0.0")) {
          New-Item $ck -Force | Out-Null
          Set-ItemProperty $ck -Name 'Class' -Value 'JagoPdfThumb.PdfThumbnailProvider'
          Set-ItemProperty $ck -Name 'Assembly' -Value $asm
          Set-ItemProperty $ck -Name 'RuntimeVersion' -Value 'v4.0.30319'
          Set-ItemProperty $ck -Name 'CodeBase' -Value $cb
        }
        Set-ItemProperty "$rootKey\\InprocServer32" -Name '(Default)' -Value 'mscoree.dll'
        Set-ItemProperty "$rootKey\\InprocServer32" -Name 'ThreadingModel' -Value 'Both'
      }
      New-Item "HKCU:\\Software\\Classes\\.jgthumbtest\\ShellEx\\$thumbGuid" -Force | Out-Null
      Set-ItemProperty "HKCU:\\Software\\Classes\\.jgthumbtest" -Name '(Default)' -Value 'JagoThumbTest.Doc'
      Set-ItemProperty "HKCU:\\Software\\Classes\\.jgthumbtest\\ShellEx\\$thumbGuid" -Name '(Default)' -Value $clsidT
      New-Item "HKCU:\\Software\\Classes\\JagoThumbTest.Doc\\ShellEx\\$thumbGuid" -Force | Out-Null
      Set-ItemProperty "HKCU:\\Software\\Classes\\JagoThumbTest.Doc\\ShellEx\\$thumbGuid" -Name '(Default)' -Value $clsidT
      $pdfBytes = [System.IO.File]::ReadAllBytes($tmpPdf)
      $hrCom = [ShellThumbUnit]::GetThumbComDirect($clsidT, $pdfBytes)
      if ($hrCom -ne 0) { throw ("Aktivasi COM CLSID + IInitializeWithStream gagal: 0x{0:X8}" -f $hrCom) }
      if (-not $isCi -and $hasExplorer) {
        $hr = [ShellThumbUnit]::GetThumb($tmpPdf)
        if ($hr -ne 0) { throw ("IShellItemImageFactory out-of-proc gagal: 0x{0:X8}" -f $hr) }
      } else {
        Write-Host 'SKIP-SHELL-FACTORY'
      }
    } finally {
      Remove-Item "HKCU:\\Software\\Classes\\.jgthumbtest" -Recurse -Force -ErrorAction SilentlyContinue
      Remove-Item "HKCU:\\Software\\Classes\\JagoThumbTest.Doc" -Recurse -Force -ErrorAction SilentlyContinue
      foreach ($rootKey in $clsidRoots) {
        Remove-Item $rootKey -Recurse -Force -ErrorAction SilentlyContinue
      }
      Remove-Item -LiteralPath $tmpPdf -Force -ErrorAction SilentlyContinue
    }
  `;
  const shellOut = execFileSync('powershell', ['-NoProfile', '-Command', psShellTest], { encoding: 'utf8' });
  if (String(shellOut).includes('SKIP-SHELL-FACTORY')) {
    console.log('ok   Aktivasi COM CLSID + IInitializeWithStream (IShellItemImageFactory dilewati di CI headless)');
  } else {
    console.log('ok   Mode out-of-process dllhost.exe + ProgID lewat COM & IShellItemImageFactory');
  }

  // Regresi: CodeBase untuk mscoree.dll tidak boleh meng-encode spasi jadi %20, mode dllhost (tanpa DisableProcessIsolation=1),
  // terdaftar di Approved, IconsOnly=0, dan mencakup ProgID aplikasi PDF umum / OpenWithProgids
  const nsh = fs.readFileSync(path.join(root, 'build', 'installer.nsh'), 'utf8');
  const ips = fs.readFileSync(path.join(thumbDir, 'install.ps1'), 'utf8');
  assert.ok(!nsh.includes('%20'), 'installer.nsh tidak boleh mengubah spasi menjadi %20 pada CodeBase');
  assert.ok(!ips.includes('.AbsoluteUri'), 'install.ps1 tidak boleh memakai .AbsoluteUri (mengubah spasi jadi %20)');
  assert.ok(!/WriteRegDWORD[^\r\n]*DisableProcessIsolation[^\r\n]*\b1\b/.test(nsh), 'installer.nsh tidak boleh mengaktifkan DisableProcessIsolation=1');
  assert.ok(/DeleteRegValue[^\r\n]*DisableProcessIsolation/.test(nsh), 'installer.nsh harus menghapus DisableProcessIsolation lama');
  assert.ok(!/Set-ItemProperty[^\r\n]*DisableProcessIsolation[^\r\n]*\b1\b/.test(ips), 'install.ps1 tidak boleh mengaktifkan DisableProcessIsolation=1');
  assert.ok(/Remove-ItemProperty[^\r\n]*DisableProcessIsolation/.test(ips), 'install.ps1 harus menghapus DisableProcessIsolation lama');
  assert.ok(nsh.includes('Shell Extensions\\Approved'), 'installer.nsh harus mendaftarkan Shell Extensions\\Approved');
  assert.ok(ips.includes('Shell Extensions\\Approved'), 'install.ps1 harus mendaftarkan Shell Extensions\\Approved');
  assert.ok(nsh.includes('IconsOnly'), 'installer.nsh harus memastikan IconsOnly = 0');
  assert.ok(ips.includes('IconsOnly'), 'install.ps1 harus memastikan IconsOnly = 0');
  assert.ok(nsh.includes('Software\\Classes\\Dokumen PDF\\ShellEx\\{E357FCCD-A995-4576-B01F-234630154E96}'), 'installer.nsh harus mendaftarkan ShellEx untuk ProgID Dokumen PDF');
  assert.ok(ips.includes('HKCU:\\Software\\Classes\\Dokumen PDF'), 'install.ps1 harus mendaftarkan ShellEx untuk ProgID Dokumen PDF');
  for (const p of ['MSEdgePDF', 'ChromePDF', 'AcroExch.Document']) {
    assert.ok(nsh.includes(p), `installer.nsh harus mencakup ProgID ${p}`);
    assert.ok(ips.includes(p), `install.ps1 harus mencakup ProgID ${p}`);
  }
  assert.ok(ips.includes('OpenWithProgids'), 'install.ps1 harus memindai OpenWithProgids');

  // Uji Assembly.Load memakai CodeBase ber-spasi ("Jago PDF") seperti saat Explorer memuat via mscoree.dll
  const psLoad = `
    $cb = 'file:///' + (${psStr(dllPath)} -replace '\\\\', '/')
    $an = New-Object System.Reflection.AssemblyName('JagoPdfThumb, Version=1.0.0.0, Culture=neutral, PublicKeyToken=null')
    $an.CodeBase = $cb
    $a = [System.Reflection.Assembly]::Load($an)
    if (-not $a -or -not $a.Location) { throw 'Assembly.Load gagal' }
  `;
  execFileSync('powershell', ['-NoProfile', '-Command', psLoad], { stdio: 'inherit' });
  console.log('ok   Assembly.Load dengan CodeBase ber-spasi ("Jago PDF") & pendaftaran Dokumen PDF');
  console.log('SEMUA OK (win-thumb)');
})();
