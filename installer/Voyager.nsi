Unicode true
RequestExecutionLevel user
SetCompressor /SOLID zlib
!include "MUI2.nsh"
!include "x64.nsh"
!include "LogicLib.nsh"
!define KEY "Software\Microsoft\Windows\CurrentVersion\Uninstall\VoyagerSpace"
!define APP "Voyager Space"
!define MUI_ICON "${APP_ICON}"
!define MUI_UNICON "${APP_ICON}"
Name "${APP}"
OutFile "${ARTIFACT}"
InstallDir "$LOCALAPPDATA\Programs\${APP}"
VIProductVersion "${APP_VERSION}.0"
VIAddVersionKey "ProductName" "${APP}"
VIAddVersionKey "FileDescription" "${APP} Setup"
VIAddVersionKey "FileVersion" "${APP_VERSION}"
VIAddVersionKey "LegalCopyright" "Voyager Space contributors"

!insertmacro MUI_PAGE_WELCOME
Var PreviousDir
!define MUI_PAGE_CUSTOMFUNCTION_PRE DirectoryPage
!define MUI_PAGE_CUSTOMFUNCTION_LEAVE CheckDir
!insertmacro MUI_PAGE_DIRECTORY
!insertmacro MUI_PAGE_INSTFILES
!define MUI_FINISHPAGE_RUN "$INSTDIR\${APP}.exe"
!define MUI_FINISHPAGE_RUN_NOTCHECKED
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "English"
!insertmacro MUI_LANGUAGE "Indonesian"

LangString NotEmpty ${LANG_ENGLISH} "Choose an empty folder for Voyager Space."
LangString NotEmpty ${LANG_INDONESIAN} "Pilih folder kosong untuk Voyager Space."
LangString CloseApp ${LANG_ENGLISH} "Close Voyager Space and try again."
LangString CloseApp ${LANG_INDONESIAN} "Tutup Voyager Space dan coba lagi."

Function .onInit
  SetRegView 64
  SetShellVarContext current
  ${IfNot} ${RunningX64}
    MessageBox MB_OK|MB_ICONSTOP "Windows x64 required." /SD IDOK
    Abort
  ${EndIf}
  ReadRegStr $PreviousDir HKCU "${KEY}" "InstallLocation"
  ${If} $PreviousDir != ""
  ${AndIf} ${FileExists} "$PreviousDir\${APP}.exe"
  ${AndIf} ${FileExists} "$PreviousDir\resources\app\package.json"
  ${AndIf} ${FileExists} "$PreviousDir\Uninstall.exe"
    StrCpy $INSTDIR $PreviousDir
  ${Else}
    StrCpy $PreviousDir ""
  ${EndIf}
FunctionEnd

Function DirectoryPage
  ${If} $PreviousDir != ""
    Abort
  ${EndIf}
FunctionEnd

Function CheckDir
  ClearErrors
  FindFirst $0 $1 "$INSTDIR\*.*"
  IfErrors done
  loop:
    StrCmp $1 "." next
    StrCmp $1 ".." next
    FindClose $0
    MessageBox MB_OK|MB_ICONEXCLAMATION "$(NotEmpty)" /SD IDOK
    Abort
  next:
    FindNext $0 $1
    IfErrors 0 loop
  FindClose $0
  done:
FunctionEnd

Section "Voyager Space"
  ${If} $PreviousDir != ""
    StrCpy $INSTDIR $PreviousDir
    retry:
    ClearErrors
    FileOpen $0 "$INSTDIR\${APP}.exe" a
    ${If} ${Errors}
      MessageBox MB_RETRYCANCEL|MB_ICONEXCLAMATION "$(CloseApp)" /SD IDCANCEL IDRETRY retry
      Abort
    ${EndIf}
    FileClose $0
  ${Else}
    Call CheckDir
  ${EndIf}
  SetOverwrite on
  SetOutPath "$INSTDIR"
  File /r "${PAYLOAD}\*"
  WriteUninstaller "$INSTDIR\Uninstall.exe"
  CreateShortcut "$SMPROGRAMS\${APP}.lnk" "$INSTDIR\${APP}.exe"
  WriteRegStr HKCU "${KEY}" "DisplayName" "${APP}"
  WriteRegStr HKCU "${KEY}" "DisplayVersion" "${APP_VERSION}"
  WriteRegStr HKCU "${KEY}" "Publisher" "YogurtGen"
  WriteRegStr HKCU "${KEY}" "InstallLocation" "$INSTDIR"
  WriteRegStr HKCU "${KEY}" "DisplayIcon" "$INSTDIR\${APP}.exe"
  WriteRegStr HKCU "${KEY}" "UninstallString" '"$INSTDIR\Uninstall.exe"'
  WriteRegStr HKCU "${KEY}" "QuietUninstallString" '"$INSTDIR\Uninstall.exe" /S'
  WriteRegDWORD HKCU "${KEY}" "EstimatedSize" ${SIZE_KB}
  WriteRegDWORD HKCU "${KEY}" "NoModify" 1
  WriteRegDWORD HKCU "${KEY}" "NoRepair" 1
SectionEnd

Section "Uninstall"
  SetRegView 64
  SetShellVarContext current
  ReadRegStr $0 HKCU "${KEY}" "InstallLocation"
  ${If} $0 != $INSTDIR
    Abort
  ${EndIf}
  ClearErrors
  Delete "$INSTDIR\${APP}.exe"
  ${If} ${Errors}
    MessageBox MB_OK|MB_ICONEXCLAMATION "$(CloseApp)" /SD IDOK
    Abort
  ${EndIf}
  !include "${REMOVE_LIST}"
  Delete "$SMPROGRAMS\${APP}.lnk"
  DeleteRegKey HKCU "${KEY}"
  Delete "$INSTDIR\Uninstall.exe"
  RMDir "$INSTDIR"
SectionEnd
