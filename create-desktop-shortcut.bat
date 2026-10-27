@echo off
setlocal
echo ========================================================
echo    Creating Desktop Shortcut for Delivery Challan
echo ========================================================
echo.

set SCRIPT_DIR=%~dp0
set TARGET_BAT=%SCRIPT_DIR%start.bat

:: Create VBS script to generate the Windows shortcut
set VBS_SCRIPT=%TEMP%\create_shortcut_%RANDOM%.vbs

echo Set oWS = WScript.CreateObject("WScript.Shell") > "%VBS_SCRIPT%"
echo sLinkFile = oWS.SpecialFolders("Desktop") ^& "\Delivery Challan System.lnk" >> "%VBS_SCRIPT%"
echo Set oLink = oWS.CreateShortcut(sLinkFile) >> "%VBS_SCRIPT%"
echo oLink.TargetPath = "%TARGET_BAT%" >> "%VBS_SCRIPT%"
echo oLink.WorkingDirectory = "%SCRIPT_DIR%" >> "%VBS_SCRIPT%"
echo oLink.Description = "Delivery Challan Management System" >> "%VBS_SCRIPT%"
echo oLink.IconLocation = "%SystemRoot%\System32\shell32.dll, 85" >> "%VBS_SCRIPT%"
echo oLink.Save >> "%VBS_SCRIPT%"

cscript /nologo "%VBS_SCRIPT%"
del "%VBS_SCRIPT%"

echo [SUCCESS] Desktop Shortcut "Delivery Challan System" has been created on your Windows Desktop!
echo.
pause
