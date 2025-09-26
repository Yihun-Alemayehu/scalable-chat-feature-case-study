@echo off
REM Chat Platform Load Testing Setup Script for Windows
REM This script helps set up the load testing environment

echo 🚀 Setting up Chat Platform Load Testing Suite...

REM Check if k6 is installed
k6 version >nul 2>&1
if %errorlevel% neq 0 (
    echo ❌ k6 is not installed. Please install k6 first:
    echo    https://k6.io/docs/getting-started/installation/
    exit /b 1
)

echo ✅ k6 is installed
k6 version

REM Check if Node.js is installed
node --version >nul 2>&1
if %errorlevel% neq 0 (
    echo ❌ Node.js is not installed. Please install Node.js 18+ first:
    echo    https://nodejs.org/
    exit /b 1
)

echo ✅ Node.js is installed
node --version

REM Install dependencies
echo 📦 Installing dependencies...
npm install

REM Check environment variables
echo 🔧 Checking environment variables...

if "%FIREBASE_PROJECT_ID%"=="" (
    echo ⚠️  FIREBASE_PROJECT_ID not set. Using default 'demo-project'
    echo    Set it with: set FIREBASE_PROJECT_ID=your-project-id
    echo    Or copy env.example to .env and configure there
)

if "%SERVICE_ACCOUNT_KEY_JSON%"=="" (
    echo ⚠️  SERVICE_ACCOUNT_KEY_JSON not set.
    echo    Set it with: set SERVICE_ACCOUNT_KEY_JSON={"type":"service_account",...}
    echo    Or copy env.example to .env and configure there
)

if "%BASE_URL%"=="" (
    if "%USE_EMULATOR%"=="true" (
        echo ✅ Using emulator mode. BASE_URL will default to http://localhost:5001
    ) else (
        echo ⚠️  BASE_URL not set. Will auto-generate from FIREBASE_PROJECT_ID
    )
)

REM Create test results directory
if not exist test-results mkdir test-results
echo 📁 Created test-results directory

REM Check if Firebase CLI is installed (optional)
firebase --version >nul 2>&1
if %errorlevel% equ 0 (
    echo ✅ Firebase CLI is installed
    firebase --version
    echo    You can start the emulator with: firebase emulators:start --only firestore
) else (
    echo ⚠️  Firebase CLI not installed. Install it for emulator support:
    echo    npm install -g firebase-tools
)

echo.
echo 🎉 Setup complete!
echo.
echo Next steps:
echo 1. Set your environment variables:
echo    Option A: Copy env.example to .env and edit:
echo    copy env.example .env
echo    REM Edit .env with your values
echo.
echo    Option B: Set environment variables directly:
echo    set FIREBASE_PROJECT_ID=your-project-id
echo    set SERVICE_ACCOUNT_KEY_JSON={"type":"service_account",...}
echo.
echo 2. Run the tests:
echo    k6 run scenarios/old_design.test.ts
echo    k6 run scenarios/new_design.test.ts
echo    k6 run scenarios/mixed_traffic.test.ts
echo.
echo 3. For local testing with emulator:
echo    set USE_EMULATOR=true
echo    firebase emulators:start --only firestore
echo    k6 run scenarios/old_design.test.ts
echo.
echo Happy load testing! 🚀
