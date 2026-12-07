CREATE TYPE "AccountStatementImportStatus" AS ENUM (
  'SUBIDO', 'PROCESANDO', 'VALIDADO', 'OBSERVADO', 'CONFIRMADO', 'RECHAZADO'
);

CREATE TABLE "AccountStatementImport" (
  "id" TEXT NOT NULL,
  "accountId" TEXT NOT NULL,
  "sha256" TEXT NOT NULL,
  "originalName" TEXT NOT NULL,
  "storageKey" TEXT NOT NULL,
  "mimeType" TEXT NOT NULL,
  "fileSize" INTEGER NOT NULL,
  "reportDate" TIMESTAMP(3),
  "periodFrom" TIMESTAMP(3),
  "periodTo" TIMESTAMP(3),
  "status" "AccountStatementImportStatus" NOT NULL DEFAULT 'SUBIDO',
  "isHistorical" BOOLEAN NOT NULL DEFAULT false,
  "validation" JSONB,
  "uploadedById" TEXT NOT NULL,
  "confirmedAt" TIMESTAMP(3),
  "confirmedById" TEXT,
  "rejectionReason" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "AccountStatementImport_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "AccountStatementMovement" (
  "id" TEXT NOT NULL,
  "importId" TEXT NOT NULL,
  "sequence" INTEGER NOT NULL,
  "pageNumber" INTEGER NOT NULL,
  "movementDate" TIMESTAMP(3),
  "documentType" TEXT NOT NULL,
  "documentNumber" TEXT,
  "installment" TEXT,
  "dueDate" TIMESTAMP(3),
  "daysOverdue" INTEGER,
  "debit" DECIMAL(18,2) NOT NULL DEFAULT 0,
  "credit" DECIMAL(18,2) NOT NULL DEFAULT 0,
  "balance" DECIMAL(18,2) NOT NULL,
  "rawText" TEXT,
  CONSTRAINT "AccountStatementMovement_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "AccountStatementSnapshot" (
  "id" TEXT NOT NULL,
  "importId" TEXT NOT NULL,
  "openingBalance" DECIMAL(18,2) NOT NULL,
  "totalDebits" DECIMAL(18,2) NOT NULL,
  "totalCredits" DECIMAL(18,2) NOT NULL,
  "closingBalance" DECIMAL(18,2) NOT NULL,
  "calculatedBalance" DECIMAL(18,2) NOT NULL,
  "difference" DECIMAL(18,2) NOT NULL,
  "movementCount" INTEGER NOT NULL,
  "pageCount" INTEGER NOT NULL,
  "isValid" BOOLEAN NOT NULL DEFAULT false,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "AccountStatementSnapshot_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "AccountStatementImport_sha256_key" ON "AccountStatementImport"("sha256");
CREATE INDEX "AccountStatementImport_accountId_createdAt_idx" ON "AccountStatementImport"("accountId", "createdAt");
CREATE INDEX "AccountStatementImport_accountId_reportDate_idx" ON "AccountStatementImport"("accountId", "reportDate");
CREATE INDEX "AccountStatementImport_status_createdAt_idx" ON "AccountStatementImport"("status", "createdAt");
CREATE UNIQUE INDEX "AccountStatementMovement_importId_sequence_key" ON "AccountStatementMovement"("importId", "sequence");
CREATE INDEX "AccountStatementMovement_importId_pageNumber_idx" ON "AccountStatementMovement"("importId", "pageNumber");
CREATE INDEX "AccountStatementMovement_documentNumber_idx" ON "AccountStatementMovement"("documentNumber");
CREATE UNIQUE INDEX "AccountStatementSnapshot_importId_key" ON "AccountStatementSnapshot"("importId");

ALTER TABLE "AccountStatementImport"
  ADD CONSTRAINT "AccountStatementImport_accountId_fkey"
  FOREIGN KEY ("accountId") REFERENCES "CurrentAccount"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "AccountStatementMovement"
  ADD CONSTRAINT "AccountStatementMovement_importId_fkey"
  FOREIGN KEY ("importId") REFERENCES "AccountStatementImport"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "AccountStatementSnapshot"
  ADD CONSTRAINT "AccountStatementSnapshot_importId_fkey"
  FOREIGN KEY ("importId") REFERENCES "AccountStatementImport"("id") ON DELETE CASCADE ON UPDATE CASCADE;
