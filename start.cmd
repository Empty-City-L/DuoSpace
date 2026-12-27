@echo off
chcp 65001 >nul
setlocal
cd /d "%~dp0"

set "NODE_EXE="
where node >nul 2>nul && set "NODE_EXE=node"

if not defined NODE_EXE (
  if exist "%USERPROFILE%\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe" (
    set "NODE_EXE=%USERPROFILE%\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe"
  )
)

if not defined NODE_EXE (
  echo.
  echo   [x] 没有找到 Node.js。
  echo       请安装 Node.js 22.5 或更高版本：https://nodejs.org
  echo.
  pause
  exit /b 1
)

echo.
echo   💗 正在启动你们的小宇宙…
echo.

"%NODE_EXE%" server.js

echo.
echo   服务已停止，按任意键关闭窗口。
pause >nul
