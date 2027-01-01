// Built with Clone Twist skill — dibuat oleh Ervan Alfian
// Modul diagnosa & perbaikan pratinjau thumbnail PDF Windows Explorer (tanpa dependency eksternal).
const fs = require('fs');
const path = require('path');
const { execFile } = require('child_process');

const CLSID = '{8A4C6E21-5F9B-4D13-9C72-3E8A1F6B4D09}';
const THUMB_GUID = '{E357FCCD-A995-4576-B01F-234630154E96}';
const ASM_NAME = 'JagoPdfThumb, Version=1.0.0.0, Culture=neutral, PublicKeyToken=null';

function findThumbDll({ appPath, resourcesPath } = {}) {
  const cands = [];
  if (resourcesPath) cands.push(path.join(resourcesPath, 'win-thumb', 'JagoPdfThumb.dll'));
  if (appPath) cands.push(path.join(appPath, 'build', 'win-thumb', 'JagoPdfThumb.dll'));
  cands.push(path.join(__dirname, 'build', 'win-thumb', 'JagoPdfThumb.dll'));
  for (const c of cands) {
    try { if (c && fs.existsSync(c)) return c; } catch (_) {}
  }
  return cands[0] || '';
}

function evaluateIssues(d = {}) {
  const issues = [];
  if (d.dllExists === false) {
    issues.push('Berkas JagoPdfThumb.dll tidak ditemukan di folder instalasi aplikasi.');
  }
  if (!d.registered) {
    issues.push('Handler pratinjau PDF belum terdaftar di Windows Registry.');
  }
  if (d.hasEncodedSpace) {
    issues.push('Format lokasi DLL (CodeBase) memuat %20 sehingga tidak terbaca oleh Windows (.NET COM).');
  }
  if (d.registered && d.dllExists !== false && d.regMatchesCurrent === false) {
    issues.push('Lokasi DLL yang terdaftar tidak cocok dengan lokasi Jago PDF saat ini.');
  }
  if (d.blockedMotw) {
    issues.push('Berkas JagoPdfThumb.dll diblokir Windows (Zone.Identifier / Mark of the Web).');
  }
  if (Number(d.iconsOnly) === 1) {
    issues.push('Pengaturan Windows "Always show icons, never thumbnails" (IconsOnly) sedang aktif.');
  }
  if (Number(d.disableThumbnailsPolicy) === 1) {
    issues.push('Kebijakan Windows (DisableThumbnails) sedang mematikan seluruh pratinjau thumbnail.');
  }
  if (d.disableProcessIsolation === true) {
    issues.push('Mode lama DisableProcessIsolation aktif; disarankan beralih ke isolasi aman dllhost.exe.');
  }
  if (d.approvedRegistered === false) {
    issues.push('Handler Jago PDF belum tercatat di daftar Shell Extensions\\Approved.');
  }
  if (d.shellExPdf && String(d.shellExPdf).toUpperCase() !== CLSID.toUpperCase()) {
    issues.push(`Jalur ShellEx .pdf mengarah ke handler lain (${d.shellExPdf}), bukan Jago PDF.`);
  } else if (!d.shellExPdf) {
    issues.push('Jalur ShellEx .pdf belum mengarah ke handler Jago PDF.');
  }
  const hasUcIssue = !!(d.userChoiceProgId && (!d.shellExProgId || String(d.shellExProgId).toUpperCase() !== CLSID.toUpperCase()));
  if (hasUcIssue) {
    issues.push(`Aplikasi default .pdf (${d.userChoiceProgId}) belum memiliki pendaftaran pratinjau Jago PDF.`);
  }
  if (Array.isArray(d.missingProgIds) && d.missingProgIds.length) {
    const rest = hasUcIssue
      ? d.missingProgIds.filter((p) => String(p).toLowerCase() !== String(d.userChoiceProgId).toLowerCase())
      : d.missingProgIds;
    if (rest.length) {
      issues.push(`Beberapa ProgID aplikasi PDF belum mengarah ke pratinjau Jago PDF: ${rest.join(', ')}.`);
    }
  }
  if (d.canLoadHandler === false) {
    issues.push('Windows gagal memuat handler pratinjau COM' + (d.loadError ? `: ${d.loadError}` : '.'));
  }
  return issues;
}

