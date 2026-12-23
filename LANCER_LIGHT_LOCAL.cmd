@echo off
setlocal
title Konstellation Light - Federation actuelle
pwsh.exe -NoProfile -File "%~dp0..\Konstellation\scripts\DEMARRER-LECTURE-LOCALE.ps1" -LightOnly
if errorlevel 1 pause