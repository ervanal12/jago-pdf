; Built with Clone Twist skill — dibuat oleh Ervan Alfian
; Syarat & Ketentuan (kotak centang Bahasa Indonesia), deteksi Update aplikasi,
; menu klik kanan Windows untuk PDF / JPG / PNG + "Kirim ke", dan thumbnail Windows Explorer.

!macro customHeader
  !include "nsDialogs.nsh"
  !define MUI_LICENSEPAGE_CHECKBOX
  !define MUI_LICENSEPAGE_CHECKBOX_TEXT "Saya menyetujui Syarat dan Ketentuan di atas"
  !define MUI_LICENSEPAGE_TEXT_TOP "Mohon baca Syarat dan Ketentuan penggunaan Jago PDF berikut ini sebelum melanjutkan."
  !define MUI_LICENSEPAGE_TEXT_BOTTOM "Centang kotak di bawah ini jika Anda menyetujui Syarat dan Ketentuan untuk melanjutkan pemasangan."
!macroend

!ifndef BUILD_UNINSTALLER
  Var KtUpdateDlg
  Var KtRadioUpdate
  Var KtRadioFresh
  Var KtOldDir
  Var KtOldVer

  !macro customWelcomePage
    Page custom KtUpdatePageCreate KtUpdatePageLeave

    Function KtUpdatePageCreate
      StrCpy $KtOldDir ""
      StrCpy $KtOldVer ""
      ReadRegStr $KtOldDir HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\${UNINSTALL_APP_KEY}" "InstallLocation"
      ${If} $KtOldDir != ""
        ReadRegStr $KtOldVer HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\${UNINSTALL_APP_KEY}" "DisplayVersion"
      ${Else}
        ReadRegStr $KtOldDir HKLM "Software\Microsoft\Windows\CurrentVersion\Uninstall\${UNINSTALL_APP_KEY}" "InstallLocation"
        ${If} $KtOldDir != ""
          ReadRegStr $KtOldVer HKLM "Software\Microsoft\Windows\CurrentVersion\Uninstall\${UNINSTALL_APP_KEY}" "DisplayVersion"
        ${EndIf}
      ${EndIf}

      ${If} $KtOldDir == ""
        Abort ; Belum pernah terpasang -> langsung ke Syarat & Ketentuan dan pemasangan biasa
      ${EndIf}

      !insertmacro MUI_HEADER_TEXT "Pembaruan Jago PDF" "Aplikasi Jago PDF sudah terpasang di komputer ini."
      nsDialogs::Create 1018
      Pop $KtUpdateDlg
      ${If} $KtUpdateDlg == error
        Abort
      ${EndIf}

      ${If} $KtOldVer != ""
        ${NSD_CreateLabel} 0 0 100% 28u "Jago PDF versi $KtOldVer terdeteksi sudah terpasang di komputer Anda. Pilih tindakan yang diinginkan sebelum melanjutkan ke Syarat dan Ketentuan:"
      ${Else}
        ${NSD_CreateLabel} 0 0 100% 28u "Jago PDF terdeteksi sudah terpasang di komputer Anda. Pilih tindakan yang diinginkan sebelum melanjutkan ke Syarat dan Ketentuan:"
      ${EndIf}
      Pop $0

      ${NSD_CreateRadioButton} 0 36u 100% 14u "Perbarui (Update) aplikasi ke versi ${VERSION} (Disarankan)"
      Pop $KtRadioUpdate
      ${NSD_SetState} $KtRadioUpdate ${BST_CHECKED}
      ${NSD_CreateLabel} 14u 51u 92% 20u "Memperbarui berkas aplikasi di folder pemasangan yang sudah ada tanpa menghapus pengaturan Anda."
      Pop $0

      ${NSD_CreateRadioButton} 0 78u 100% 14u "Pasang baru / pilih ulang folder pemasangan"
      Pop $KtRadioFresh
      ${NSD_CreateLabel} 14u 93u 92% 20u "Melanjutkan alur pemasangan biasa dan memilih lokasi folder pemasangan sendiri."
      Pop $0

      nsDialogs::Show
    FunctionEnd

    Function KtUpdatePageLeave
      ${NSD_GetState} $KtRadioUpdate $0
      ${If} $0 == ${BST_CHECKED}
      ${AndIf} $KtOldDir != ""
        StrCpy $INSTDIR "$KtOldDir"
      ${EndIf}
    FunctionEnd
  !macroend
