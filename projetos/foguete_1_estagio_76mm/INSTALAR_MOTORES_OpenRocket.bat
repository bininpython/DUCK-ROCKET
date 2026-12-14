@echo off
rem Instala a curva de empuxo KNSU 38 mm (H200) no OpenRocket (Windows)
set "DEST=%APPDATA%\OpenRocket\ThrustCurves"
if not exist "%DEST%" mkdir "%DEST%"
copy /Y "%~dp0motores\*.eng" "%DEST%\"
echo.
echo Motores instalados em: %DEST%
echo Feche o OpenRocket (se estiver aberto) e abra o arquivo .ork novamente.
echo.
pause
