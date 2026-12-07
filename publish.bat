@echo off
REM Publish the latest Excel data to the SPHF WASH dashboard (Windows)
REM Save and close the Excel file first, then double-click this file.
cd /d "%~dp0"
git add -A
git commit -m "Data update %date% %time%"
git push
echo.
echo Done. Vercel will publish the update in about a minute.
pause