!endif

!macro KtVerb EXT KEY LABEL CMD
  WriteRegStr SHCTX "Software\Classes\SystemFileAssociations\${EXT}\shell\JagoPDF\shell\${KEY}" "MUIVerb" "${LABEL}"
  WriteRegStr SHCTX "Software\Classes\SystemFileAssociations\${EXT}\shell\JagoPDF\shell\${KEY}\command" "" '"$INSTDIR\${APP_EXECUTABLE_FILENAME}" --cmd=${CMD} "%1"'
!macroend
!macro KtMenu EXT
  WriteRegStr SHCTX "Software\Classes\SystemFileAssociations\${EXT}\shell\JagoPDF" "MUIVerb" "Jago PDF"
  WriteRegStr SHCTX "Software\Classes\SystemFileAssociations\${EXT}\shell\JagoPDF" "SubCommands" ""
  WriteRegStr SHCTX "Software\Classes\SystemFileAssociations\${EXT}\shell\JagoPDF" "Icon" '"$INSTDIR\${APP_EXECUTABLE_FILENAME}"'
!macroend
!macro KtUnregProgId PROG
  ReadRegStr $0 SHCTX "Software\Classes\${PROG}\ShellEx\{E357FCCD-A995-4576-B01F-234630154E96}" ""
  ${If} $0 == "{8A4C6E21-5F9B-4D13-9C72-3E8A1F6B4D09}"
    DeleteRegKey SHCTX "Software\Classes\${PROG}\ShellEx\{E357FCCD-A995-4576-B01F-234630154E96}"
  ${EndIf}
