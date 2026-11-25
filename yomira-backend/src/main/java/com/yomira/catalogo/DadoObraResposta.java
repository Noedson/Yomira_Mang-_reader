package com.yomira.catalogo;

import java.time.Instant;
import java.util.UUID;

public record DadoObraResposta(
        UUID id,
        String titulo,
        String slug,
        String sinopse,
        String autor,
        String artista,
        TipoObra tipo,
        StatusObra status,
        String urlCapa, // Não faz sentido ter uma url,
        Instant criadoEm,
        Instant atualizadoEm

) {
    public static DadoObraResposta resposta(Obra obra) {
        return new DadoObraResposta(
                obra.getId(),
                obra.getTitulo(),
                obra.getSlug(),
                obra.getSinopse(),
                obra.getAutor(),
                obra.getArtista(),
                obra.getTipo(),
                obra.getStatus(),
                obra.getUrlCapa(), // Não faz sentido ter url
                obra.getCriadoEm(),
                obra.getAtualizadoEm());
    }
}
