PRAGMA foreign_keys=OFF;
BEGIN IMMEDIATE;

-- CreateTable
CREATE TABLE "FinancialRequest" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "memberId" TEXT NOT NULL,
    "groupId" TEXT NOT NULL,
    "clientId" TEXT NOT NULL,
    "payloadHash" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "amountPaise" INTEGER NOT NULL,
    "month" INTEGER,
    "year" INTEGER,
    "paymentDate" DATETIME,
    "purpose" TEXT,
    "durationMonths" INTEGER,
    "loanId" TEXT,
    "interestRate" REAL,
    "interestPaise" INTEGER,
    "receipt" BLOB,
    "receiptMime" TEXT,
    "receiptKey" TEXT,
    "paymentReference" TEXT,
    "paymentReferenceKey" TEXT,
    "savingsPeriodKey" TEXT,
    "receiptVerifiedAt" DATETIME,
    "rejectionReason" TEXT,
    "postedRecordId" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "FinancialRequest_memberId_fkey" FOREIGN KEY ("memberId") REFERENCES "Member" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "FinancialRequest_groupId_fkey" FOREIGN KEY ("groupId") REFERENCES "Group" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "FinancialRequest_loanId_fkey" FOREIGN KEY ("loanId") REFERENCES "Loan" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Notification" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "requestId" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "event" TEXT NOT NULL,
    "readAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Notification_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "AuditLog" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "actorId" TEXT NOT NULL,
    "actorName" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "targetId" TEXT NOT NULL,
    "detail" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- RedefineTables
-- Abort before conversion if a legacy amount cannot fit in a Prisma Int.
CREATE TEMP TABLE phase2_amount_check (valid INTEGER CHECK(valid = 1));
INSERT INTO phase2_amount_check SELECT 0 FROM "Group" WHERE ROUND("monthlyContribution" * 100) NOT BETWEEN -2147483648 AND 2147483647 LIMIT 1;
INSERT INTO phase2_amount_check SELECT 0 FROM "Member" WHERE ROUND("monthlyContribution" * 100) NOT BETWEEN -2147483648 AND 2147483647 LIMIT 1;
INSERT INTO phase2_amount_check SELECT 0 FROM "Loan" WHERE ROUND("amountRepaid" * 100) NOT BETWEEN -2147483648 AND 2147483647 OR ROUND("interestAmount" * 100) NOT BETWEEN -2147483648 AND 2147483647 OR ROUND("outstandingAmount" * 100) NOT BETWEEN -2147483648 AND 2147483647 OR ROUND("principalAmount" * 100) NOT BETWEEN -2147483648 AND 2147483647 OR ROUND("totalPayable" * 100) NOT BETWEEN -2147483648 AND 2147483647 LIMIT 1;
INSERT INTO phase2_amount_check SELECT 0 FROM "Setting" WHERE ROUND("maxLoanAmount" * 100) NOT BETWEEN -2147483648 AND 2147483647 LIMIT 1;
INSERT INTO phase2_amount_check SELECT 0 FROM "Savings" WHERE ROUND("amount" * 100) NOT BETWEEN -2147483648 AND 2147483647 LIMIT 1;
INSERT INTO phase2_amount_check SELECT 0 FROM "Repayment" WHERE ROUND("amount" * 100) NOT BETWEEN -2147483648 AND 2147483647 LIMIT 1;
INSERT INTO phase2_amount_check SELECT 0 FROM "Transaction" WHERE ROUND("amount" * 100) NOT BETWEEN -2147483648 AND 2147483647 LIMIT 1;
DROP TABLE phase2_amount_check;
CREATE TABLE "new_Group" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "groupCode" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "formationDate" DATETIME NOT NULL,
    "monthlyContribution" INTEGER NOT NULL,
    "bankReference" TEXT NOT NULL,
    "description" TEXT,
    "status" TEXT NOT NULL DEFAULT 'Active',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);
INSERT INTO "new_Group" ("bankReference", "createdAt", "description", "formationDate", "groupCode", "id", "monthlyContribution", "name", "status", "updatedAt") SELECT "bankReference", "createdAt", "description", "formationDate", "groupCode", "id", CAST(ROUND("monthlyContribution" * 100) AS INTEGER), "name", "status", "updatedAt" FROM "Group";
DROP TABLE "Group";
ALTER TABLE "new_Group" RENAME TO "Group";
CREATE UNIQUE INDEX "Group_groupCode_key" ON "Group"("groupCode");
CREATE TABLE "new_Loan" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "loanCode" TEXT NOT NULL,
    "memberId" TEXT NOT NULL,
    "groupId" TEXT NOT NULL,
    "principalAmount" INTEGER NOT NULL,
    "interestRate" REAL NOT NULL DEFAULT 1.0,
    "interestAmount" INTEGER NOT NULL,
    "totalPayable" INTEGER NOT NULL,
    "amountRepaid" INTEGER NOT NULL DEFAULT 0,
    "outstandingAmount" INTEGER NOT NULL,
    "loanDate" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "purpose" TEXT NOT NULL,
    "repaymentDuration" INTEGER NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'Active',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Loan_memberId_fkey" FOREIGN KEY ("memberId") REFERENCES "Member" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "Loan_groupId_fkey" FOREIGN KEY ("groupId") REFERENCES "Group" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