!macroend
!macro customInstall
  ; bersihkan menu versi lama (nama "Cetakin") bila pernah terpasang
  DeleteRegKey SHCTX "Software\Classes\SystemFileAssociations\.pdf\shell\CetakinPDF"
  DeleteRegKey SHCTX "Software\Classes\SystemFileAssociations\.jpg\shell\CetakinPDF"
  DeleteRegKey SHCTX "Software\Classes\SystemFileAssociations\.jpeg\shell\CetakinPDF"
  DeleteRegKey SHCTX "Software\Classes\SystemFileAssociations\.png\shell\CetakinPDF"
  Delete "$SENDTO\Cetakin - Gabungkan jadi PDF.lnk"
  Delete "$SENDTO\Cetakin - Gambar ke PDF.lnk"
  Delete "$SENDTO\Cetakin - Kompres PDF.lnk"
  !insertmacro KtMenu ".pdf"
  !insertmacro KtVerb ".pdf" "1merge" "Gabungkan jadi satu PDF" "merge"
  !insertmacro KtVerb ".pdf" "2compress" "Kompres PDF" "compress"
  !insertmacro KtVerb ".pdf" "3open" "Buka dengan Jago PDF" "open"
  !insertmacro KtMenu ".jpg"
  !insertmacro KtVerb ".jpg" "1merge" "Gabungkan jadi satu PDF" "merge"
  !insertmacro KtVerb ".jpg" "2convert" "Ubah ke PDF" "convert"
  !insertmacro KtMenu ".jpeg"
  !insertmacro KtVerb ".jpeg" "1merge" "Gabungkan jadi satu PDF" "merge"
  !insertmacro KtVerb ".jpeg" "2convert" "Ubah ke PDF" "convert"
  !insertmacro KtMenu ".png"
  !insertmacro KtVerb ".png" "1merge" "Gabungkan jadi satu PDF" "merge"
  !insertmacro KtVerb ".png" "2convert" "Ubah ke PDF" "convert"
  CreateShortCut "$SENDTO\Jago PDF - Gabungkan jadi PDF.lnk" "$INSTDIR\${APP_EXECUTABLE_FILENAME}" "--cmd=merge"
  CreateShortCut "$SENDTO\Jago PDF - Gambar ke PDF.lnk" "$INSTDIR\${APP_EXECUTABLE_FILENAME}" "--cmd=convert"
  CreateShortCut "$SENDTO\Jago PDF - Kompres PDF.lnk" "$INSTDIR\${APP_EXECUTABLE_FILENAME}" "--cmd=compress"
  ; Daftarkan ekstensi pratinjau thumbnail halaman 1 PDF di Windows Explorer
  ; Ubah path Windows menjadi CodeBase file:/// (\ -> /, spasi tetap spasi biasa sesuai format regasm/mscoree)
  StrCpy $0 "$INSTDIR\resources\win-thumb\JagoPdfThumb.dll"
  StrCpy $1 ""
  StrLen $2 $0
  StrCpy $3 0
  ${While} $3 < $2
    StrCpy $4 $0 1 $3
    ${If} $4 == "\"
      StrCpy $1 "$1/"
    ${Else}
      StrCpy $1 "$1$4"
    ${EndIf}
    IntOp $3 $3 + 1
  ${EndWhile}
  StrCpy $1 "file:///$1"

  WriteRegStr SHCTX "Software\Classes\CLSID\{8A4C6E21-5F9B-4D13-9C72-3E8A1F6B4D09}" "" "Jago PDF Thumbnail Provider"
  ; Gunakan isolasi proses resmi Windows (dllhost.exe / COM Surrogate) agar aman dan tidak mengunci DLL saat pembaruan
  DeleteRegValue SHCTX "Software\Classes\CLSID\{8A4C6E21-5F9B-4D13-9C72-3E8A1F6B4D09}" "DisableProcessIsolation"
  DeleteRegValue HKCU "Software\Classes\CLSID\{8A4C6E21-5F9B-4D13-9C72-3E8A1F6B4D09}" "DisableProcessIsolation"
  WriteRegStr SHCTX "Software\Microsoft\Windows\CurrentVersion\Shell Extensions\Approved" "{8A4C6E21-5F9B-4D13-9C72-3E8A1F6B4D09}" "Jago PDF Thumbnail Provider"
  WriteRegDWORD HKCU "Software\Microsoft\Windows\CurrentVersion\Explorer\Advanced" "IconsOnly" 0
  WriteRegStr SHCTX "Software\Classes\CLSID\{8A4C6E21-5F9B-4D13-9C72-3E8A1F6B4D09}\InprocServer32" "" "mscoree.dll"
  WriteRegStr SHCTX "Software\Classes\CLSID\{8A4C6E21-5F9B-4D13-9C72-3E8A1F6B4D09}\InprocServer32" "ThreadingModel" "Both"
  WriteRegStr SHCTX "Software\Classes\CLSID\{8A4C6E21-5F9B-4D13-9C72-3E8A1F6B4D09}\InprocServer32" "Class" "JagoPdfThumb.PdfThumbnailProvider"
  WriteRegStr SHCTX "Software\Classes\CLSID\{8A4C6E21-5F9B-4D13-9C72-3E8A1F6B4D09}\InprocServer32" "Assembly" "JagoPdfThumb, Version=1.0.0.0, Culture=neutral, PublicKeyToken=null"
  WriteRegStr SHCTX "Software\Classes\CLSID\{8A4C6E21-5F9B-4D13-9C72-3E8A1F6B4D09}\InprocServer32" "RuntimeVersion" "v4.0.30319"
  WriteRegStr SHCTX "Software\Classes\CLSID\{8A4C6E21-5F9B-4D13-9C72-3E8A1F6B4D09}\InprocServer32" "CodeBase" "$1"
  WriteRegStr SHCTX "Software\Classes\CLSID\{8A4C6E21-5F9B-4D13-9C72-3E8A1F6B4D09}\InprocServer32\1.0.0.0" "Class" "JagoPdfThumb.PdfThumbnailProvider"
  WriteRegStr SHCTX "Software\Classes\CLSID\{8A4C6E21-5F9B-4D13-9C72-3E8A1F6B4D09}\InprocServer32\1.0.0.0" "Assembly" "JagoPdfThumb, Version=1.0.0.0, Culture=neutral, PublicKeyToken=null"
  WriteRegStr SHCTX "Software\Classes\CLSID\{8A4C6E21-5F9B-4D13-9C72-3E8A1F6B4D09}\InprocServer32\1.0.0.0" "RuntimeVersion" "v4.0.30319"
  WriteRegStr SHCTX "Software\Classes\CLSID\{8A4C6E21-5F9B-4D13-9C72-3E8A1F6B4D09}\InprocServer32\1.0.0.0" "CodeBase" "$1"
  ; Hapus tanda blokir Mark of the Web (Zone.Identifier) pada DLL bila ada
  Delete "$INSTDIR\resources\win-thumb\JagoPdfThumb.dll:Zone.Identifier"
  ; Daftarkan di semua jalur ShellEx .pdf (termasuk ProgID dan SystemFileAssociations)
  WriteRegStr SHCTX "Software\Classes\.pdf\ShellEx\{E357FCCD-A995-4576-B01F-234630154E96}" "" "{8A4C6E21-5F9B-4D13-9C72-3E8A1F6B4D09}"
  WriteRegStr SHCTX "Software\Classes\SystemFileAssociations\.pdf\ShellEx\{E357FCCD-A995-4576-B01F-234630154E96}" "" "{8A4C6E21-5F9B-4D13-9C72-3E8A1F6B4D09}"
  WriteRegStr SHCTX "Software\Classes\${APP_ID}\ShellEx\{E357FCCD-A995-4576-B01F-234630154E96}" "" "{8A4C6E21-5F9B-4D13-9C72-3E8A1F6B4D09}"
  WriteRegStr SHCTX "Software\Classes\Dokumen PDF\ShellEx\{E357FCCD-A995-4576-B01F-234630154E96}" "" "{8A4C6E21-5F9B-4D13-9C72-3E8A1F6B4D09}"
  WriteRegStr SHCTX "Software\Classes\Applications\${APP_EXECUTABLE_FILENAME}\ShellEx\{E357FCCD-A995-4576-B01F-234630154E96}" "" "{8A4C6E21-5F9B-4D13-9C72-3E8A1F6B4D09}"
  WriteRegStr SHCTX "Software\Classes\.pdf" "TypeOverlay" ""
  WriteRegStr SHCTX "Software\Classes\${APP_ID}" "TypeOverlay" ""
  WriteRegStr SHCTX "Software\Classes\Dokumen PDF" "TypeOverlay" ""
  ; Daftarkan juga ke ProgId UserChoice aktif, default HKLM .pdf, dan ProgID aplikasi PDF umum
  ReadRegStr $5 HKCU "Software\Microsoft\Windows\CurrentVersion\Explorer\FileExts\.pdf\UserChoice" "ProgId"
  ${If} $5 != ""
    WriteRegStr SHCTX "Software\Classes\$5\ShellEx\{E357FCCD-A995-4576-B01F-234630154E96}" "" "{8A4C6E21-5F9B-4D13-9C72-3E8A1F6B4D09}"
    WriteRegStr SHCTX "Software\Classes\$5" "TypeOverlay" ""
  ${EndIf}
  ReadRegStr $6 HKLM "Software\Classes\.pdf" ""
  ${If} $6 != ""
    WriteRegStr SHCTX "Software\Classes\$6\ShellEx\{E357FCCD-A995-4576-B01F-234630154E96}" "" "{8A4C6E21-5F9B-4D13-9C72-3E8A1F6B4D09}"
    WriteRegStr SHCTX "Software\Classes\$6" "TypeOverlay" ""
  ${EndIf}
  WriteRegStr SHCTX "Software\Classes\MSEdgePDF\ShellEx\{E357FCCD-A995-4576-B01F-234630154E96}" "" "{8A4C6E21-5F9B-4D13-9C72-3E8A1F6B4D09}"
  WriteRegStr SHCTX "Software\Classes\MSEdgePDF" "TypeOverlay" ""
  WriteRegStr SHCTX "Software\Classes\ChromePDF\ShellEx\{E357FCCD-A995-4576-B01F-234630154E96}" "" "{8A4C6E21-5F9B-4D13-9C72-3E8A1F6B4D09}"
  WriteRegStr SHCTX "Software\Classes\ChromePDF" "TypeOverlay" ""
  WriteRegStr SHCTX "Software\Classes\AcroExch.Document.DC\ShellEx\{E357FCCD-A995-4576-B01F-234630154E96}" "" "{8A4C6E21-5F9B-4D13-9C72-3E8A1F6B4D09}"
  WriteRegStr SHCTX "Software\Classes\AcroExch.Document.DC" "TypeOverlay" ""
  WriteRegStr SHCTX "Software\Classes\AcroExch.Document\ShellEx\{E357FCCD-A995-4576-B01F-234630154E96}" "" "{8A4C6E21-5F9B-4D13-9C72-3E8A1F6B4D09}"
  WriteRegStr SHCTX "Software\Classes\AcroExch.Document" "TypeOverlay" ""
  ; Jalankan install.ps1 secara senyap untuk memindai seluruh OpenWithProgids dan menguras cache thumbnail resmi Windows
  ${If} ${FileExists} "$SYSDIR\WindowsPowerShell\v1.0\powershell.exe"
    nsExec::Exec '"$SYSDIR\WindowsPowerShell\v1.0\powershell.exe" -NoProfile -NonInteractive -ExecutionPolicy Bypass -WindowStyle Hidden -File "$INSTDIR\resources\win-thumb\install.ps1" -DllPath "$INSTDIR\resources\win-thumb\JagoPdfThumb.dll"'
    Pop $0
  ${EndIf}
  ; Bersihkan berkas cache thumbnail lama yang tidak terkunci (tanpa menghentikan Explorer)
  Delete "$LOCALAPPDATA\Microsoft\Windows\Explorer\thumbcache_*.db"
  System::Call 'shell32.dll::SHChangeNotify(i 0x08000000, i 0, p 0, p 0)'
  ${If} ${FileExists} "$SYSDIR\ie4uinit.exe"
    Exec '"$SYSDIR\ie4uinit.exe" -ClearIconCache'
    Exec '"$SYSDIR\ie4uinit.exe" -show'
  ${EndIf}
