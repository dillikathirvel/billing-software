' ========================================================
' Delivery Challan System - Silent Background Launcher
' Runs the local server without showing a black console window
' ========================================================

Set oWS = CreateObject("WScript.Shell")
Set oFSO = CreateObject("Scripting.FileSystemObject")
sAppDir = oFSO.GetParentFolderName(WScript.ScriptFullName)

oWS.CurrentDirectory = sAppDir

' Launch start.bat with window style 0 (completely hidden)
oWS.Run "cmd.exe /c start.bat", 0, False