function formatReport(d = {}) {
  if (!d.supported) {
    return 'Jago PDF — Diagnosa Pratinjau PDF\nPlatform ini bukan Windows. Pratinjau thumbnail Explorer hanya berlaku di Windows.';
  }
  const lines = [
    'Jago PDF — Laporan Diagnosa Pratinjau PDF (Windows Explorer)',
    `Status           : ${d.healthy ? 'NORMAL' : 'PERLU PERBAIKAN'}`,
    `Windows          : ${d.windowsVersion || '-'} | 64-bit: ${d.is64Bit ? 'Ya' : 'Tidak'}`,
    `.NET Framework 4 : ${d.net4Release || '-'}`,
    `Lokasi DLL       : ${d.dllExpected || '-'} (ada: ${d.dllExists ? 'Ya' : 'Tidak'})`,
    `Terdaftar        : ${d.registered ? 'Ya' : 'Tidak'}`,
    `CodeBase         : ${d.regCodeBase || '-'}${d.hasEncodedSpace ? ' [ADA %20!]' : ''}`,
    `Diblokir MOTW    : ${d.blockedMotw ? 'Ya' : 'Tidak'}`,
    `Aplikasi PDF     : ${d.userChoiceProgId || '-'}`,
    `ShellEx .pdf     : ${d.shellExPdf || '-'}`,
    `ShellEx ProgID   : ${d.shellExProgId || '-'}`,
    `Isolasi dllhost  : ${d.disableProcessIsolation ? 'Tidak (mode lama DisableProcessIsolation)' : 'Ya (COM Surrogate aman)'}`,
    `Approved list    : ${d.approvedRegistered === false ? 'Belum terdaftar' : 'Terdaftar'}`,
    `ProgID pesaing   : ${Array.isArray(d.missingProgIds) && d.missingProgIds.length ? 'Belum lengkap (' + d.missingProgIds.join(', ') + ')' : 'Lengkap'}`,
    `IconsOnly        : ${d.iconsOnly ?? 0} (1 = thumbnail dimatikan)`,
    `Kebijakan Thumb  : ${Number(d.disableThumbnailsPolicy) === 1 ? 'Diblokir (DisableThumbnails=1)' : 'Normal'}`,
    `Uji muat handler : ${d.canLoadHandler ? 'BERHASIL' : 'GAGAL' + (d.loadError ? ' -> ' + d.loadError : '')}`,
  ];
  if (Array.isArray(d.issues) && d.issues.length) {
    lines.push('', 'Masalah terdeteksi:');
    d.issues.forEach((it) => lines.push('- ' + it));
  }
  if (d.recentLog) {
    lines.push('', 'Log error terakhir:', d.recentLog);
  }
  return lines.join('\n');
}

function runPs(script, timeout = 15000) {
  return new Promise((resolve, reject) => {
    execFile(
      'powershell',
      ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-Command', script],
      { timeout, maxBuffer: 2 * 1024 * 1024, windowsHide: true },
      (err, stdout, stderr) => {
        if (err) return reject(new Error(String(stderr || stdout || err.message).trim()));
        resolve(String(stdout || '').trim());
      },
    );
  });
}

