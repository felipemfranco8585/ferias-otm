@echo off
echo =============================================
echo  Ferias OTM - Accenture LATAM
echo  Script de Instalacao e Configuracao
echo =============================================
echo.

cd /d "%~dp0"

echo [1/4] Instalando dependencias...
call npm install
if %errorlevel% neq 0 ( echo ERRO: npm install falhou & pause & exit /b 1 )

echo.
echo [2/4] Gerando cliente Prisma...
cd backend
call npx prisma generate
if %errorlevel% neq 0 ( echo ERRO: prisma generate falhou & pause & exit /b 1 )

echo.
echo [3/4] Criando banco de dados e aplicando schema...
call npx prisma migrate dev --name init
if %errorlevel% neq 0 ( echo ERRO: migrate falhou & pause & exit /b 1 )

echo.
echo [4/4] Populando dados iniciais...
call npx tsx prisma/seed.ts
if %errorlevel% neq 0 ( echo ERRO: seed falhou & pause & exit /b 1 )

cd ..
echo.
echo =============================================
echo  Instalacao concluida com sucesso!
echo.
echo  Para iniciar a aplicacao, execute:
echo  start.bat
echo =============================================
pause
