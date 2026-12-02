package com.yomira.catalogo;

import java.io.Serializable;
import java.util.UUID;

public record DadosGeneroResposta(
        UUID id,
        String nome,
        String slug) implements Serializable {
    public static DadosGeneroResposta reposta(Genero genero) {
        return new DadosGeneroResposta(
                genero.getId(),
                genero.getNome(),
                genero.getSlug());
    }
}
