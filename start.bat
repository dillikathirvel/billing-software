@echo off
setlocal
title Delivery Challan Management System - Local Server
color 0A

:: Ensure working directory is the folder where this batch file lives
cd /d "%~dp0"

echo =======================================================================
echo              DELIVERY CHALLAN MANAGEMENT SYSTEM (OFFLINE)
echo =======================================================================
echo.

:: 1. Check if Node.js is installed
where node >nul 2>nul
if %errorlevel% neq 0 (
    echo [ERROR] Node.js is not found on your system!
    echo Please run INSTALL.bat or install Node.js from https://nodejs.org/
    echo.
    pause
    exit /b 1
)

:: 2. Check if node_modules exists, if not install
if not exist "node_modules\" (
    echo First-time launch detected: Installing packages...
    call npm install --no-audit --no-fund
    if %errorlevel% neq 0 (
        echo [ERROR] npm install failed.
        pause
        exit /b 1
    )
)

:: 3. Automatically open default browser after 1.5 seconds
start "" cmd /c "timeout /t 2 /nobreak >nul & start http://localhost:3000"

echo  Application URL: http://localhost:3000
echo  Database:        %~dp0data\challans.db
echo.
echo  -------------------------------------------------------------
echo  The server is running. You can minimize this window.
echo  To close the application, simply close this console window.
echo  -------------------------------------------------------------
echo.

:: 4. Start Node.js server
node server.js

pause
