-- CUIT pertenece a la cuenta corriente, no al cliente identificado por DNI.
-- Es nullable para no exigir CUIT a clientes comunes ni a cuentas históricas.
ALTER TABLE "CurrentAccount" ADD COLUMN "cuit" TEXT;

-- El CUIT, cuando se informa, identifica de forma única la cuenta corriente.
CREATE UNIQUE INDEX "CurrentAccount_cuit_key" ON "CurrentAccount"("cuit");
CREATE INDEX "CurrentAccount_cuit_idx" ON "CurrentAccount"("cuit");
