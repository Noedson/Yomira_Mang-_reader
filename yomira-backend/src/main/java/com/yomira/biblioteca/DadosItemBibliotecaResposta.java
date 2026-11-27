package com.yomira.biblioteca;

import java.time.Instant;
import java.util.UUID;

public record DadosItemBibliotecaResposta(
        UUID id,
        UUID obraId,
        StatusBiblioteca status,
        boolean favorito,
        Instant atualizadoEm) {

    public static DadosItemBibliotecaResposta resposta(ItemBiblioteca item) {
        return new DadosItemBibliotecaResposta(
                item.getId(),
                item.getObraId(),
                item.getStatus(),
                item.isFavorito(),
                item.getAtualizadoEm());
    }

}