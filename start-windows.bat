@echo off
rem Double-click this file to start Creature Forge.
cd /d "%~dp0"
where py >nul 2>nul
if not errorlevel 1 (py -3 start.py %*) else (python start.py %*)
if errorlevel 1 echo If Python is missing: get version 3.11 or newer from https://www.python.org/downloads/ and tick "Add python.exe to PATH".
pause
