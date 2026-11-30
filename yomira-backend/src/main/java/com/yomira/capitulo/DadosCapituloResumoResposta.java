package com.yomira.capitulo;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

public record DadosCapituloResumoResposta(
        UUID id,
        UUID obraId,
        BigDecimal numero,
        String titulo,
        Instant criadoEm) {
    public static DadosCapituloResumoResposta resposta(Capitulo capitulo) {
        return new DadosCapituloResumoResposta(
                capitulo.getId(),
                capitulo.getObraId(),
                capitulo.getNumero(),
                capitulo.getTitulo(),
                capitulo.getCriadoEm());
    }
}
