@echo off
setlocal
cd /d "%~dp0"
echo ========================================
echo   CRUZE VPN - Memory-Optimized Generator
echo ========================================
echo.

:: Step 0: Kill any running instances to prevent "File Locked" errors
echo [0/3] Pre-build cleanup...
taskkill /F /IM "CRUZE VPN.exe" /T >nul 2>&1
taskkill /F /IM "wireguard.exe" /T >nul 2>&1
taskkill /F /IM "node.exe" /T >nul 2>&1
timeout /t 2 >nul

:: Step 1: Build the unpacked app
echo.
echo [1/3] Building application files...
echo (CPU limited to prevent system lag)
set ELECTRON_BUILDER_WORKER_COUNT=1
call npm run build -- --dir

if %errorlevel% neq 0 (
    echo.
    echo ERROR: Build failed. Closing processes to free RAM...
    taskkill /F /IM "node.exe" /T >nul 2>&1
    pause
    pause
    exit /b %errorlevel%
)

:: Step 2: Clear memory and release file locks
echo.
echo [2/3] Releasing file locks and clearing RAM...
taskkill /F /IM "node.exe" /T >nul 2>&1
taskkill /F /IM "7za.exe" /T >nul 2>&1
taskkill /F /IM "rcedit-x64.exe" /T >nul 2>&1
timeout /t 3 >nul

:: Step 3: Package into ZIP
echo.
echo [3/3] Packaging into professional Setup...
powershell -Command "$source = 'dist\win-unpacked'; $target = 'CRUZE_VPN_Production_Final.zip'; if (Test-Path $target) { Remove-Item $target }; Compress-Archive -Path \"$source\*\" -DestinationPath $target"

echo.
echo ========================================
echo   SUCCESS! ALL STEPS COMPLETE.
echo ========================================
echo Your production app is ready:
echo CRUZE_VPN_Production_Final.zip
echo ========================================
pause
