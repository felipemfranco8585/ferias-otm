/*
  Warnings:

  - You are about to drop the `Country` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the column `countryId` on the `PublicHoliday` table. All the data in the column will be lost.
  - You are about to drop the column `region` on the `PublicHoliday` table. All the data in the column will be lost.
  - You are about to drop the column `costCenter` on the `User` table. All the data in the column will be lost.
  - You are about to drop the column `countryId` on the `User` table. All the data in the column will be lost.
  - Added the required column `projectId` to the `PublicHoliday` table without a default value. This is not possible if the table is not empty.
  - Added the required column `projectId` to the `User` table without a default value. This is not possible if the table is not empty.

*/
-- DropIndex
DROP INDEX "Country_code_key";

-- DropTable
PRAGMA foreign_keys=off;
DROP TABLE "Country";
PRAGMA foreign_keys=on;

-- CreateTable
CREATE TABLE "Project" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "country" TEXT NOT NULL DEFAULT 'BR',
    "timezone" TEXT NOT NULL DEFAULT 'America/Sao_Paulo',
    "annualVacationDays" INTEGER NOT NULL DEFAULT 30,
    "allowFractional" BOOLEAN NOT NULL DEFAULT true,
    "minFractionDays" INTEGER NOT NULL DEFAULT 14,
    "maxFractions" INTEGER NOT NULL DEFAULT 3,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_PublicHoliday" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "projectId" TEXT NOT NULL,
    "date" DATETIME NOT NULL,
    "name" TEXT NOT NULL,
    "isNational" BOOLEAN NOT NULL DEFAULT true,
    "recurring" BOOLEAN NOT NULL DEFAULT true,
    CONSTRAINT "PublicHoliday_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
INSERT INTO "new_PublicHoliday" ("date", "id", "isNational", "name", "recurring") SELECT "date", "id", "isNational", "name", "recurring" FROM "PublicHoliday";
DROP TABLE "PublicHoliday";
ALTER TABLE "new_PublicHoliday" RENAME TO "PublicHoliday";
CREATE INDEX "PublicHoliday_projectId_date_idx" ON "PublicHoliday"("projectId", "date");
CREATE TABLE "new_User" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "enterpriseId" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "firstName" TEXT NOT NULL,
    "lastName" TEXT NOT NULL,
    "role" TEXT NOT NULL DEFAULT 'EMPLOYEE',
    "projectId" TEXT NOT NULL,
    "managerId" TEXT,
    "department" TEXT,
    "position" TEXT,
    "hireDate" DATETIME NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "emailVerified" BOOLEAN NOT NULL DEFAULT false,
    "verificationToken" TEXT,
    "verificationExpiry" DATETIME,
    "lastLoginAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "User_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "User_managerId_fkey" FOREIGN KEY ("managerId") REFERENCES "User" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_User" ("active", "createdAt", "department", "email", "enterpriseId", "firstName", "hireDate", "id", "lastLoginAt", "lastName", "managerId", "passwordHash", "position", "role", "updatedAt") SELECT "active", "createdAt", "department", "email", "enterpriseId", "firstName", "hireDate", "id", "lastLoginAt", "lastName", "managerId", "passwordHash", "position", "role", "updatedAt" FROM "User";
DROP TABLE "User";
ALTER TABLE "new_User" RENAME TO "User";
CREATE UNIQUE INDEX "User_enterpriseId_key" ON "User"("enterpriseId");
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");
CREATE INDEX "User_managerId_idx" ON "User"("managerId");
CREATE INDEX "User_projectId_idx" ON "User"("projectId");
CREATE INDEX "User_role_idx" ON "User"("role");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

-- CreateIndex
CREATE UNIQUE INDEX "Project_code_key" ON "Project"("code");
