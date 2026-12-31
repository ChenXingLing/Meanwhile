@echo off
setlocal
chcp 65001 >nul
set "DSH_EXE=%DSH_NODE_EXECUTABLE%"
if not defined DSH_EXE set "DSH_EXE=D:\Program Files\DeepSeek Harness\DeepSeek Harness.exe"
if not exist "%DSH_EXE%" goto missing
set "ELECTRON_RUN_AS_NODE=1"
"%DSH_EXE%" "%~dp0live.mjs" %*
set "CODE=%ERRORLEVEL%"
if not defined DSH_LIVE_NO_PAUSE pause
exit /b %CODE%

:missing
echo DeepSeek Harness executable not found: "%DSH_EXE%"
echo Install the desktop app or set DSH_NODE_EXECUTABLE to its executable path.
if not defined DSH_LIVE_NO_PAUSE pause
exit /b 1
