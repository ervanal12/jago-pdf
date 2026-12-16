@echo off
for %%E in (.pdf .jpg .jpeg .png) do reg delete "HKCU\Software\Classes\SystemFileAssociations\%%E\shell\JagoPDF" /f >nul 2>&1
powershell -NoProfile -Command "Remove-Item ([Environment]::GetFolderPath('SendTo')+'\Jago PDF - *.lnk') -ErrorAction SilentlyContinue"
for %%E in (.pdf .jpg .jpeg .png) do reg delete "HKCU\Software\Classes\SystemFileAssociations\%%E\shell\CetakinPDF" /f >nul 2>&1
powershell -NoProfile -Command "Remove-Item ([Environment]::GetFolderPath('SendTo')+'\Cetakin - *.lnk') -ErrorAction SilentlyContinue"
echo Menu klik kanan Jago PDF dihapus.
pause
