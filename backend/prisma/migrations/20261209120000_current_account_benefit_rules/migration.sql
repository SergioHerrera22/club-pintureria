ALTER TYPE "BenefitType" ADD VALUE IF NOT EXISTS 'PLAZO_PAGO';
ALTER TABLE "Benefit" ADD COLUMN "isCurrentAccountOnly" BOOLEAN NOT NULL DEFAULT false, ADD COLUMN "minimumPurchase" DECIMAL(12,2), ADD COLUMN "maximumDiscount" DECIMAL(12,2), ADD COLUMN "paymentTermDays" INTEGER, ADD COLUMN "applicableCategories" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[], ADD COLUMN "applicableBrands" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[], ADD COLUMN "applicableProducts" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[], ADD COLUMN "applicableClientIds" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[], ADD COLUMN "stackable" BOOLEAN NOT NULL DEFAULT false, ADD COLUMN "priority" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "Purchase" ADD COLUMN "currentAccountBenefitIds" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[], ADD COLUMN "paymentTermDays" INTEGER;
CREATE INDEX "Benefit_isCurrentAccountOnly_isActive_idx" ON "Benefit"("isCurrentAccountOnly", "isActive");

ALTER TABLE "Purchase" ADD COLUMN "currentAccountBenefitNames" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[], ADD COLUMN "currentAccountDiscount" DECIMAL(12,2) NOT NULL DEFAULT 0;

ALTER TABLE "Purchase" ADD COLUMN "currentAccountPointsMultiplier" DOUBLE PRECISION NOT NULL DEFAULT 1;
