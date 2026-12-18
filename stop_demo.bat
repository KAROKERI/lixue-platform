@echo off
rem Lixue demo: turn off completely (no auto-start, stop server, remove public URL /lixue)
cd /d "%~dp0"
if exist autostart.on del /q autostart.on
for /f "tokens=5" %%p in ('netstat -ano ^| findstr /r /c:"127.0.0.1:8785 .*LISTENING"') do taskkill /PID %%p /F >nul 2>&1
"C:\Program Files\Tailscale\tailscale.exe" funnel --https=443 --set-path /lixue off >nul 2>&1
echo Lixue demo is OFF: auto-start disabled, server stopped, public URL removed.
echo Run start_demo.bat to turn it back on.
ping -n 6 127.0.0.1 >nul
