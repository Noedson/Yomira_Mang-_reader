package com.yomira.catalogo;

import java.io.Serializable;
import java.time.Instant;
import java.util.Comparator;
import java.util.List;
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
                boolean ativa,
                List<DadosGeneroResposta> generos,
                Instant criadoEm,
                Instant atualizadoEm

) implements Serializable {
        public static DadoObraResposta resposta(Obra obra) {
                List<DadosGeneroResposta> generoOrdenados = obra.getGeneros().stream()
                                .sorted(Comparator.comparing(Genero::getNome))
                                .map(DadosGeneroResposta::reposta)
                                .toList();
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
                                obra.isAtiva(),
                                generoOrdenados,
                                obra.getCriadoEm(),
                                obra.getAtualizadoEm());
        }
}
