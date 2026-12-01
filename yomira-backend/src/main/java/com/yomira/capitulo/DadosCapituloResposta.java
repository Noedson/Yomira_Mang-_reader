package com.yomira.capitulo;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import java.util.function.Function;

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

        public static DadosCapituloResposta respostaComUrlAssinada(
                        Capitulo capitulo,
                        Function<String, String> assinadoUrl) {

                List<DadosPaginaCapitulo> paginasDto = capitulo.getPaginas()
                                .stream().map(pagina -> new DadosPaginaCapitulo(pagina.getOrdem(),
                                                assinadoUrl.apply(pagina.getUrlImagem())))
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
