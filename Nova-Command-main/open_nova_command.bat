@echo off
title NOVA COMMAND - Full Stack Launcher
setlocal EnableDelayedExpansion
cd /d "%~dp0"

echo ========================================================================
echo  NOVA COMMAND - Smart Manufacturing & IIoT Predictive ML Platform
echo ========================================================================

where node >nul 2>&1
if errorlevel 1 (
    echo [ERROR] Node.js is not installed or not in PATH.
    pause
    exit /b 1
)

if not exist "node_modules" (
    echo [INFO] Installing dependencies...
    call npm install --legacy-peer-deps
    if errorlevel 1 (
        echo [ERROR] npm install failed.
        pause
        exit /b 1
    )
)

netstat -ano | findstr :3000 | findstr LISTENING >nul 2>&1
if not errorlevel 1 (
    echo [INFO] Server already running on port 3000.
) else (
    echo [1/2] Starting NOVA COMMAND unified server on http://localhost:3000 ...
    start "NOVA COMMAND Server (Port 3000)" cmd /k "cd /d ""%~dp0"" && npm run dev"
)

echo [2/2] Waiting for server readiness...
powershell -NoProfile -Command "$ok=$false; for($i=0; $i -lt 40; $i++){ try { $r=Invoke-WebRequest -UseBasicParsing -Uri 'http://localhost:3000/api/system/health' -TimeoutSec 2; if($r.StatusCode -eq 200){ $ok=$true; break } } catch {}; Start-Sleep -Milliseconds 500 }; if(-not $ok){ Write-Host 'Timed out waiting for server.' }"

echo Opening http://localhost:3000 in browser...
start "" "http://localhost:3000"
endlocal
