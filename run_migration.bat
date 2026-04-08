@echo off
echo Parando processos Node.js...
taskkill /F /IM node.exe /T 2>nul
timeout /t 2 /nobreak >nul

echo.
echo Regenerando Prisma Client...
cd /d C:\Users\felipe.m.franco\Ferias_OTM\backend
call npx prisma generate
if %errorlevel% neq 0 (
    echo ERRO na geracao do Prisma Client
    exit /b 1
)

echo.
echo Rodando seed do banco de dados...
call npx tsx prisma/seed.ts
if %errorlevel% neq 0 (
    echo ERRO no seed
    exit /b 1
)

echo.
echo === MIGRACAO E SEED CONCLUIDOS COM SUCESSO ===
echo Inicie o backend manualmente: npm run dev
echo DONE > C:\Users\felipe.m.franco\Ferias_OTM\migration_done.txt
