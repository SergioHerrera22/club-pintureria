-- Completa el esquema de cuentas corrientes y agrega controles independientes.
-- Los beneficios quedan habilitados por defecto: marcar una cuenta como "no al día"
-- no suspende nada automáticamente; administración decide cada restricción.

ALTER TABLE "CurrentAccount"
  ADD COLUMN IF NOT EXISTS "cuit" TEXT,
  ADD COLUMN IF NOT EXISTS "razonSocial" TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS "alDia" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS "discountsEnabled" BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS "termsEnabled" BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS "otherBenefitsEnabled" BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS "canRedeemProducts" BOOLEAN NOT NULL DEFAULT true;

CREATE UNIQUE INDEX IF NOT EXISTS "CurrentAccount_cuit_key" ON "CurrentAccount"("cuit");
CREATE INDEX IF NOT EXISTS "CurrentAccount_cuit_idx" ON "CurrentAccount"("cuit");
