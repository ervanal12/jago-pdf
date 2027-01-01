# Pasang pratinjau thumbnail PDF Jago PDF di Windows Explorer (per-pengguna, tanpa butuh hak Admin).
param([string]$DllPath = (Join-Path (Split-Path -Parent $MyInvocation.MyCommand.Path) 'JagoPdfThumb.dll'))
$ErrorActionPreference = 'Stop'
$dir = Split-Path -Parent $MyInvocation.MyCommand.Path
if (-not (Test-Path $DllPath)) {
  & (Join-Path $dir 'build.ps1')
}
$DllPath = (Resolve-Path $DllPath).Path
Unblock-File -LiteralPath $DllPath -ErrorAction SilentlyContinue
$clsid = '{8A4C6E21-5F9B-4D13-9C72-3E8A1F6B4D09}'
$thumbGuid = '{E357FCCD-A995-4576-B01F-234630154E96}'
$codeBase = 'file:///' + ($DllPath -replace '\\', '/')
$asmName = 'JagoPdfThumb, Version=1.0.0.0, Culture=neutral, PublicKeyToken=null'

$clsidKey = "HKCU:\Software\Classes\CLSID\$clsid"
$inprocKey = "$clsidKey\InprocServer32"
$verKey = "$inprocKey\1.0.0.0"
New-Item -Path $verKey -Force | Out-Null
Set-ItemProperty -Path $clsidKey -Name '(Default)' -Value 'Jago PDF Thumbnail Provider'
# Gunakan isolasi proses resmi Windows (dllhost.exe / COM Surrogate) agar tidak diblokir dan tidak mengunci DLL saat update
Remove-ItemProperty -Path $clsidKey -Name 'DisableProcessIsolation' -ErrorAction SilentlyContinue
foreach ($k in @($inprocKey, $verKey)) {
  Set-ItemProperty -Path $k -Name 'Class' -Value 'JagoPdfThumb.PdfThumbnailProvider'
  Set-ItemProperty -Path $k -Name 'Assembly' -Value $asmName
  Set-ItemProperty -Path $k -Name 'RuntimeVersion' -Value 'v4.0.30319'
  Set-ItemProperty -Path $k -Name 'CodeBase' -Value $codeBase
}
Set-ItemProperty -Path $inprocKey -Name '(Default)' -Value 'mscoree.dll'
Set-ItemProperty -Path $inprocKey -Name 'ThreadingModel' -Value 'Both'

