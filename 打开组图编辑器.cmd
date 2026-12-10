@echo off
setlocal EnableExtensions
pushd "%~dp0" || goto path_error
where node.exe >nul 2>&1 || goto node_error
if not exist "node_modules\sharp\package.json" goto dependencies_error

chcp 65001 >nul
node.exe "scripts\photo-editor.mjs" --open
set "EDITOR_EXIT_CODE=%errorlevel%"
popd
if "%EDITOR_EXIT_CODE%"=="0" exit /b 0
echo Photo editor exited with code %EDITOR_EXIT_CODE%.
pause
exit /b %EDITOR_EXIT_CODE%

:node_error
echo Node.js was not found. Install Node.js and try again.
goto setup_error

:dependencies_error
echo Project dependencies are missing. Run pnpm install --frozen-lockfile in the project directory.

:setup_error
popd
pause
exit /b 1

:path_error
echo Cannot open the GalaxyPark project directory.
pause
exit /b 1
