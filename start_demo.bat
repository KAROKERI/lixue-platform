@echo off
rem Lixue demo: turn on (auto-start after reboot via watcher_keeper), start server, publish /lixue, open browser
cd /d "%~dp0"
type nul > autostart.on
netstat -ano | findstr /r /c:"127.0.0.1:8785 .*LISTENING" >nul
if errorlevel 1 start "" "%LOCALAPPDATA%\Programs\Python\Python312\pythonw.exe" server.py
"C:\Program Files\Tailscale\tailscale.exe" funnel --bg --set-path /lixue http://127.0.0.1:8785 >nul 2>&1
ping -n 3 127.0.0.1 >nul
start "" http://127.0.0.1:8785/
