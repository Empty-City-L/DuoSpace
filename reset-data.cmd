@echo off
chcp 65001 >nul
setlocal
cd /d "%~dp0"

echo.
echo   ⚠  这会删除所有数据：账号、空间、留言、清单、纪念日、照片。
echo      删除后无法恢复。
echo.
set /p confirm=   确定要清空吗？输入 YES 继续：

if /i not "%confirm%"=="YES" (
  echo.
  echo   已取消，什么都没有删除。
  echo.
  pause
  exit /b 0
)

if exist data (
  rmdir /s /q data
  echo.
  echo   ✓ 数据已清空。重新运行 start.cmd 就能从零开始。
) else (
  echo.
  echo   本来就没有数据。
)

echo.
pause
