@echo off
REM Windows批处理脚本 - 扩展打包检查

echo ==========================================
echo   扩展打包准备检查
echo ==========================================
echo.

REM 检查必需文件
set MISSING=0

echo 检查必需文件...
if exist "manifest.json" (
    echo [OK] manifest.json
) else (
    echo [缺失] manifest.json
    set MISSING=1
)

if exist "background.js" (
    echo [OK] background.js
) else (
    echo [缺失] background.js
    set MISSING=1
)

if exist "content.js" (
    echo [OK] content.js
) else (
    echo [缺失] content.js
    set MISSING=1
)

if exist "popup.html" (
    echo [OK] popup.html
) else (
    echo [缺失] popup.html
    set MISSING=1
)

if exist "popup.js" (
    echo [OK] popup.js
) else (
    echo [缺失] popup.js
    set MISSING=1
)

if exist "popup.css" (
    echo [OK] popup.css
) else (
    echo [缺失] popup.css
    set MISSING=1
)

if exist "libs\turndown.js" (
    echo [OK] libs/turndown.js
) else (
    echo [缺失] libs/turndown.js
    set MISSING=1
)

if exist "icons\icon16.png" (
    echo [OK] icons/icon16.png
) else (
    echo [缺失] icons/icon16.png
    set MISSING=1
)

if exist "icons\icon48.png" (
    echo [OK] icons/icon48.png
) else (
    echo [缺失] icons/icon48.png
    set MISSING=1
)

if exist "icons\icon128.png" (
    echo [OK] icons/icon128.png
) else (
    echo [缺失] icons/icon128.png
    set MISSING=1
)

echo.

if %MISSING%==1 (
    echo 错误: 部分文件缺失，请先补充！
    echo.
    echo 提示：
    echo   - 图标文件可以使用 create_icons.html 生成
    echo   - 或运行: node generate-icons.js (需要安装canvas)
    pause
    exit /b 1
)

echo [OK] 所有必需文件检查通过！
echo.

echo ==========================================
echo   打包步骤
echo ==========================================
echo.
echo Chrome浏览器：
echo   1. 打开 chrome://extensions/
echo   2. 开启"开发者模式"
echo   3. 点击"打包扩展程序"
echo   4. 选择扩展目录: %CD%
echo   5. 点击"打包扩展程序"
echo.
echo Edge浏览器：
echo   1. 打开 edge://extensions/
echo   2. 开启"开发人员模式"
echo   3. 点击"打包扩展"
echo   4. 选择扩展目录: %CD%
echo   5. 点击"打包扩展"
echo.
echo 打包后的文件将生成在: %CD%\..
echo.
echo 准备就绪，可以开始打包！
echo.
pause

