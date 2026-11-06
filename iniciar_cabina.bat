@echo off
set "PROJECT_DIR=%~dp0"
if not exist "%PROJECT_DIR%Iniciar Proyector LLDM.bat" (
  if exist "%USERPROFILE%\Documents\LLDMProyectorOBS\Iniciar Proyector LLDM.bat" (
    set "PROJECT_DIR=%USERPROFILE%\Documents\LLDMProyectorOBS\"
  ) else if exist "%USERPROFILE%\Documents\ripoff Proyektor\Iniciar Proyector LLDM.bat" (
    set "PROJECT_DIR=%USERPROFILE%\Documents\ripoff Proyektor\"
  )
)
call "%PROJECT_DIR%Iniciar Proyector LLDM.bat"
