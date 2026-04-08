-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_User" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "enterpriseId" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "firstName" TEXT NOT NULL,
    "lastName" TEXT NOT NULL,
    "role" TEXT NOT NULL DEFAULT 'EMPLOYEE',
    "projectId" TEXT,
    "managerId" TEXT,
    "department" TEXT,
    "position" TEXT,
    "hireDate" DATETIME NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "pendingDeletion" BOOLEAN NOT NULL DEFAULT false,
    "emailVerified" BOOLEAN NOT NULL DEFAULT false,
    "mustChangePassword" BOOLEAN NOT NULL DEFAULT false,
    "verificationToken" TEXT,
    "verificationExpiry" DATETIME,
    "lastLoginAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "User_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "User_managerId_fkey" FOREIGN KEY ("managerId") REFERENCES "User" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_User" ("active", "createdAt", "department", "email", "emailVerified", "enterpriseId", "firstName", "hireDate", "id", "lastLoginAt", "lastName", "managerId", "mustChangePassword", "passwordHash", "position", "projectId", "role", "updatedAt", "verificationExpiry", "verificationToken") SELECT "active", "createdAt", "department", "email", "emailVerified", "enterpriseId", "firstName", "hireDate", "id", "lastLoginAt", "lastName", "managerId", "mustChangePassword", "passwordHash", "position", "projectId", "role", "updatedAt", "verificationExpiry", "verificationToken" FROM "User";
DROP TABLE "User";
ALTER TABLE "new_User" RENAME TO "User";
CREATE UNIQUE INDEX "User_enterpriseId_key" ON "User"("enterpriseId");
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");
CREATE INDEX "User_managerId_idx" ON "User"("managerId");
CREATE INDEX "User_projectId_idx" ON "User"("projectId");
CREATE INDEX "User_role_idx" ON "User"("role");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
