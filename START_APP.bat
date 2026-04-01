@echo off
title Librarium - Digital Library System
echo.
echo  ============================================
echo    LIBRARIUM - Digital Library System v2.0
echo  ============================================
echo.

echo [1/3] Installing Python dependencies...
cd BACKEND
pip install -r requirements.txt --quiet
if errorlevel 1 (
    echo.
    echo  ERROR: pip install failed.
    echo  Make sure Python is installed: https://python.org
    pause
    exit /b 1
)
echo  OK - Dependencies installed.
echo.

echo [2/3] Starting backend server...
start "Librarium Backend" cmd /k "echo Starting Librarium backend... && python -m uvicorn main:app --reload --host 127.0.0.1 --port 8000"
echo  OK - Backend starting on http://127.0.0.1:8000
echo.

echo [3/3] Opening frontend in browser...
timeout /t 3 /noisy >nul
start "" "..\Frontend\index.html"
echo  OK - Frontend opened.
echo.

echo  ============================================
echo    Librarium is running!
echo.
echo    Backend : http://127.0.0.1:8000
echo    Login   : admin / admin123
echo  ============================================
echo.
echo  Press any key to close this window.
echo  (Backend server will keep running in its own window)
pause >nul
