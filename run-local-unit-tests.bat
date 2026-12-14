@echo off

setlocal EnableExtensions DisableDelayedExpansion

title QA Framework - Local Unit Test Validation

rem ==========================================
rem LOCAL UNIT TEST VALIDATION
rem ==========================================

set "EXIT_CODE=0"
set "FAILED_STAGE="
set "ROOT_ENTERED=0"
set "NO_PAUSE=0"

set "START_TIME=%TIME%"

if /I "%~1"=="--no-pause" set "NO_PAUSE=1"

rem ==========================================
rem STAGE 1 - RESOLVE REPOSITORY ROOT
rem ==========================================

echo.
echo ==========================================
echo  LOCAL UNIT TEST VALIDATION
echo ==========================================
echo.

echo [STAGE 1] Resolve Repository Root

pushd "%~dp0"

if errorlevel 1 (
    set "FAILED_STAGE=Repository Root Resolution"
    set "EXIT_CODE=1"
    goto :FAILED
)

set "ROOT_ENTERED=1"
set "ROOT_DIR=%CD%"

echo Repository: %ROOT_DIR%
echo Started at: %DATE% %START_TIME%
echo.

if not exist "package.json" (
    echo [ERROR] package.json was not found.
    set "FAILED_STAGE=Repository Root Validation"
    set "EXIT_CODE=1"
    goto :FAILED
)

if not exist ".github\scripts\testing\run-unit-tests.js" (
    echo [ERROR] Unit test runner was not found.
    set "FAILED_STAGE=Repository Root Validation"
    set "EXIT_CODE=1"
    goto :FAILED
)

echo [PASSED] Repository root resolved.

rem ==========================================
rem STAGE 2 - ENVIRONMENT VALIDATION
rem ==========================================

echo.
echo ==========================================
echo [STAGE 2] Validate Local Environment
echo ==========================================

where node >nul 2>&1

if errorlevel 1 (
    echo [ERROR] Node.js is not installed or not in PATH.
    set "FAILED_STAGE=Node.js Validation"
    set "EXIT_CODE=1"
    goto :FAILED
)

where npm >nul 2>&1

if errorlevel 1 (
    echo [ERROR] npm is not installed or not in PATH.
    set "FAILED_STAGE=npm Validation"
    set "EXIT_CODE=1"
    goto :FAILED
)

where git >nul 2>&1

if errorlevel 1 (
    echo [ERROR] Git is not installed or not in PATH.
    set "FAILED_STAGE=Git Validation"
    set "EXIT_CODE=1"
    goto :FAILED
)

echo.
echo Node.js Version:
node --version

echo.
echo npm Version:
call npm --version

echo.
echo Git Version:
git --version

echo.
echo [PASSED] Local environment validation.

rem ==========================================
rem STAGE 3 - SAFE GENERATED REPORT CLEANUP
rem ==========================================

echo.
echo ==========================================
echo [STAGE 3] Safe Generated Report Cleanup
echo ==========================================

call npm run clean:reports

set "STEP_EXIT_CODE=%ERRORLEVEL%"

if not "%STEP_EXIT_CODE%"=="0" (
    set "FAILED_STAGE=Generated Report Cleanup"
    set "EXIT_CODE=%STEP_EXIT_CODE%"
    goto :FAILED
)

echo.
echo [PASSED] Generated report cleanup.

rem ==========================================
rem STAGE 4 - SYNTAX AND CONFIG VALIDATION
rem ==========================================

echo.
echo ==========================================
echo [STAGE 4] Repository Syntax Validation
echo ==========================================

call npm run validate:syntax

set "STEP_EXIT_CODE=%ERRORLEVEL%"

if not "%STEP_EXIT_CODE%"=="0" (
    set "FAILED_STAGE=Syntax and Configuration Validation"
    set "EXIT_CODE=%STEP_EXIT_CODE%"
    goto :FAILED
)

echo.
echo [PASSED] Repository syntax validation.

rem ==========================================
rem STAGE 5 - UNIT TEST EXECUTION
rem ==========================================

echo.
echo ==========================================
echo [STAGE 5] Execute Approved Unit Tests
echo ==========================================

call npm run test:unit

set "STEP_EXIT_CODE=%ERRORLEVEL%"

if not "%STEP_EXIT_CODE%"=="0" (
    set "FAILED_STAGE=Unit Test Execution"
    set "EXIT_CODE=%STEP_EXIT_CODE%"
    goto :FAILED
)

echo.
echo [PASSED] Approved unit test execution.

goto :SUCCESS

rem ==========================================
rem SUCCESS SUMMARY
rem ==========================================

:SUCCESS

echo.
echo ==========================================
echo  LOCAL VALIDATION SUMMARY
echo ==========================================
echo.
echo Repository Root       : PASSED
echo Environment Validation: PASSED
echo Generated Cleanup     : PASSED
echo Syntax Validation     : PASSED
echo Unit Test Execution   : PASSED
echo.
echo Final Status          : PASSED
echo Exit Code             : 0
echo Started at            : %START_TIME%
echo Completed at          : %TIME%
echo.
echo All local validation stages completed.
echo ==========================================

set "EXIT_CODE=0"

goto :FINISH

rem ==========================================
rem FAILURE SUMMARY
rem ==========================================

:FAILED

echo.
echo ==========================================
echo  LOCAL VALIDATION SUMMARY
echo ==========================================
echo.
echo Final Status : FAILED
echo Failed Stage : %FAILED_STAGE%
echo Exit Code    : %EXIT_CODE%
echo Started at   : %START_TIME%
echo Completed at : %TIME%
echo.
echo Review the execution output above.
echo Subsequent validation stages were not executed.
echo ==========================================

goto :FINISH

rem ==========================================
rem FINISH EXECUTION
rem ==========================================

:FINISH

if "%ROOT_ENTERED%"=="1" popd

echo.

if "%NO_PAUSE%"=="0" (
    pause
)

endlocal & exit /b %EXIT_CODE%