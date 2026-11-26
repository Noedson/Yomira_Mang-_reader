package com.yomira.leitura;

import java.time.Instant;
import java.util.UUID;

public record DadosProgressoResposta(
        UUID id,
        UUID obraId,
        UUID capituloId,
        int paginaAtual,
        boolean concluido,
        Instant atualizadoEm) {
    public static DadosProgressoResposta reposta(ProgressoLeitura progresso) {
        return new DadosProgressoResposta(
                progresso.getId(),
                progresso.getObraId(),
                progresso.getCapituloId(),
                progresso.getPaginaAtual(),
                progresso.isConcluido(),
                progresso.getAtualizadoEm());
    }

}
