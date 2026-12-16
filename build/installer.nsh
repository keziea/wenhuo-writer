; 文火安装器自定义行为：自选安装位置后自动追加标准英文项目名子目录
; 安装向导的目录页选择 E:\ 或 E:\Apps 时，最终安装目录统一为
; E:\wenhuo-writer 或 E:\Apps\wenhuo-writer；已位于 wenhuo-writer 目录时不重复追加。
!ifndef BUILD_UNINSTALLER

!define WENHUO_INSTALL_SUBDIR "wenhuo-writer"

; 目录页点击“安装/下一步”时触发：此时 NSIS 已把输入框中的路径写入 $INSTDIR，
; 直接规范化 $INSTDIR 并同步写回目录输入框（控件 1019），避免读取控件文本失败导致路径丢失。
!define MUI_PAGE_CUSTOMFUNCTION_LEAVE WenhuoDirectoryLeave

; 输入：栈顶为待规范化的目录；输出：栈顶为追加 wenhuo-writer 子目录后的目录。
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

Function WenhuoDirectoryLeave
  StrCmp $INSTDIR "" finish
  Push $INSTDIR
  Call WenhuoEnsureSubdir
  Pop $INSTDIR

  ; 将规范化后的目录同步回目录页输入框，保证页面显示与最终安装位置一致。
  FindWindow $R0 "#32770" "" $HWNDPARENT
  StrCmp $R0 0 finish
  GetDlgItem $R1 $R0 1019
  StrCmp $R1 0 finish
  SendMessage $R1 0x000C 0 "STR:$INSTDIR"

  finish:
FunctionEnd

!endif