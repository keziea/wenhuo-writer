; 文火安装器自定义行为：自选安装位置后自动追加标准英文项目名子目录
; 安装向导的目录页选择 E:\ 或 E:\Apps 时，最终安装目录统一为
; E:\wenhuo-writer 或 E:\Apps\wenhuo-writer；已位于 wenhuo-writer 目录时不重复追加。
!ifndef BUILD_UNINSTALLER

!define WENHUO_INSTALL_SUBDIR "wenhuo-writer"

; 目录页点击“下一步”时先执行本回调：此时 NSIS 尚未把输入框文本写入 $INSTDIR，
; 因此直接读取并改写目录输入框（控件 ID 1019），随后 NSIS 会把改写后的路径写入 $INSTDIR。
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
  FindWindow $R0 "#32770" "" $HWNDPARENT
  StrCmp $R0 0 finish
  GetDlgItem $R1 $R0 1019
  StrCmp $R1 0 finish
  System::Call 'user32::GetWindowText(p r1, t.r2, i 1024)'
  StrCmp $2 "" finish
  Push $2
  Call WenhuoEnsureSubdir
  Pop $2
  SendMessage $R1 0x000C 0 "STR:$2"
  StrCpy $INSTDIR $2
  finish:
FunctionEnd

!endif