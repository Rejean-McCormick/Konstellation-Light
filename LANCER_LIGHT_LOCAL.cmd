@echo off
setlocal EnableExtensions DisableDelayedExpansion
cd /d "%~dp0" || goto :error
set "RUNS=%LOCALAPPDATA%\Konstellation-Light\private-ml6"
set "PORT=4177"
set "SITE="

where node.exe >nul 2>&1 || goto :error
where pwsh.exe >nul 2>&1 || goto :error
if not exist "scripts\serve-light.mjs" goto :error

rem Select the newest complete private preview with a transversal index.
for /f "delims=" %%D in ('dir /b /ad /o-n "%RUNS%\run-*" 2^>nul') do (
    if exist "%RUNS%\%%D\ML6-REPORT.json" if exist "%RUNS%\%%D\C1-LIGHT-REFERENCES-REPORT.json" if exist "%RUNS%\%%D\private-site\PRIVATE-DO-NOT-PUBLISH.txt" if exist "%RUNS%\%%D\private-site\index.html" if exist "%RUNS%\%%D\private-site\data\catalog.json" (
        set "SITE=%RUNS%\%%D\private-site"
        goto :found
    )
)
echo Aucun apercu prive complet avec index transversal trouve.
echo Construire un apercu avec REBUILD_LIGHT_ML6.ps1.
goto :error

:found
pwsh.exe -NoProfile -Command "if (Get-NetTCPConnection -LocalPort 4177 -State Listen -ErrorAction SilentlyContinue) { exit 1 }"
if errorlevel 1 (
    echo Port 4177 deja occupe. Arreter le serveur existant ou ouvrir son adresse.
    goto :error
)
echo Konstellation Light - apercu prive local
echo Site : %SITE%
echo http://127.0.0.1:4177/
echo Ctrl+C pour arreter le serveur.
start "" /min pwsh.exe -NoProfile -Command "for ($i=0; $i -lt 40; $i++) { try { $r=Invoke-WebRequest 'http://127.0.0.1:4177/' -TimeoutSec 1; if ($r.StatusCode -eq 200) { Start-Process 'http://127.0.0.1:4177/'; break } } catch {}; Start-Sleep -Milliseconds 250 }"
node.exe scripts\serve-light.mjs "%SITE%"
if errorlevel 1 goto :error
exit /b 0

:error
echo Lancement interrompu. Verifier Node.js, PowerShell 7 et le site local.
pause
exit /b 1
