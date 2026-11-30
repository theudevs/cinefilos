CREATE TABLE "FilmeNotificacao" (
    "eventId" UUID NOT NULL,
    "filmeId" INTEGER NOT NULL,
    "titulo" TEXT NOT NULL,
    "ocorridoEm" TIMESTAMP(3) NOT NULL,
    "projetadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "offset" BIGINT NOT NULL,

    CONSTRAINT "FilmeNotificacao_pkey" PRIMARY KEY ("eventId")
);

CREATE UNIQUE INDEX "FilmeNotificacao_offset_key"
    ON "FilmeNotificacao"("offset");