function psStr(s) {
  return "'" + String(s || '').replace(/'/g, "''") + "'";
}

async function diagnose(opts = {}) {
  if (process.platform !== 'win32') {
    return { ok: true, supported: false, platform: process.platform, healthy: true, issues: [] };
  }
  const dllExpected = findThumbDll(opts);
  const ps = `
$ErrorActionPreference = 'SilentlyContinue'
$clsid = ${psStr(CLSID)}
$thumb = ${psStr(THUMB_GUID)}
$dll = ${psStr(dllExpected)}
$dllExists = Test-Path -LiteralPath $dll
$ip = Get-ItemProperty "Registry::HKEY_CLASSES_ROOT\\CLSID\\$clsid\\InprocServer32"
$clsidRoot = Get-ItemProperty "Registry::HKEY_CLASSES_ROOT\\CLSID\\$clsid"
$disableIso = [bool]($clsidRoot -and $null -ne $clsidRoot.DisableProcessIsolation -and [int]$clsidRoot.DisableProcessIsolation -eq 1)
$appCu = Get-ItemProperty 'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Shell Extensions\\Approved'
$appLm = Get-ItemProperty 'HKLM:\\Software\\Microsoft\\Windows\\CurrentVersion\\Shell Extensions\\Approved'
$approved = [bool](($appCu -and $appCu.PSObject.Properties[$clsid]) -or ($appLm -and $appLm.PSObject.Properties[$clsid]))
$registered = [bool]$ip
$regCb = if ($ip) { [string]$ip.CodeBase } else { '' }
$hasEnc = $regCb -match '%20'
$expCb = 'file:///' + ($dll -replace '\\\\', '/')
$regMatch = $registered -and ($regCb.ToLowerInvariant() -eq $expCb.ToLowerInvariant())
$blocked = $false
if ($dllExists) { $blocked = [bool](Get-Item -LiteralPath $dll -Stream Zone.Identifier -ErrorAction SilentlyContinue) }
$shPdf = [string](Get-ItemProperty "Registry::HKEY_CLASSES_ROOT\\.pdf\\ShellEx\\$thumb").'(default)'
$ucProg = [string](Get-ItemProperty 'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\FileExts\\.pdf\\UserChoice').ProgId
$shProg = ''
if ($ucProg) { $shProg = [string](Get-ItemProperty "Registry::HKEY_CLASSES_ROOT\\$ucProg\\ShellEx\\$thumb").'(default)' }
$adv = Get-ItemProperty 'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\Advanced'
$iconsOnly = if ($null -ne $adv.IconsOnly) { [int]$adv.IconsOnly } else { 0 }
$polCu = Get-ItemProperty 'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Policies\\Explorer'
$polLm = Get-ItemProperty 'HKLM:\\Software\\Microsoft\\Windows\\CurrentVersion\\Policies\\Explorer'
$disableThumbPol = if (($polCu -and [int]$polCu.DisableThumbnails -eq 1) -or ($polLm -and [int]$polLm.DisableThumbnails -eq 1)) { 1 } else { 0 }
$progSet = [System.Collections.Generic.List[string]]::new()
$addP = {
  param([string]$p)
  if (-not $p) { return }
  $p = $p.Trim()
  if (-not $p -or $p -match '^PS' -or $p -eq '(default)') { return }
  if (-not $progSet.Contains($p)) { $progSet.Add($p) }
}
& $addP $ucProg
& $addP ((Get-ItemProperty 'HKCU:\\Software\\Classes\\.pdf').'(default)')
& $addP ((Get-ItemProperty 'HKLM:\\Software\\Classes\\.pdf').'(default)')
foreach ($ow in @(
  'Registry::HKEY_CLASSES_ROOT\\.pdf\\OpenWithProgids',
  'HKCU:\\Software\\Classes\\.pdf\\OpenWithProgids',
  'HKLM:\\Software\\Classes\\.pdf\\OpenWithProgids',
  'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\FileExts\\.pdf\\OpenWithProgids'
)) {
  $item = Get-ItemProperty $ow
  if ($item) {
    foreach ($prop in $item.PSObject.Properties) {
      if ($prop.Name -notmatch '^PS' -and $prop.Name -ne '(default)') { & $addP $prop.Name }
    }
  }
}
foreach ($kp in @('MSEdgePDF', 'ChromePDF', 'AcroExch.Document.DC', 'AcroExch.Document')) {
  if (Test-Path "Registry::HKEY_CLASSES_ROOT\\$kp") { & $addP $kp }
}
$missingProgs = @()
foreach ($p in $progSet) {
  $val = [string](Get-ItemProperty "Registry::HKEY_CLASSES_ROOT\\$p\\ShellEx\\$thumb").'(default)'
  if ($val.ToUpperInvariant() -ne $clsid.ToUpperInvariant()) { $missingProgs += $p }
}
$net4 = [int](Get-ItemProperty 'HKLM:\\SOFTWARE\\Microsoft\\NET Framework Setup\\NDP\\v4\\Full').Release
$canLoad = $false
$loadErr = ''
try {
  $t = [Type]::GetTypeFromCLSID([Guid]$clsid)
  $null = [Activator]::CreateInstance($t)
  $canLoad = $true
} catch {
  $loadErr = $_.Exception.Message
}
$logPath = Join-Path $env:TEMP 'jago-pdf-thumb.log'
$recentLog = ''
if (Test-Path -LiteralPath $logPath) {
  $recentLog = (Get-Content -LiteralPath $logPath -Tail 15) -join "\`n"
}
[pscustomobject]@{
  windowsVersion = [Environment]::OSVersion.Version.ToString()
  is64Bit = [Environment]::Is64BitOperatingSystem
  net4Release = $net4
  dllExpected = $dll
  dllExists = $dllExists
  registered = $registered
  regCodeBase = $regCb
  regMatchesCurrent = $regMatch
  hasEncodedSpace = $hasEnc
  blockedMotw = $blocked
  disableProcessIsolation = $disableIso
  approvedRegistered = $approved
  shellExPdf = $shPdf
  userChoiceProgId = $ucProg
  shellExProgId = $shProg
  missingProgIds = @($missingProgs)
  iconsOnly = $iconsOnly
  disableThumbnailsPolicy = $disableThumbPol
  canLoadHandler = $canLoad
  loadError = $loadErr
  recentLog = $recentLog
} | ConvertTo-Json -Compress
`;
  try {
    const raw = await runPs(ps, 30000);
    const data = JSON.parse(raw);
    const issues = evaluateIssues(data);
    return { ok: true, supported: true, platform: 'win32', ...data, issues, healthy: issues.length === 0 };
  } catch (err) {
    return { ok: false, supported: true, platform: 'win32', healthy: false, error: err.message, issues: ['Gagal menjalankan pemeriksaan: ' + err.message] };
  }
}

async function repair(opts = {}) {
  if (process.platform !== 'win32') {
    return { ok: false, error: 'Khusus Windows Explorer.' };
  }
  const dll = findThumbDll(opts);
  if (!dll || !fs.existsSync(dll)) {
    return { ok: false, error: 'Berkas JagoPdfThumb.dll tidak ditemukan di lokasi instalasi.' };
  }
  const clearCache = !!opts.clearThumbCache;
  const ps = `
$ErrorActionPreference = 'Stop'
$dll = (Resolve-Path -LiteralPath ${psStr(dll)}).Path
Unblock-File -LiteralPath $dll -ErrorAction SilentlyContinue
$clsid = ${psStr(CLSID)}
$thumbGuid = ${psStr(THUMB_GUID)}
$codeBase = 'file:///' + ($dll -replace '\\\\', '/')
$asmName = ${psStr(ASM_NAME)}

$clsidKey = "HKCU:\\Software\\Classes\\CLSID\\$clsid"
$inprocKey = "$clsidKey\\InprocServer32"
$verKey = "$inprocKey\\1.0.0.0"
New-Item -Path $verKey -Force | Out-Null
Set-ItemProperty -Path $clsidKey -Name '(Default)' -Value 'Jago PDF Thumbnail Provider'
Remove-ItemProperty -Path $clsidKey -Name 'DisableProcessIsolation' -ErrorAction SilentlyContinue
foreach ($k in @($inprocKey, $verKey)) {
  Set-ItemProperty -Path $k -Name 'Class' -Value 'JagoPdfThumb.PdfThumbnailProvider'
  Set-ItemProperty -Path $k -Name 'Assembly' -Value $asmName
  Set-ItemProperty -Path $k -Name 'RuntimeVersion' -Value 'v4.0.30319'
  Set-ItemProperty -Path $k -Name 'CodeBase' -Value $codeBase
}
Set-ItemProperty -Path $inprocKey -Name '(Default)' -Value 'mscoree.dll'
Set-ItemProperty -Path $inprocKey -Name 'ThreadingModel' -Value 'Both'

try {
  $isAdmin = ([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
  if ($isAdmin) {
    $lmClsid = "HKLM:\\Software\\Classes\\CLSID\\$clsid"
    $lmInproc = "$lmClsid\\InprocServer32"
    $lmVer = "$lmInproc\\1.0.0.0"
    New-Item -Path $lmVer -Force | Out-Null
    Set-ItemProperty -Path $lmClsid -Name '(Default)' -Value 'Jago PDF Thumbnail Provider'
    Remove-ItemProperty -Path $lmClsid -Name 'DisableProcessIsolation' -ErrorAction SilentlyContinue
    foreach ($k in @($lmInproc, $lmVer)) {
      Set-ItemProperty -Path $k -Name 'Class' -Value 'JagoPdfThumb.PdfThumbnailProvider'
      Set-ItemProperty -Path $k -Name 'Assembly' -Value $asmName
      Set-ItemProperty -Path $k -Name 'RuntimeVersion' -Value 'v4.0.30319'
      Set-ItemProperty -Path $k -Name 'CodeBase' -Value $codeBase
    }
    Set-ItemProperty -Path $lmInproc -Name '(Default)' -Value 'mscoree.dll'
    Set-ItemProperty -Path $lmInproc -Name 'ThreadingModel' -Value 'Both'
  }
} catch {}

$approvedKey = 'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Shell Extensions\\Approved'
New-Item -Path $approvedKey -Force | Out-Null
Set-ItemProperty -Path $approvedKey -Name $clsid -Value 'Jago PDF Thumbnail Provider'

$advKey = 'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\Advanced'
New-Item -Path $advKey -Force | Out-Null
Set-ItemProperty -Path $advKey -Name 'IconsOnly' -Value 0 -Type DWord
Remove-ItemProperty -Path 'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Policies\\Explorer' -Name 'DisableThumbnails' -ErrorAction SilentlyContinue

$targets = [System.Collections.Generic.List[string]]::new()
$addTarget = {
  param([string]$k)
  if ($k -and -not $targets.Contains($k)) { $targets.Add($k) }
}
foreach ($b in @(
  'HKCU:\\Software\\Classes\\.pdf',
  'HKCU:\\Software\\Classes\\SystemFileAssociations\\.pdf',
  'HKCU:\\Software\\Classes\\id.jago.pdf',
  'HKCU:\\Software\\Classes\\Dokumen PDF',
  'HKCU:\\Software\\Classes\\Applications\\Jago PDF.exe'
)) { & $addTarget $b }

$progIds = [System.Collections.Generic.List[string]]::new()
$addProg = {
  param([string]$p)
  if (-not $p) { return }
  $p = $p.Trim()
  if (-not $p -or $p -match '^PS' -or $p -eq '(default)') { return }
  if (-not $progIds.Contains($p)) { $progIds.Add($p) }
}
& $addProg ((Get-ItemProperty 'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\FileExts\\.pdf\\UserChoice' -ErrorAction SilentlyContinue).ProgId)
& $addProg ((Get-ItemProperty 'HKCU:\\Software\\Classes\\.pdf' -ErrorAction SilentlyContinue).'(default)')
& $addProg ((Get-ItemProperty 'HKLM:\\Software\\Classes\\.pdf' -ErrorAction SilentlyContinue).'(default)')
foreach ($ow in @(
  'Registry::HKEY_CLASSES_ROOT\\.pdf\\OpenWithProgids',
  'HKCU:\\Software\\Classes\\.pdf\\OpenWithProgids',
  'HKLM:\\Software\\Classes\\.pdf\\OpenWithProgids',
  'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\FileExts\\.pdf\\OpenWithProgids'
)) {
  $item = Get-ItemProperty $ow -ErrorAction SilentlyContinue
  if ($item) {
    foreach ($prop in $item.PSObject.Properties) {
      if ($prop.Name -notmatch '^PS' -and $prop.Name -ne '(default)') { & $addProg $prop.Name }
    }
  }
}
foreach ($kp in @('MSEdgePDF', 'ChromePDF', 'AcroExch.Document.DC', 'AcroExch.Document')) { & $addProg $kp }
foreach ($kp in @(
  'ChromeHTML', 'Acrobat.Document.DC', 'FoxitReader.Document', 'FoxitPhantomPDF.Document',
  'WPS.PDF.6', 'KWPS.PDF.9', 'NitroPDF.Document', 'SumatraPDF', 'SumatraPDF.pdf',
  'PDFXEdit.PDF', 'PDFelement.Document', 'BravePDF', 'FirefoxPDF'
)) {
  if (Test-Path "Registry::HKEY_CLASSES_ROOT\\$kp") { & $addProg $kp }
}
foreach ($p in $progIds) { & $addTarget "HKCU:\\Software\\Classes\\$p" }

foreach ($t in $targets) {
  $shKey = "$t\\ShellEx\\$thumbGuid"
  New-Item -Path $shKey -Force -ErrorAction SilentlyContinue | Out-Null
  Set-ItemProperty -Path $shKey -Name '(Default)' -Value $clsid -ErrorAction SilentlyContinue
}
foreach ($ov in @('HKCU:\\Software\\Classes\\.pdf', 'HKCU:\\Software\\Classes\\id.jago.pdf', 'HKCU:\\Software\\Classes\\Dokumen PDF')) {
  Set-ItemProperty -Path $ov -Name 'TypeOverlay' -Value '' -ErrorAction SilentlyContinue
}
foreach ($p in $progIds) {
  Set-ItemProperty -Path "HKCU:\\Software\\Classes\\$p" -Name 'TypeOverlay' -Value '' -ErrorAction SilentlyContinue
}

try {
  Add-Type -LiteralPath $dll -ErrorAction SilentlyContinue
  [JagoPdfThumb.PdfThumbnailProvider]::PurgeExplorerThumbnailCache() | Out-Null
} catch {}

Add-Type -TypeDefinition 'using System; using System.Runtime.InteropServices; public class JagoShNotify { [DllImport("shell32.dll")] public static extern void SHChangeNotify(int e, uint f, IntPtr a, IntPtr b); }' -ErrorAction SilentlyContinue
try { [JagoShNotify]::SHChangeNotify(0x08000000, 0x0000, [IntPtr]::Zero, [IntPtr]::Zero) } catch {}
$ie4 = Join-Path $env:WINDIR 'System32\\ie4uinit.exe'
if (Test-Path $ie4) {
  Start-Process -FilePath $ie4 -ArgumentList '-ClearIconCache' -WindowStyle Hidden -ErrorAction SilentlyContinue
  Start-Process -FilePath $ie4 -ArgumentList '-show' -WindowStyle Hidden -ErrorAction SilentlyContinue
}

if (${clearCache ? '$true' : '$false'}) {
  Stop-Process -Name explorer -Force -ErrorAction SilentlyContinue
  Start-Sleep -Milliseconds 700
  $cacheDir = Join-Path $env:LOCALAPPDATA 'Microsoft\\Windows\\Explorer'
  if (Test-Path $cacheDir) {
    Get-ChildItem -Path $cacheDir -Filter 'thumbcache_*.db' -ErrorAction SilentlyContinue | Remove-Item -Force -ErrorAction SilentlyContinue
  }
  Start-Process explorer.exe
}
'OK'
`;
  try {
    await runPs(ps, 25000);
    const report = await diagnose(opts);
    return { ok: true, report };
  } catch (err) {
    return { ok: false, error: err.message };
  }
}

async function autoRepairIfNeeded(opts = {}) {
  if (process.platform !== 'win32') return { skipped: true };
  try {
    const d = await diagnose(opts);
    if (!d.ok || !d.dllExists) return { skipped: true };
    const needFix = !d.registered
      || !d.regMatchesCurrent
      || d.hasEncodedSpace
      || d.blockedMotw
      || Number(d.iconsOnly) === 1
      || d.disableProcessIsolation === true
      || d.approvedRegistered === false
      || !d.shellExPdf
      || String(d.shellExPdf).toUpperCase() !== CLSID.toUpperCase()
      || (d.userChoiceProgId && (!d.shellExProgId || String(d.shellExProgId).toUpperCase() !== CLSID.toUpperCase()))
      || (Array.isArray(d.missingProgIds) && d.missingProgIds.length > 0);
    if (!needFix) return { ok: true, repaired: false };
    const res = await repair({ ...opts, clearThumbCache: false });
    return { ok: res.ok, repaired: true };
  } catch (err) {
    return { ok: false, error: err.message };
  }
}

module.exports = { CLSID, THUMB_GUID, ASM_NAME, findThumbDll, evaluateIssues, formatReport, diagnose, repair, autoRepairIfNeeded };
