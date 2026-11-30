; LifeLine's own installer look (electron-builder includes this file).
; Deep navy pages with the timeline artwork, plain words, and no "for me / all users" question.
; Art: build/installerSidebar.bmp, build/installerHeader.bmp (drawn by tools/installer-art.cjs).

!macro brandColors
  !define MUI_BGCOLOR "1B1D3A"
  !define MUI_TEXTCOLOR "FFFFFF"
  !define MUI_INSTFILESPAGE_PROGRESSBAR "smooth"
  !define MUI_WELCOMEFINISHPAGE_BITMAP_STRETCH "FitControl"
  !define MUI_HEADERIMAGE_BITMAP_STRETCH "FitControl"
!macroend

; Always install for the current user (like 1.0.0), so updates stay in the same place.
!macro customInstallMode
  StrCpy $isForceCurrentInstall "1"
!macroend

!ifndef BUILD_UNINSTALLER
  !macro customWelcomePage
    !insertmacro brandColors
    !define MUI_WELCOMEPAGE_TITLE "Welcome to LifeLine"
    !define MUI_WELCOMEPAGE_TITLE_3LINES
    !define MUI_WELCOMEPAGE_TEXT "Your whole life, on one timeline.$\r$\n$\r$\nWhere you lived, who you loved, what you did and where you went, side by side.$\r$\n$\r$\nYour memories stay on this computer. Nothing is uploaded.$\r$\n$\r$\nClick Install to begin. It takes a few seconds."
    !define MUI_PAGE_CUSTOMFUNCTION_SHOW llWelcomeShow
    !insertmacro MUI_PAGE_WELCOME
  !macroend

  ; Same as electron-builder's own finish page, plus LifeLine's words and checkbox colours.
  !macro customFinishPage
    Function StartApp
      ${if} ${isUpdated}
        StrCpy $1 "--updated"
      ${else}
        StrCpy $1 ""
      ${endif}
      ${StdUtils.ExecShellAsUser} $0 "$launchLink" "open" "$1"
    FunctionEnd
    !define MUI_FINISHPAGE_RUN
    !define MUI_FINISHPAGE_RUN_FUNCTION "StartApp"
    !define MUI_FINISHPAGE_RUN_TEXT "Open LifeLine now"
    !define MUI_FINISHPAGE_TITLE "LifeLine is ready"
    !define MUI_FINISHPAGE_TEXT "Your timeline is waiting.$\r$\n$\r$\nStart with the places you've lived, then add the rest as it comes back to you. LifeLine keeps itself up to date."
    !define MUI_PAGE_CUSTOMFUNCTION_SHOW llFinishShow
    !insertmacro MUI_PAGE_FINISH

    ; Themed checkboxes ignore the page's text colour, so draw this one unthemed (white on navy).
    Function llFinishShow
      StrCpy $0 $mui.FinishPage.Run
      System::Call 'UXTHEME::SetWindowTheme(p r0, w " ", w " ")'
      SetCtlColors $mui.FinishPage.Run "FFFFFF" "1B1D3A"
    FunctionEnd
  !macroend

  Function llWelcomeShow
    GetDlgItem $0 $HWNDPARENT 1
    SendMessage $0 0x000C 0 "STR:Install" ; WM_SETTEXT
  FunctionEnd

!else
  !macro customUnWelcomePage
    !insertmacro brandColors
    !define MUI_WELCOMEPAGE_TITLE "Remove LifeLine"
    !define MUI_WELCOMEPAGE_TEXT "This removes the LifeLine app from this computer.$\r$\n$\r$\nYour memories and photos are kept, in %APPDATA%\LifeLine\data. Install LifeLine again and they will all be there."
    !insertmacro MUI_UNPAGE_WELCOME
  !macroend
!endif

!macro customHeader
  ShowInstDetails nevershow
  ShowUninstDetails nevershow
!macroend
