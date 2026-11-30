CREATE TABLE "FilmeOutbox" (
    "eventId" UUID NOT NULL,
    "filmeId" INTEGER NOT NULL,
    "tipo" TEXT NOT NULL,
    "versao" INTEGER NOT NULL,
    "payload" JSONB NOT NULL,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "publicadoEm" TIMESTAMP(3),
    "tentativas" INTEGER NOT NULL DEFAULT 0,
    "proximaTentativaEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "leaseAte" TIMESTAMP(3),
    "leaseId" UUID,

    CONSTRAINT "FilmeOutbox_pkey" PRIMARY KEY ("eventId")
);

CREATE INDEX "FilmeOutbox_publicadoEm_proximaTentativaEm_leaseAte_idx"
    ON "FilmeOutbox"("publicadoEm", "proximaTentativaEm", "leaseAte");
