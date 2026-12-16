; 文火安装器自定义行为：自选安装位置后自动追加标准英文项目名子目录
; 目录页浏览选择 E:\ 或 E:\Apps 后，输入框立即显示并最终安装到
; E:\wenhuo-writer 或 E:\Apps\wenhuo-writer；已位于 wenhuo-writer 目录时不重复追加。
!ifndef BUILD_UNINSTALLER

!include "nsDialogs.nsh"

!define WENHUO_INSTALL_SUBDIR "wenhuo-writer"

; 用自定义 nsDialogs 目录页替换 MUI 默认目录页，才能在选择后即时刷新输入框。
!ifdef allowToChangeInstallationDirectory
  !undef allowToChangeInstallationDirectory
!endif

Var /GLOBAL WenhuoDirEdit
Var /GLOBAL WenhuoDirBrowse
Var /GLOBAL WenhuoDirUpdating

; 输入：栈顶为待规范化的目录；输出：栈顶为追加 wenhuo-writer 子目录后的目录。
; 内部使用 $0–$4，调用方需自行压栈保护。
Function WenhuoEnsureSubdir
  Exch $0
  StrCmp $0 "" done

  ; 去掉末尾多余的 "\"（保留 "E:\" 这类盘符根目录）
  strip_loop:
    StrLen $1 $0
    StrCmp $1 3 check_suffix
    StrCpy $2 $0 1 -1
    StrCmp $2 "\" 0 check_suffix
    StrCpy $0 $0 -1
    Goto strip_loop

  check_suffix:
    StrLen $1 $0
    StrLen $2 "${WENHUO_INSTALL_SUBDIR}"
    IntOp $3 $2 + 1
    StrCpy $4 $0 $3 -$3
    StrCmp $4 "\${WENHUO_INSTALL_SUBDIR}" done

    StrCpy $2 $0 1 -1
    StrCmp $2 "\" append_direct
    StrCmp $2 "/" append_direct
    StrCpy $0 "$0\${WENHUO_INSTALL_SUBDIR}"
    Goto done

  append_direct:
    StrCpy $0 "$0${WENHUO_INSTALL_SUBDIR}"

  done:
  Exch $0
FunctionEnd

Function WenhuoDirectoryCreate
  Push $0
  ; 自定义页运行在 MUI2 之后，此处按 MUI 页眉控件 ID 写入标题与副标题
  ; （include 时 MUI_HEADER_TEXT 宏尚未定义，不能直接调用该宏）。
  GetDlgItem $0 $HWNDPARENT 1037
  StrCmp $0 0 header_done
  SendMessage $0 0x000C 0 "STR:选择安装位置"
  GetDlgItem $0 $HWNDPARENT 1038
  SendMessage $0 0x000C 0 "STR:选择 文火 要安装到的文件夹。"
  header_done:
  Pop $0

  nsDialogs::Create 1018
  Pop $0
  StrCmp $0 error 0 +2
    Abort

  ; 进入页面先规范化初始安装路径，让框内直接显示完整目标目录。
  Push $INSTDIR
  Call WenhuoEnsureSubdir
  Pop $INSTDIR

  ${NSD_CreateGroupBox} 0 0 100% 62u "目标文件夹"
  Pop $0
  ${NSD_CreateLabel} 10u 15u 94% 26u "Setup 将安装 文火 到下列文件夹。要以不同文件夹安装，单击 [浏览] 并选择其他文件夹；选定父目录后会自动在末尾创建 wenhuo-writer 子文件夹。"
  Pop $0
  ${NSD_CreateDirRequest} 10u 44u -28u 14u "$INSTDIR"
  Pop $WenhuoDirEdit
  ${NSD_OnChange} $WenhuoDirEdit WenhuoDirectoryChanged
  ${NSD_CreateBrowseButton} -16u 43u 12u 15u "浏览..."
  Pop $WenhuoDirBrowse
  ${NSD_OnClick} $WenhuoDirBrowse WenhuoDirectoryBrowse

  nsDialogs::Show
FunctionEnd

; 用户点击“浏览”：选完父目录后立即把追加了 wenhuo-writer 的完整路径显示在输入框。
Function WenhuoDirectoryBrowse
  Push $0
  Push $1
  Push $2
  Push $3
  Push $4

  ${NSD_GetText} $WenhuoDirEdit $0
  nsDialogs::SelectFolderDialog "选择安装位置" "$0"
  Pop $1
  StrCmp $1 "error" browse_done
  StrCmp $1 "" browse_done

  Push $1
  Call WenhuoEnsureSubdir
  Pop $1
  StrCpy $WenhuoDirUpdating 1
  ${NSD_SetText} $WenhuoDirEdit "$1"
  StrCpy $WenhuoDirUpdating 0

  browse_done:
  Pop $4
  Pop $3
  Pop $2
  Pop $1
  Pop $0
FunctionEnd

; 用户手动输入时：只处理明确的盘符根目录（如 E:\），避免打断正常逐字输入；
; 其它手动路径在点击下一步离开页面时统一规范化。
Function WenhuoDirectoryChanged
  StrCmp $WenhuoDirUpdating 1 changed_done
  Push $0
  Push $1
  Push $2
  Push $3
  Push $4
  ${NSD_GetText} $WenhuoDirEdit $0
  StrLen $1 $0
  StrCmp $1 3 0 changed_pop
  StrCpy $2 $0 1 -1
  StrCmp $2 "\" 0 changed_pop
  Push $0
  Call WenhuoEnsureSubdir
  Pop $1
  StrCmp $0 $1 changed_pop
  StrCpy $WenhuoDirUpdating 1
  ${NSD_SetText} $WenhuoDirEdit "$1"
  StrCpy $WenhuoDirUpdating 0
  changed_pop:
  Pop $4
  Pop $3
  Pop $2
  Pop $1
  Pop $0
  changed_done:
FunctionEnd

Function WenhuoDirectoryLeave
  Push $0
  Push $1
  Push $2
  Push $3
  Push $4

  StrCmp $WenhuoDirEdit 0 leave_done
  ${NSD_GetText} $WenhuoDirEdit $0
  StrCmp $0 "" leave_use_instdir
  Push $0
  Call WenhuoEnsureSubdir
  Pop $INSTDIR
  Goto leave_done

  leave_use_instdir:
  StrCmp $INSTDIR "" leave_done
  Push $INSTDIR
  Call WenhuoEnsureSubdir
  Pop $INSTDIR

  leave_done:
  StrCpy $WenhuoDirEdit 0
  StrCpy $WenhuoDirBrowse 0
  StrCpy $WenhuoDirUpdating 0
  Pop $4
  Pop $3
  Pop $2
  Pop $1
  Pop $0
FunctionEnd

; 在静默安装或任何非页面路径下，安装开始前再兜底规范化一次 $INSTDIR。
Function instFilesPre
  Push $0
  Push $1
  Push $2
  Push $3
  Push $4
  StrCmp $INSTDIR "" instfiles_done
  Push $INSTDIR
  Call WenhuoEnsureSubdir
  Pop $INSTDIR
  instfiles_done:
  Pop $4
  Pop $3
  Pop $2
  Pop $1
  Pop $0
FunctionEnd

!macro customPageAfterChangeDir
  Page custom WenhuoDirectoryCreate WenhuoDirectoryLeave
  !define MUI_PAGE_CUSTOMFUNCTION_PRE instFilesPre
!macroend

!endif