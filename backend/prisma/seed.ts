import { PrismaClient } from '@prisma/client'
import bcrypt from 'bcryptjs'

const prisma = new PrismaClient()

async function main() {
  console.log('🌱 Iniciando seed do banco de dados...')

  // ── Projetos Brasil ───────────────────────────────────────
  const projects = await Promise.all([
    prisma.project.upsert({
      where: { code: 'BR-TI' },
      update: {},
      create: {
        code: 'BR-TI', name: 'Accenture Brasil — Tecnologia',
        country: 'BR', timezone: 'America/Sao_Paulo',
        annualVacationDays: 30, allowFractional: true,
        minFractionDays: 14, maxFractions: 3,
      },
    }),
    prisma.project.upsert({
      where: { code: 'BR-CONS' },
      update: {},
      create: {
        code: 'BR-CONS', name: 'Accenture Brasil — Consultoria',
        country: 'BR', timezone: 'America/Sao_Paulo',
        annualVacationDays: 30, allowFractional: true,
        minFractionDays: 14, maxFractions: 3,
      },
    }),
    prisma.project.upsert({
      where: { code: 'BR-OPS' },
      update: {},
      create: {
        code: 'BR-OPS', name: 'Accenture Brasil — Operações',
        country: 'BR', timezone: 'America/Sao_Paulo',
        annualVacationDays: 30, allowFractional: true,
        minFractionDays: 14, maxFractions: 3,
      },
    }),
  ])

  const pBRTI = projects[0], pBRCONS = projects[1], pBROPS = projects[2]

  // Feriados BR 2026
  const feriadosBR = [
    { date: new Date('2026-01-01'), name: 'Confraternização Universal' },
    { date: new Date('2026-02-16'), name: 'Carnaval' },
    { date: new Date('2026-02-17'), name: 'Carnaval' },
    { date: new Date('2026-04-03'), name: 'Sexta-Feira Santa' },
    { date: new Date('2026-04-21'), name: 'Tiradentes' },
    { date: new Date('2026-05-01'), name: 'Dia do Trabalho' },
    { date: new Date('2026-06-04'), name: 'Corpus Christi' },
    { date: new Date('2026-09-07'), name: 'Independência do Brasil' },
    { date: new Date('2026-10-12'), name: 'Nossa Sra. Aparecida' },
    { date: new Date('2026-11-02'), name: 'Finados' },
    { date: new Date('2026-11-15'), name: 'Proclamação da República' },
    { date: new Date('2026-12-25'), name: 'Natal' },
  ]
  for (const f of feriadosBR) {
    const id = `BRTI-${f.date.toISOString().split('T')[0]}`
    await prisma.publicHoliday.upsert({
      where: { id }, update: {},
      create: { id, projectId: pBRTI.id, ...f },
    })
  }

  // Senhas
  const superAdminHash = await bcrypt.hash('Admin@2026', 10)
  const managerHash    = await bcrypt.hash('Manager@2026', 10)
  const employeeHash   = await bcrypt.hash('Employee@2026', 10)

  // Super Admin
  const superAdmin = await prisma.user.upsert({
    where: { enterpriseId: 'admin.latam' },
    update: {},
    create: {
      enterpriseId: 'admin.latam',
      email: 'admin.latam@accenture.com',
      passwordHash: superAdminHash,
      firstName: 'Admin', lastName: 'LATAM',
      role: 'SUPER_ADMIN',
      projectId: pBRTI.id,
      department: 'TI', position: 'System Administrator',
      hireDate: new Date('2020-01-01'),
      emailVerified: true,
    },
  })

  // Gestores
  const gestores = await Promise.all([
    prisma.user.upsert({
      where: { enterpriseId: 'gestor.brTI' },
      update: {},
      create: {
        enterpriseId: 'gestor.brTI',
        email: 'gestor.brti@accenture.com',
        passwordHash: managerHash,
        firstName: 'Carlos', lastName: 'Mendes',
        role: 'MANAGER', projectId: pBRTI.id,
        department: 'Tecnologia', position: 'Technology Manager',
        hireDate: new Date('2018-03-15'), emailVerified: true,
      },
    }),
    prisma.user.upsert({
      where: { enterpriseId: 'gestor.brCons' },
      update: {},
      create: {
        enterpriseId: 'gestor.brCons',
        email: 'gestor.brcons@accenture.com',
        passwordHash: managerHash,
        firstName: 'Fernanda', lastName: 'Lima',
        role: 'MANAGER', projectId: pBRCONS.id,
        department: 'Consultoria', position: 'Consulting Manager',
        hireDate: new Date('2019-06-01'), emailVerified: true,
      },
    }),
    prisma.user.upsert({
      where: { enterpriseId: 'gestor.brOps' },
      update: {},
      create: {
        enterpriseId: 'gestor.brOps',
        email: 'gestor.brops@accenture.com',
        passwordHash: managerHash,
        firstName: 'Roberto', lastName: 'Alves',
        role: 'MANAGER', projectId: pBROPS.id,
        department: 'Operações', position: 'Operations Manager',
        hireDate: new Date('2017-09-10'), emailVerified: true,
      },
    }),
  ])

  // Funcionários
  const employeeData = [
    { eid: 'ana.silva',      email: 'ana.silva@accenture.com',      first: 'Ana',     last: 'Silva',    proj: pBRTI.id,   mgr: gestores[0].id },
    { eid: 'pedro.santos',   email: 'pedro.santos@accenture.com',   first: 'Pedro',   last: 'Santos',   proj: pBRTI.id,   mgr: gestores[0].id },
    { eid: 'lucia.ferreira', email: 'lucia.ferreira@accenture.com', first: 'Lúcia',   last: 'Ferreira', proj: pBRTI.id,   mgr: gestores[0].id },
    { eid: 'joao.oliveira',  email: 'joao.oliveira@accenture.com',  first: 'João',    last: 'Oliveira', proj: pBRTI.id,   mgr: gestores[0].id },
    { eid: 'mariana.costa',  email: 'mariana.costa@accenture.com',  first: 'Mariana', last: 'Costa',    proj: pBRTI.id,   mgr: gestores[0].id },
    { eid: 'camila.torres',  email: 'camila.torres@accenture.com',  first: 'Camila',  last: 'Torres',   proj: pBRCONS.id, mgr: gestores[1].id },
    { eid: 'paulo.silva',    email: 'paulo.silva@accenture.com',    first: 'Paulo',   last: 'Silva',    proj: pBRCONS.id, mgr: gestores[1].id },
    { eid: 'bianca.rocha',   email: 'bianca.rocha@accenture.com',   first: 'Bianca',  last: 'Rocha',    proj: pBROPS.id,  mgr: gestores[2].id },
    { eid: 'thiago.nunes',   email: 'thiago.nunes@accenture.com',   first: 'Thiago',  last: 'Nunes',    proj: pBROPS.id,  mgr: gestores[2].id },
  ]

  const employees = []
  for (const e of employeeData) {
    const user = await prisma.user.upsert({
      where: { enterpriseId: e.eid },
      update: {},
      create: {
        enterpriseId: e.eid, email: e.email,
        passwordHash: employeeHash,
        firstName: e.first, lastName: e.last,
        role: 'EMPLOYEE',
        projectId: e.proj, managerId: e.mgr,
        department: 'Tecnologia', position: 'Analista',
        hireDate: new Date('2022-01-01'), emailVerified: true,
      },
    })
    employees.push(user)
  }

  // Saldos
  const allUsers = [superAdmin, ...gestores, ...employees]
  for (const user of allUsers) {
    for (const year of [2025, 2026]) {
      await prisma.vacationBalance.upsert({
        where: { userId_year: { userId: user.id, year } },
        update: {},
        create: { userId: user.id, year, totalDays: 30, usedDays: year === 2025 ? Math.floor(Math.random() * 15) : 0 },
      })
    }
  }

  // Configs
  for (const [key, value] of [
    ['min_notice_days', '15'],
    ['max_advance_days', '365'],
    ['self_registration', 'true'],
    ['require_email_verification', 'true'],
  ]) {
    await prisma.systemConfig.upsert({ where: { key }, update: {}, create: { key, value } })
  }

  console.log('✅ Seed concluído!')
  console.log('   Super Admin:  admin.latam / Admin@2026')
  console.log('   Gestor TI:    gestor.brTI / Manager@2026')
  console.log('   Funcionário:  ana.silva / Employee@2026')
}

main()
  .catch(e => { console.error(e); process.exit(1) })
  .finally(() => prisma.$disconnect())
