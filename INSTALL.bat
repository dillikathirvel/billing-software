@echo off
setlocal enabledelayedexpansion
title Delivery Challan System - 1-Click Client Setup
color 1F

echo =======================================================================
echo           DELIVERY CHALLAN MANAGEMENT SYSTEM - CLIENT SETUP
echo =======================================================================
echo.
echo  Welcome! This automated setup will configure the Delivery Challan
echo  Management System on this Windows PC.
echo.
echo =======================================================================
echo.

set "APP_DIR=%~dp0"
set "APP_DIR=%APP_DIR:~0,-1%"

:: ---------------------------------------------------------
:: Step 1: Check Node.js
:: ---------------------------------------------------------
echo [Step 1/5] Checking Node.js installation...

where node >nul 2>nul
if %errorlevel% neq 0 (
    echo.
    echo  [!] Node.js is NOT detected on this system.
    echo      Node.js LTS is required to run the local server.
    echo.
    echo  Attempting to download Node.js LTS Windows installer...
    
    set "NODE_MSI=%TEMP%\nodejs_lts_installer.msi"
    set "NODE_URL=https://nodejs.org/dist/v20.18.0/node-v20.18.0-x64.msi"
    
    powershell -Command "[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12; (New-Object Net.WebClient).DownloadFile('%NODE_URL%', '%NODE_MSI%')" >nul 2>nul
    
    if exist "%NODE_MSI%" (
        echo  [+] Download completed successfully.
        echo  [+] Launching Node.js installer. Please complete the installer prompts...
        start /wait msiexec /i "%NODE_MSI%" /passive
        echo.
        echo  [+] Node.js installation finished!
        :: Refresh PATH for the current session
        set "PATH=%PATH%;%ProgramFiles%\nodejs"
    ) else (
        echo  [X] Could not automatically download Node.js.
        echo      Please install Node.js manually from: https://nodejs.org/
        echo.
        pause
        exit /b 1
    )
) else (
    for /f "tokens=*" %%v in ('node -v') do set "NODE_VER=%%v"
    echo  [OK] Node.js is already installed (!NODE_VER!).
)

echo.

:: ---------------------------------------------------------
:: Step 2: Check & Install Project Dependencies
:: ---------------------------------------------------------
echo [Step 2/5] Checking application packages...

if exist "%APP_DIR%\node_modules" (
    echo  [OK] Local package modules are already present.
) else (
    echo  [!] Installing packages via npm. Please wait a moment...
    cd /d "%APP_DIR%"
    call npm install --no-audit --no-fund
    if %errorlevel% neq 0 (
        echo  [X] Failed to install npm packages. Please check internet connection.
        pause
        exit /b 1
    )
    echo  [OK] Dependencies installed successfully.
)

echo.

:: ---------------------------------------------------------
:: Step 3: Initialize Local Database
:: ---------------------------------------------------------
echo [Step 3/5] Checking local SQLite database...

if not exist "%APP_DIR%\data" mkdir "%APP_DIR%\data"

if exist "%APP_DIR%\data\challans.db" (
    echo  [OK] Existing database found at: data\challans.db
) else (
    echo  [+] Initializing fresh SQLite database and master records...
    node -e "require('./db/database'); require('./db/seed').seedInitialChallans(); console.log('Database initialized successfully.');"
)

echo.

:: ---------------------------------------------------------
:: Step 4: Create Windows Desktop Shortcut
:: ---------------------------------------------------------
echo [Step 4/5] Creating 1-Click Desktop Shortcut...

set "TARGET_BAT=%APP_DIR%\start.bat"
set "VBS_SCRIPT=%TEMP%\create_shortcut_%RANDOM%.vbs"

echo Set oWS = WScript.CreateObject("WScript.Shell") > "%VBS_SCRIPT%"
echo sLinkFile = oWS.SpecialFolders("Desktop") ^& "\Delivery Challan System.lnk" >> "%VBS_SCRIPT%"
echo Set oLink = oWS.CreateShortcut(sLinkFile) >> "%VBS_SCRIPT%"
echo oLink.TargetPath = "%TARGET_BAT%" >> "%VBS_SCRIPT%"
echo oLink.WorkingDirectory = "%APP_DIR%" >> "%VBS_SCRIPT%"
echo oLink.Description = "Delivery Challan Management System" >> "%VBS_SCRIPT%"
echo oLink.IconLocation = "%SystemRoot%\System32\shell32.dll, 85" >> "%VBS_SCRIPT%"
echo oLink.Save >> "%VBS_SCRIPT%"

cscript /nologo "%VBS_SCRIPT%"
del "%VBS_SCRIPT%"

echo  [OK] Desktop shortcut "Delivery Challan System" created on user's Desktop.

echo.

:: ---------------------------------------------------------
:: Step 5: Ask for Windows Auto-Start (Optional)
:: ---------------------------------------------------------
echo [Step 5/5] Optional Settings:
echo.
set /p AUTOSTART="Do you want this system to start automatically when Windows boots? (Y/N, default is N): "
if /i "%AUTOSTART%"=="Y" (
    set "STARTUP_FOLDER=%APPDATA%\Microsoft\Windows\Start Menu\Programs\Startup"
    copy /y "%USERPROFILE%\Desktop\Delivery Challan System.lnk" "%STARTUP_FOLDER%\" >nul
    echo  [OK] Added to Windows Startup folder.
) else (
    echo  [INFO] Skipped auto-start on boot.
)

echo.
echo =======================================================================
echo                   SETUP COMPLETED SUCCESSFULLY!
echo =======================================================================
echo.
echo  The system is fully installed and ready to use!
echo.
echo  To start the application anytime:
echo    Double-click the "Delivery Challan System" icon on your Desktop.
echo.
echo  Application Address: http://localhost:3000
echo  Database File:       %APP_DIR%\data\challans.db
echo.
echo =======================================================================
echo.

set /p LAUNCH_NOW="Would you like to start the system now? (Y/N, default is Y): "
if /i "%LAUNCH_NOW%"=="" set "LAUNCH_NOW=Y"
if /i "%LAUNCH_NOW%"=="Y" (
    echo.
    echo Starting server and opening your browser...
    start "" "%APP_DIR%\start.bat"
)

exit /b 0