!macroend
!macro customUnInstall
  DeleteRegKey SHCTX "Software\Classes\SystemFileAssociations\.pdf\shell\CetakinPDF"
  DeleteRegKey SHCTX "Software\Classes\SystemFileAssociations\.jpg\shell\CetakinPDF"
  DeleteRegKey SHCTX "Software\Classes\SystemFileAssociations\.jpeg\shell\CetakinPDF"
  DeleteRegKey SHCTX "Software\Classes\SystemFileAssociations\.png\shell\CetakinPDF"
  Delete "$SENDTO\Cetakin - Gabungkan jadi PDF.lnk"
  Delete "$SENDTO\Cetakin - Gambar ke PDF.lnk"
  Delete "$SENDTO\Cetakin - Kompres PDF.lnk"
  DeleteRegKey SHCTX "Software\Classes\SystemFileAssociations\.pdf\shell\JagoPDF"
  DeleteRegKey SHCTX "Software\Classes\SystemFileAssociations\.jpg\shell\JagoPDF"
  DeleteRegKey SHCTX "Software\Classes\SystemFileAssociations\.jpeg\shell\JagoPDF"
  DeleteRegKey SHCTX "Software\Classes\SystemFileAssociations\.png\shell\JagoPDF"
  Delete "$SENDTO\Jago PDF - Gabungkan jadi PDF.lnk"
  Delete "$SENDTO\Jago PDF - Gambar ke PDF.lnk"
  Delete "$SENDTO\Jago PDF - Kompres PDF.lnk"
  DeleteRegKey SHCTX "Software\Classes\CLSID\{8A4C6E21-5F9B-4D13-9C72-3E8A1F6B4D09}"
  DeleteRegValue SHCTX "Software\Microsoft\Windows\CurrentVersion\Shell Extensions\Approved" "{8A4C6E21-5F9B-4D13-9C72-3E8A1F6B4D09}"
  DeleteRegKey SHCTX "Software\Classes\.pdf\ShellEx\{E357FCCD-A995-4576-B01F-234630154E96}"
  DeleteRegKey SHCTX "Software\Classes\SystemFileAssociations\.pdf\ShellEx\{E357FCCD-A995-4576-B01F-234630154E96}"
  DeleteRegKey SHCTX "Software\Classes\${APP_ID}\ShellEx\{E357FCCD-A995-4576-B01F-234630154E96}"
  DeleteRegKey SHCTX "Software\Classes\Dokumen PDF\ShellEx\{E357FCCD-A995-4576-B01F-234630154E96}"
  DeleteRegKey SHCTX "Software\Classes\Applications\${APP_EXECUTABLE_FILENAME}\ShellEx\{E357FCCD-A995-4576-B01F-234630154E96}"
  !insertmacro KtUnregProgId "MSEdgePDF"
  !insertmacro KtUnregProgId "ChromePDF"
  !insertmacro KtUnregProgId "AcroExch.Document.DC"
  !insertmacro KtUnregProgId "AcroExch.Document"
  DeleteRegValue SHCTX "Software\Classes\.pdf" "TypeOverlay"
  DeleteRegValue SHCTX "Software\Classes\${APP_ID}" "TypeOverlay"
  DeleteRegValue SHCTX "Software\Classes\Dokumen PDF" "TypeOverlay"
  System::Call 'shell32.dll::SHChangeNotify(i 0x08000000, i 0, p 0, p 0)'
!macroend
