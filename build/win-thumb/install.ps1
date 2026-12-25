# Pasang pratinjau thumbnail PDF Jago PDF di Windows Explorer (per-pengguna, tanpa butuh hak Admin).
param([string]$DllPath = (Join-Path (Split-Path -Parent $MyInvocation.MyCommand.Path) 'JagoPdfThumb.dll'))
$ErrorActionPreference = 'Stop'
$dir = Split-Path -Parent $MyInvocation.MyCommand.Path
if (-not (Test-Path $DllPath)) {
  & (Join-Path $dir 'build.ps1')
}
$DllPath = (Resolve-Path $DllPath).Path
$clsid = '{8A4C6E21-5F9B-4D13-9C72-3E8A1F6B4D09}'
$thumbGuid = '{E357FCCD-A995-4576-B01F-234630154E96}'
$codeBase = 'file:///' + ($DllPath -replace '\\', '/')
$asmName = 'JagoPdfThumb, Version=1.0.0.0, Culture=neutral, PublicKeyToken=null'

$clsidKey = "HKCU:\Software\Classes\CLSID\$clsid"
$inprocKey = "$clsidKey\InprocServer32"
$verKey = "$inprocKey\1.0.0.0"
New-Item -Path $verKey -Force | Out-Null
Set-ItemProperty -Path $clsidKey -Name '(Default)' -Value 'Jago PDF Thumbnail Provider'
Set-ItemProperty -Path $clsidKey -Name 'DisableProcessIsolation' -Value 1 -Type DWord
foreach ($k in @($inprocKey, $verKey)) {
  Set-ItemProperty -Path $k -Name 'Class' -Value 'JagoPdfThumb.PdfThumbnailProvider'
  Set-ItemProperty -Path $k -Name 'Assembly' -Value $asmName
  Set-ItemProperty -Path $k -Name 'RuntimeVersion' -Value 'v4.0.30319'
  Set-ItemProperty -Path $k -Name 'CodeBase' -Value $codeBase
}
Set-ItemProperty -Path $inprocKey -Name '(Default)' -Value 'mscoree.dll'
Set-ItemProperty -Path $inprocKey -Name 'ThreadingModel' -Value 'Both'

# Daftarkan di semua jalur ShellEx .pdf agar tetap aktif walau default app/ProgID berbeda
$targets = @(
  'HKCU:\Software\Classes\.pdf',
  'HKCU:\Software\Classes\SystemFileAssociations\.pdf',
  'HKCU:\Software\Classes\id.jago.pdf',
  'HKCU:\Software\Classes\Dokumen PDF',
  'HKCU:\Software\Classes\Applications\Jago PDF.exe'
)
foreach ($t in $targets) {
  $shKey = "$t\ShellEx\$thumbGuid"
  New-Item -Path $shKey -Force | Out-Null
  Set-ItemProperty -Path $shKey -Name '(Default)' -Value $clsid
}
Set-ItemProperty -Path 'HKCU:\Software\Classes\.pdf' -Name 'TypeOverlay' -Value ''
Set-ItemProperty -Path 'HKCU:\Software\Classes\id.jago.pdf' -Name 'TypeOverlay' -Value ''
Set-ItemProperty -Path 'HKCU:\Software\Classes\Dokumen PDF' -Name 'TypeOverlay' -Value ''

# Beri tahu Windows Explorer agar menyegarkan tampilan ikon & thumbnail
Add-Type -TypeDefinition 'using System; using System.Runtime.InteropServices; public class ShNotify { [DllImport("shell32.dll")] public static extern void SHChangeNotify(int e, uint f, IntPtr a, IntPtr b); }'
[ShNotify]::SHChangeNotify(0x08000000, 0x0000, [IntPtr]::Zero, [IntPtr]::Zero)
$ie4 = Join-Path $env:WINDIR 'System32\ie4uinit.exe'
if (Test-Path $ie4) {
  Start-Process -FilePath $ie4 -ArgumentList '-ClearIconCache' -WindowStyle Hidden -ErrorAction SilentlyContinue
  Start-Process -FilePath $ie4 -ArgumentList '-show' -WindowStyle Hidden -ErrorAction SilentlyContinue
}
Write-Host "Pratinjau thumbnail Jago PDF berhasil dipasang ($codeBase)."
Write-Host "Buka folder berisi PDF di Windows Explorer (tampilan Ikon Besar / Ekstra Besar) untuk melihat hasilnya."
