@echo off
REM Run all load tests and generate comparison report

echo 🚀 Running Chat Platform Load Tests...

REM Set default values if not provided
if "%FIREBASE_PROJECT_ID%"=="" set FIREBASE_PROJECT_ID=demo-project
if "%USE_EMULATOR%"=="" set USE_EMULATOR=false

echo 📊 Test Configuration:
echo    FIREBASE_PROJECT_ID: %FIREBASE_PROJECT_ID%
echo    USE_EMULATOR: %USE_EMULATOR%
echo    BASE_URL: %BASE_URL%
echo.

REM Create results directory
if not exist test-results mkdir test-results

echo 🔥 Running OLD model tests...
k6 run scenarios/old_design.test.ts --out json=test-results/old_results.json
if %errorlevel% neq 0 (
    echo ❌ Old model tests failed
    exit /b 1
)

echo.
echo 🆕 Running NEW model tests...
k6 run scenarios/new_design.test.ts --out json=test-results/new_results.json
if %errorlevel% neq 0 (
    echo ❌ New model tests failed
    exit /b 1
)

echo.
echo 🔀 Running MIXED traffic tests...
k6 run scenarios/mixed_traffic.test.ts --out json=test-results/mixed_results.json
if %errorlevel% neq 0 (
    echo ❌ Mixed traffic tests failed
    exit /b 1
)

echo.
echo 📈 Generating comparison report...

REM Create a simple comparison report
echo # Load Test Results Comparison > test-results/comparison.md
echo. >> test-results/comparison.md
echo Generated on: %date% %time% >> test-results/comparison.md
echo. >> test-results/comparison.md
echo ## Test Configuration >> test-results/comparison.md
echo - Firebase Project: %FIREBASE_PROJECT_ID% >> test-results/comparison.md
echo - Emulator Mode: %USE_EMULATOR% >> test-results/comparison.md
echo - Base URL: %BASE_URL% >> test-results/comparison.md
echo. >> test-results/comparison.md
echo ## Results Summary >> test-results/comparison.md
echo. >> test-results/comparison.md
echo ### Old Model >> test-results/comparison.md
echo - Results: test-results/old_results.json >> test-results/comparison.md
echo. >> test-results/comparison.md
echo ### New Model >> test-results/comparison.md
echo - Results: test-results/new_results.json >> test-results/comparison.md
echo. >> test-results/comparison.md
echo ### Mixed Traffic >> test-results/comparison.md
echo - Results: test-results/mixed_results.json >> test-results/comparison.md
echo. >> test-results/comparison.md
echo ## Analysis >> test-results/comparison.md
echo. >> test-results/comparison.md
echo To analyze the results, compare the following metrics: >> test-results/comparison.md
echo - http_req_duration (p95, p99) >> test-results/comparison.md
echo - http_req_failed (error rate) >> test-results/comparison.md
echo - join_success_rate >> test-results/comparison.md
echo - message_send_success_rate >> test-results/comparison.md
echo - read_update_success_rate >> test-results/comparison.md
echo. >> test-results/comparison.md
echo Use tools like jq or custom scripts to extract specific metrics from the JSON files. >> test-results/comparison.md

echo ✅ All tests completed successfully!
echo.
echo 📁 Results saved to test-results/ directory:
echo    - old_results.json
echo    - new_results.json  
echo    - mixed_results.json
echo    - comparison.md
echo.
echo 🔍 To analyze results:
echo    1. Open test-results/comparison.md for summary
echo    2. Use jq to extract specific metrics from JSON files
echo    3. Compare p95 latency, error rates, and throughput
echo.
echo Example analysis commands:
echo    jq ".metrics.http_req_duration.p95" test-results/old_results.json
echo    jq ".metrics.http_req_duration.p95" test-results/new_results.json
echo.
echo 🎉 Load testing complete!
