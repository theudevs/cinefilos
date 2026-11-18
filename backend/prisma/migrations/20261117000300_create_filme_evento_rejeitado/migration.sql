CREATE TABLE "FilmeEventoRejeitado" (
    "topico" TEXT NOT NULL,
    "particao" INTEGER NOT NULL,
    "offset" BIGINT NOT NULL,
    "motivo" TEXT NOT NULL,
    "recebidoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "FilmeEventoRejeitado_pkey" PRIMARY KEY ("topico", "particao", "offset")
);
