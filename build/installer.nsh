; 服务需求：REQ-058；对应功能：FEAT-045
; 文火安装器自定义行为：自选安装位置后自动追加标准英文项目名子目录。
; 自定义目录页：浏览选择 E:\ 或 E:\Apps 后，输入框立即显示并最终安装到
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

  ; 去掉末尾多余的 "\" 或 "/"（保留 "E:\"、"E:/" 这类盘符根目录）
  strip_loop:
    StrLen $1 $0
    StrCmp $1 3 check_suffix
    StrCmp $1 0 done
    StrCpy $2 $0 1 -1
    StrCmp $2 "\" strip_do
    StrCmp $2 "/" 0 check_suffix
  strip_do:
    StrCpy $0 $0 -1
    Goto strip_loop

  check_suffix:
    StrLen $1 $0
    StrLen $2 "${WENHUO_INSTALL_SUBDIR}"
    IntOp $3 $2 + 1
    StrCpy $4 $0 $3 -$3
    StrCmp $4 "\${WENHUO_INSTALL_SUBDIR}" done
    StrCmp $4 "/${WENHUO_INSTALL_SUBDIR}" done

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
  SendMessage $0 0x000C 0 "STR:选择文火要安装到的文件夹。"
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

  ${NSD_CreateGroupBox} 0 0 100% 80u "安装位置"
  Pop $0
  ${NSD_CreateLabel} 10u 16u 94% 24u "文火将安装到下面的文件夹。可直接输入路径，或点 [浏览...] 选择父目录，系统会自动追加 wenhuo-writer 子文件夹。"
  Pop $0
  ${NSD_CreateDirRequest} 10u 45u -82u 14u "$INSTDIR"
  Pop $WenhuoDirEdit
  ${NSD_OnChange} $WenhuoDirEdit WenhuoDirectoryChanged
  ${NSD_CreateBrowseButton} -68u 44u 58u 15u "浏览..."
  Pop $WenhuoDirBrowse
  ${NSD_OnClick} $WenhuoDirBrowse WenhuoDirectoryBrowse
  ${NSD_CreateLabel} 10u 65u 94% 11u "示例：选择 E:\Apps 后，将安装到 E:\Apps\wenhuo-writer。"
  Pop $0

  nsDialogs::Show
FunctionEnd

; 用户点击“浏览”：选完父目录后立即把追加了 wenhuo-writer 的完整路径显示在输入框。
; 浏览起点使用当前路径的父目录，避免目标目录尚未创建时选择框打不开。
Function WenhuoDirectoryBrowse
  Push $0
  Push $1
  Push $2
  Push $3
  Push $4

  ${NSD_GetText} $WenhuoDirEdit $0

  StrLen $1 $0
  StrLen $2 "${WENHUO_INSTALL_SUBDIR}"
  IntOp $3 $2 + 1
  IntCmp $1 $3 browse_suffix_ok browse_check_root browse_suffix_ok
  browse_suffix_ok:
  StrCpy $4 $0 $3 -$3
  StrCmp $4 "\${WENHUO_INSTALL_SUBDIR}" browse_strip_suffix
  StrCmp $4 "/${WENHUO_INSTALL_SUBDIR}" 0 browse_check_root
  browse_strip_suffix:
    StrLen $1 $0
    IntOp $1 $1 - $3
    StrCpy $0 $0 $1

  browse_check_root:
  ; 去掉子目录后若只剩盘符 "E:"，补成根目录 "E:\"。
  StrLen $1 $0
  StrCmp $1 2 0 browse_no_strip
  StrCpy $1 $0 1 1
  StrCmp $1 ":" 0 browse_no_strip
    StrCpy $0 "$0\"

  browse_no_strip:
  nsDialogs::SelectFolderDialog "选择父目录" "$0"
  Pop $1
  StrCmp $1 "error" browse_done
  StrCmp $1 "" browse_done

  Push $1
  Call WenhuoEnsureSubdir
  Pop $1
  StrCmp $1 "" browse_done
  StrCpy $WenhuoDirUpdating 1
  ${NSD_SetText} $WenhuoDirEdit "$1"
  StrCpy $WenhuoDirUpdating 0
  StrCpy $INSTDIR "$1"

  browse_done:
  Pop $4
  Pop $3
  Pop $2
  Pop $1
  Pop $0
FunctionEnd

; 用户手动输入时：只处理明确的盘符根目录（如 E:\ 或 E:/），避免打断正常逐字输入；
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
  StrCmp $2 "\" changed_root
  StrCmp $2 "/" 0 changed_pop
  changed_root:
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
  Pop $1
  StrCmp $1 "" leave_use_instdir
  StrCpy $INSTDIR "$1"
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