package com.yomira.capitulo;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

public record DadosCapituloResposta(
        UUID id,
        UUID obraId,
        BigDecimal numero,
        String titulo,
        List<DadosPaginaCapitulo> paginas,
        Instant criadoEm) {

    public static DadosCapituloResposta resposta(Capitulo capitulo) {
        List<DadosPaginaCapitulo> paginasDto = capitulo.getPaginas()
                .stream()
                .map(DadosPaginaCapitulo::resposta)
                .toList();

        return new DadosCapituloResposta(
                capitulo.getId(),
                capitulo.getObraId(),
                capitulo.getNumero(),
                capitulo.getTitulo(),
                paginasDto,
                capitulo.getCriadoEm());
    }

}
