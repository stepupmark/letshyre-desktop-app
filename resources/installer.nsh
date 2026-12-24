; Runs before the old version is removed. 1.4.x runs a Python agent that can keep its files
; locked and fail the update; electron-builder's installer closes the app itself. Matched by
; its folder, since other software also has a program named agent.exe.
!macro customInit
  ${if} ${FileExists} "$INSTDIR\resources\agent.exe"
    nsExec::Exec `"$SYSDIR\WindowsPowerShell\v1.0\powershell.exe" -NoProfile -NonInteractive -C "Get-CimInstance Win32_Process | ? { $$_.ExecutablePath -like '*\${APP_FILENAME}\resources\agent.exe' } | % { Stop-Process -Id $$_.ProcessId -Force }"`
    Sleep 800
  ${endIf}
!macroend
