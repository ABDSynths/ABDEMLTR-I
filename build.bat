@echo off
setlocal enabledelayedexpansion

echo =======================================================
echo     ABDEMLTR-I (E-mu Emulator I) - Standalone Build
echo =======================================================

where node >nul 2>nul
if %ERRORLEVEL% neq 0 (
    if exist "%LOCALAPPDATA%\nvm\v24.21.0\node.exe" (
        set "PATH=%LOCALAPPDATA%\nvm\v24.21.0;%PATH%"
    ) else if exist "C:\Program Files\nodejs\node.exe" (
        set "PATH=C:\Program Files\nodejs;%PATH%"
    )
)

REM [1/4] Build offline WebUI bundle (WebUI\dist)
if defined SKIP_WEBUI (
    echo [1/4] WebUI build skipped ^(SKIP_WEBUI=1^).
) else (
    if not exist "node_modules\.bin\vite.cmd" (
        echo [ERROR] node_modules\.bin\vite.cmd not found. Run 'pnpm install' in D:\desarrollos\ABDSynths.
        goto error_exit
    )
    echo [1/4] Building WebUI bundle ^(WebUI\dist^)...
    call "node_modules\.bin\vite.cmd" build
    if !ERRORLEVEL! neq 0 goto error_exit
    if exist "..\ABDShared\Scripts\webui\build_webui.mjs" (
        node "..\ABDShared\Scripts\webui\build_webui.mjs" --dist "WebUI\dist"
        if !ERRORLEVEL! neq 0 goto error_exit
    )
)

REM [2/4] Run WebUI unit tests (Vitest)
echo [2/4] Running Vitest suite...
call "node_modules\.bin\vitest.cmd" run
if !ERRORLEVEL! neq 0 goto error_exit

REM [3/4] Compile WebAssembly DSP module (when wasm\build_wasm.bat exists)
if defined SKIP_WASM (
    echo [3/4] WASM skipped ^(SKIP_WASM=1^).
) else if exist "wasm\build_wasm.bat" (
    echo [3/4] Compiling WebAssembly ^(WASM^) and deploying to WebUI...
    pushd wasm
    call build_wasm.bat
    set WASM_ERR=!ERRORLEVEL!
    popd
    if !WASM_ERR! neq 0 goto error_exit
) else (
    echo [3/4] wasm\build_wasm.bat not present yet ^(skipping WASM^).
)

REM [4/4] Build native PluginWrapper targets (CLAP / VST3 / Standalone) & C++ tests
echo [4/4] Building native PluginWrapper targets ^(CLAP / VST3 / Standalone^)...
taskkill /F /IM ABDEMLTR-I.exe >nul 2>nul
cmake -S dry -B build-dry
if !ERRORLEVEL! neq 0 goto error_exit
cmake --build build-dry --config Release --target Emulator1PluginAdapterTests ABDEMLTR_I_CLAP ABDEMLTR_I_VST3 ABDEMLTR_I_Standalone --parallel
if !ERRORLEVEL! neq 0 goto error_exit

if exist "build-dry\Release\Emulator1PluginAdapterTests.exe" (
    echo       Running Emulator1PluginAdapterTests...
    "build-dry\Release\Emulator1PluginAdapterTests.exe"
    if !ERRORLEVEL! neq 0 goto error_exit
)

if exist "..\ABDShared\Scripts\webui\verify_embedded_bundle.mjs" if exist "build-dry\Release\ABDEMLTR-I.exe" (
    node "..\ABDShared\Scripts\webui\verify_embedded_bundle.mjs" --binary "build-dry\Release\ABDEMLTR-I.exe" --require index.html --require assets/
    if !ERRORLEVEL! neq 0 goto error_exit
)

echo =======================================================
echo  [OK] ABDEMLTR-I Build Succeeded!
echo =======================================================
if /I "%1"=="nopause" exit /b 0
if /I "%2"=="nopause" exit /b 0
pause
exit /b 0

:error_exit
echo [ERROR] ABDEMLTR-I build pipeline failed.
if /I "%1"=="nopause" exit /b 1
if /I "%2"=="nopause" exit /b 1
pause
exit /b 1
