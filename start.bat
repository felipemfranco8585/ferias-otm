@echo off
echo =============================================
echo  Ferias OTM - Accenture LATAM
echo  Iniciando aplicacao...
echo =============================================
echo.
echo  Backend:  http://localhost:3001
echo  Frontend: http://localhost:5173
echo.
echo  Super Admin: admin.latam / Admin@2026
echo  Gestor BR:   gestor.brasil / Manager@2026
echo  Funcionario: ana.silva / Employee@2026
echo.
echo =============================================

cd /d "%~dp0"
call npm run dev