INSERT INTO "new_Loan" ("amountRepaid", "createdAt", "groupId", "id", "interestAmount", "interestRate", "loanCode", "loanDate", "memberId", "outstandingAmount", "principalAmount", "purpose", "repaymentDuration", "status", "totalPayable", "updatedAt") SELECT CAST(ROUND("amountRepaid" * 100) AS INTEGER), "createdAt", "groupId", "id", CAST(ROUND("interestAmount" * 100) AS INTEGER), "interestRate", "loanCode", "loanDate", "memberId", CAST(ROUND("outstandingAmount" * 100) AS INTEGER), CAST(ROUND("principalAmount" * 100) AS INTEGER), "purpose", "repaymentDuration", "status", CAST(ROUND("totalPayable" * 100) AS INTEGER), "updatedAt" FROM "Loan";
DROP TABLE "Loan";
ALTER TABLE "new_Loan" RENAME TO "Loan";
CREATE UNIQUE INDEX "Loan_loanCode_key" ON "Loan"("loanCode");
CREATE TABLE "new_Member" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "memberCode" TEXT NOT NULL,
    "groupId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "address" TEXT NOT NULL,
    "joinDate" DATETIME NOT NULL,
    "monthlyContribution" INTEGER NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'Active',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Member_groupId_fkey" FOREIGN KEY ("groupId") REFERENCES "Group" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
INSERT INTO "new_Member" ("address", "createdAt", "groupId", "id", "joinDate", "memberCode", "monthlyContribution", "name", "phone", "status", "updatedAt") SELECT "address", "createdAt", "groupId", "id", "joinDate", "memberCode", CAST(ROUND("monthlyContribution" * 100) AS INTEGER), "name", "phone", "status", "updatedAt" FROM "Member";
DROP TABLE "Member";
ALTER TABLE "new_Member" RENAME TO "Member";
CREATE UNIQUE INDEX "Member_memberCode_key" ON "Member"("memberCode");
CREATE TABLE "new_Repayment" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "repaymentCode" TEXT NOT NULL,
    "loanId" TEXT NOT NULL,
    "memberId" TEXT NOT NULL,
    "groupId" TEXT NOT NULL,
    "amount" INTEGER NOT NULL,
    "paymentDate" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Repayment_loanId_fkey" FOREIGN KEY ("loanId") REFERENCES "Loan" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "Repayment_memberId_fkey" FOREIGN KEY ("memberId") REFERENCES "Member" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "Repayment_groupId_fkey" FOREIGN KEY ("groupId") REFERENCES "Group" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
INSERT INTO "new_Repayment" ("amount", "createdAt", "groupId", "id", "loanId", "memberId", "paymentDate", "repaymentCode") SELECT CAST(ROUND("amount" * 100) AS INTEGER), "createdAt", "groupId", "id", "loanId", "memberId", "paymentDate", "repaymentCode" FROM "Repayment";
DROP TABLE "Repayment";
ALTER TABLE "new_Repayment" RENAME TO "Repayment";
CREATE UNIQUE INDEX "Repayment_repaymentCode_key" ON "Repayment"("repaymentCode");
CREATE TABLE "new_Savings" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "memberId" TEXT NOT NULL,
    "groupId" TEXT NOT NULL,
    "month" INTEGER NOT NULL,
    "year" INTEGER NOT NULL,
    "amount" INTEGER NOT NULL,
    "paymentDate" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "status" TEXT NOT NULL DEFAULT 'Paid',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Savings_memberId_fkey" FOREIGN KEY ("memberId") REFERENCES "Member" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "Savings_groupId_fkey" FOREIGN KEY ("groupId") REFERENCES "Group" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
