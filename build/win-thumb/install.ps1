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

$clsidKey = "HKCU:\Software\Classes\CLSID\$clsid"
$inprocKey = "$clsidKey\InprocServer32"
New-Item -Path $inprocKey -Force | Out-Null
Set-ItemProperty -Path $clsidKey -Name '(Default)' -Value 'Jago PDF Thumbnail Provider'
Set-ItemProperty -Path $clsidKey -Name 'DisableProcessIsolation' -Value 0 -Type DWord
Set-ItemProperty -Path $inprocKey -Name '(Default)' -Value 'mscoree.dll'
Set-ItemProperty -Path $inprocKey -Name 'ThreadingModel' -Value 'Both'
Set-ItemProperty -Path $inprocKey -Name 'Class' -Value 'JagoPdfThumb.PdfThumbnailProvider'
Set-ItemProperty -Path $inprocKey -Name 'Assembly' -Value 'JagoPdfThumb, Version=0.0.0.0, Culture=neutral, PublicKeyToken=null'
Set-ItemProperty -Path $inprocKey -Name 'RuntimeVersion' -Value 'v4.0.30319'
Set-ItemProperty -Path $inprocKey -Name 'CodeBase' -Value $codeBase

# Daftarkan untuk berkas .pdf dan hilangkan overlay ganda (logo sudah ada di thumbnail)
$pdfThumbKey = "HKCU:\Software\Classes\.pdf\ShellEx\$thumbGuid"
New-Item -Path $pdfThumbKey -Force | Out-Null
Set-ItemProperty -Path $pdfThumbKey -Name '(Default)' -Value $clsid
Set-ItemProperty -Path "HKCU:\Software\Classes\.pdf" -Name 'TypeOverlay' -Value ''

# Beri tahu Windows Explorer agar menyegarkan tampilan ikon & thumbnail
Add-Type -TypeDefinition 'using System; using System.Runtime.InteropServices; public class ShNotify { [DllImport("shell32.dll")] public static extern void SHChangeNotify(int e, uint f, IntPtr a, IntPtr b); }'
[ShNotify]::SHChangeNotify(0x08000000, 0x0000, [IntPtr]::Zero, [IntPtr]::Zero)
Write-Host "Pratinjau thumbnail Jago PDF berhasil dipasang ($DllPath)."
Write-Host "Buka folder berisi PDF di Windows Explorer (tampilan Ikon Besar / Ekstra Besar) untuk melihat hasilnya."