# Bila berjalan sebagai Administrator (UAC mati / Built-in Admin), cerminkan CLSID ke HKLM agar COM/Explorer elevated tetap membacanya
try {
  $isAdmin = ([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
  if ($isAdmin) {
    $lmClsid = "HKLM:\Software\Classes\CLSID\$clsid"
    $lmInproc = "$lmClsid\InprocServer32"
    $lmVer = "$lmInproc\1.0.0.0"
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

# Daftarkan ke daftar Shell Extensions\Approved agar tetap aktif saat kebijakan keamanan ekstensi menyala
$approvedKey = 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Shell Extensions\Approved'
New-Item -Path $approvedKey -Force | Out-Null
Set-ItemProperty -Path $approvedKey -Name $clsid -Value 'Jago PDF Thumbnail Provider'

# Pastikan pengaturan Windows menampilkan thumbnail (bukan ikon saja)
$advKey = 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Explorer\Advanced'
New-Item -Path $advKey -Force | Out-Null
Set-ItemProperty -Path $advKey -Name 'IconsOnly' -Value 0 -Type DWord
Remove-ItemProperty -Path 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Policies\Explorer' -Name 'DisableThumbnails' -ErrorAction SilentlyContinue

# Daftarkan di semua jalur ShellEx .pdf + seluruh ProgID PDF pesaing / OpenWithProgids
$targets = [System.Collections.Generic.List[string]]::new()
$addTarget = {
  param([string]$k)
  if ($k -and -not $targets.Contains($k)) { $targets.Add($k) }
}
foreach ($b in @(
  'HKCU:\Software\Classes\.pdf',
  'HKCU:\Software\Classes\SystemFileAssociations\.pdf',
  'HKCU:\Software\Classes\id.jago.pdf',
  'HKCU:\Software\Classes\Dokumen PDF',
  'HKCU:\Software\Classes\Applications\Jago PDF.exe'
)) { & $addTarget $b }

$progIds = [System.Collections.Generic.List[string]]::new()
$addProg = {
  param([string]$p)
  if (-not $p) { return }
  $p = $p.Trim()
  if (-not $p -or $p -match '^PS' -or $p -eq '(default)') { return }
  if (-not $progIds.Contains($p)) { $progIds.Add($p) }
}

$ucProg = (Get-ItemProperty 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Explorer\FileExts\.pdf\UserChoice' -ErrorAction SilentlyContinue).ProgId
& $addProg $ucProg
& $addProg ((Get-ItemProperty 'HKCU:\Software\Classes\.pdf' -ErrorAction SilentlyContinue).'(default)')
& $addProg ((Get-ItemProperty 'HKLM:\Software\Classes\.pdf' -ErrorAction SilentlyContinue).'(default)')

foreach ($ow in @(
  'Registry::HKEY_CLASSES_ROOT\.pdf\OpenWithProgids',
  'HKCU:\Software\Classes\.pdf\OpenWithProgids',
  'HKLM:\Software\Classes\.pdf\OpenWithProgids',
  'HKCU:\Software\Microsoft\Windows\CurrentVersion\Explorer\FileExts\.pdf\OpenWithProgids'
)) {
  $item = Get-ItemProperty $ow -ErrorAction SilentlyContinue
  if ($item) {
    foreach ($prop in $item.PSObject.Properties) {
      if ($prop.Name -notmatch '^PS' -and $prop.Name -ne '(default)') {
        & $addProg $prop.Name
      }
    }
  }
}

foreach ($kp in @('MSEdgePDF', 'ChromePDF', 'AcroExch.Document.DC', 'AcroExch.Document')) {
  & $addProg $kp
}
foreach ($kp in @(
  'ChromeHTML', 'Acrobat.Document.DC', 'FoxitReader.Document', 'FoxitPhantomPDF.Document',
  'WPS.PDF.6', 'KWPS.PDF.9', 'NitroPDF.Document', 'SumatraPDF', 'SumatraPDF.pdf',
  'PDFXEdit.PDF', 'PDFelement.Document', 'BravePDF', 'FirefoxPDF'
)) {
  if (Test-Path "Registry::HKEY_CLASSES_ROOT\$kp") { & $addProg $kp }
}

foreach ($p in $progIds) {
  & $addTarget "HKCU:\Software\Classes\$p"
}

foreach ($t in $targets) {
  $shKey = "$t\ShellEx\$thumbGuid"
  New-Item -Path $shKey -Force -ErrorAction SilentlyContinue | Out-Null
  Set-ItemProperty -Path $shKey -Name '(Default)' -Value $clsid -ErrorAction SilentlyContinue
}
foreach ($ov in @('HKCU:\Software\Classes\.pdf', 'HKCU:\Software\Classes\id.jago.pdf', 'HKCU:\Software\Classes\Dokumen PDF')) {
  Set-ItemProperty -Path $ov -Name 'TypeOverlay' -Value '' -ErrorAction SilentlyContinue
}
foreach ($p in $progIds) {
  Set-ItemProperty -Path "HKCU:\Software\Classes\$p" -Name 'TypeOverlay' -Value '' -ErrorAction SilentlyContinue
}

# Bersihkan cache thumbnail Explorer secara resmi (tanpa menghentikan Explorer) di proses terpisah agar DLL tidak terkunci
try {
  $escapedDll = $DllPath -replace "'", "''"
  Start-Process -FilePath 'powershell.exe' -ArgumentList '-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-WindowStyle', 'Hidden', '-Command', "try { Add-Type -LiteralPath '$escapedDll'; [JagoPdfThumb.PdfThumbnailProvider]::PurgeExplorerThumbnailCache() | Out-Null } catch {}" -Wait -WindowStyle Hidden -ErrorAction SilentlyContinue
} catch {}

# Cadangan pembersihan berkas cache thumbnail lama yang tidak terkunci
$thumbCacheDir = Join-Path $env:LOCALAPPDATA 'Microsoft\Windows\Explorer'
if (Test-Path $thumbCacheDir) {
  Get-ChildItem -Path $thumbCacheDir -Filter 'thumbcache_*.db' -ErrorAction SilentlyContinue | Remove-Item -Force -ErrorAction SilentlyContinue
}

# Beri tahu Windows Explorer agar menyegarkan tampilan ikon & thumbnail
Add-Type -TypeDefinition 'using System; using System.Runtime.InteropServices; public class ShNotify { [DllImport("shell32.dll")] public static extern void SHChangeNotify(int e, uint f, IntPtr a, IntPtr b); }' -ErrorAction SilentlyContinue
try { [ShNotify]::SHChangeNotify(0x08000000, 0x0000, [IntPtr]::Zero, [IntPtr]::Zero) } catch {}
$ie4 = Join-Path $env:WINDIR 'System32\ie4uinit.exe'
if (Test-Path $ie4) {
  Start-Process -FilePath $ie4 -ArgumentList '-ClearIconCache' -WindowStyle Hidden -ErrorAction SilentlyContinue
  Start-Process -FilePath $ie4 -ArgumentList '-show' -WindowStyle Hidden -ErrorAction SilentlyContinue
}
Write-Host "Pratinjau thumbnail Jago PDF berhasil dipasang ($codeBase)."
Write-Host "Buka folder berisi PDF di Windows Explorer (tampilan Ikon Besar / Ekstra Besar) untuk melihat hasilnya."