INSERT INTO "new_Savings" ("amount", "createdAt", "groupId", "id", "memberId", "month", "paymentDate", "status", "year") SELECT CAST(ROUND("amount" * 100) AS INTEGER), "createdAt", "groupId", "id", "memberId", "month", "paymentDate", "status", "year" FROM "Savings";
DROP TABLE "Savings";
ALTER TABLE "new_Savings" RENAME TO "Savings";
CREATE INDEX "Savings_groupId_year_month_idx" ON "Savings"("groupId", "year", "month");
CREATE UNIQUE INDEX "Savings_memberId_month_year_key" ON "Savings"("memberId", "month", "year");
CREATE TABLE "new_Setting" (
    "id" TEXT NOT NULL PRIMARY KEY DEFAULT 'global-settings',
    "ngoName" TEXT NOT NULL DEFAULT 'Women Empowerment Community Initiative',
    "address" TEXT NOT NULL DEFAULT 'Christ University Extension Center, Hosur Road, Bengaluru, Karnataka 560029',
    "phone" TEXT NOT NULL DEFAULT '+91 80 4012 9100',
    "email" TEXT NOT NULL DEFAULT 'contact@womenshg.org',
    "defaultInterestRate" REAL NOT NULL DEFAULT 1.0,
    "maxLoanAmount" INTEGER NOT NULL DEFAULT 5000000,
    "updatedAt" DATETIME NOT NULL
);
INSERT INTO "new_Setting" ("address", "defaultInterestRate", "email", "id", "maxLoanAmount", "ngoName", "phone", "updatedAt") SELECT "address", "defaultInterestRate", "email", "id", CAST(ROUND("maxLoanAmount" * 100) AS INTEGER), "ngoName", "phone", "updatedAt" FROM "Setting";
DROP TABLE "Setting";
ALTER TABLE "new_Setting" RENAME TO "Setting";
CREATE TABLE "new_Transaction" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "transactionCode" TEXT NOT NULL,
    "memberId" TEXT,
    "groupId" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "amount" INTEGER NOT NULL,
    "referenceId" TEXT,
    "date" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "status" TEXT NOT NULL DEFAULT 'Completed',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Transaction_memberId_fkey" FOREIGN KEY ("memberId") REFERENCES "Member" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "Transaction_groupId_fkey" FOREIGN KEY ("groupId") REFERENCES "Group" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
INSERT INTO "new_Transaction" ("amount", "createdAt", "date", "groupId", "id", "memberId", "referenceId", "status", "transactionCode", "type") SELECT CAST(ROUND("amount" * 100) AS INTEGER), "createdAt", "date", "groupId", "id", "memberId", "referenceId", "status", "transactionCode", "type" FROM "Transaction";
DROP TABLE "Transaction";
ALTER TABLE "new_Transaction" RENAME TO "Transaction";
CREATE UNIQUE INDEX "Transaction_transactionCode_key" ON "Transaction"("transactionCode");
CREATE INDEX "Transaction_groupId_date_idx" ON "Transaction"("groupId", "date");
CREATE INDEX "Transaction_type_idx" ON "Transaction"("type");
CREATE INDEX "Transaction_memberId_date_idx" ON "Transaction"("memberId", "date");
CREATE TABLE "new_User" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "role" TEXT NOT NULL DEFAULT 'ADMIN',
    "memberId" TEXT,
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "tokenVersion" INTEGER NOT NULL DEFAULT 0,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "User_memberId_fkey" FOREIGN KEY ("memberId") REFERENCES "Member" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
INSERT INTO "new_User" ("createdAt", "email", "id", "name", "passwordHash", "role") SELECT "createdAt", "email", "id", "name", "passwordHash", "role" FROM "User";
DROP TABLE "User";
ALTER TABLE "new_User" RENAME TO "User";
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");
CREATE UNIQUE INDEX "User_memberId_key" ON "User"("memberId");

-- CreateIndex
CREATE UNIQUE INDEX "FinancialRequest_receiptKey_key" ON "FinancialRequest"("receiptKey");

-- CreateIndex
CREATE UNIQUE INDEX "FinancialRequest_savingsPeriodKey_key" ON "FinancialRequest"("savingsPeriodKey");

-- CreateIndex
CREATE INDEX "FinancialRequest_status_createdAt_idx" ON "FinancialRequest"("status", "createdAt");

-- CreateIndex
CREATE INDEX "FinancialRequest_memberId_createdAt_idx" ON "FinancialRequest"("memberId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "FinancialRequest_memberId_clientId_key" ON "FinancialRequest"("memberId", "clientId");

-- CreateIndex
CREATE INDEX "Notification_userId_createdAt_idx" ON "Notification"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "AuditLog_createdAt_idx" ON "AuditLog"("createdAt");


CREATE UNIQUE INDEX "FinancialRequest_paymentReferenceKey_key" ON "FinancialRequest"("paymentReferenceKey");
CREATE TEMP TABLE phase2_fk_check (valid INTEGER CHECK(valid = 1));
INSERT INTO phase2_fk_check SELECT 0 FROM pragma_foreign_key_check LIMIT 1;
DROP TABLE phase2_fk_check;
COMMIT;
PRAGMA foreign_keys=ON;
