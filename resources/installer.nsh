; Runs before the old version is removed. 1.4.x runs a Python agent that can keep its files
; locked and fail the update; electron-builder's installer closes the app itself.
!macro customInit
  nsExec::Exec 'taskkill /F /T /IM agent.exe'
  Sleep 800
!macroend
