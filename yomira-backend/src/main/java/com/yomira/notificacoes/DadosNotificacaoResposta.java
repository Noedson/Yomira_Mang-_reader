package com.yomira.notificacoes;

import java.time.Instant;
import java.util.UUID;

import com.yomira.catalogo.DadoObraResposta;

public record DadosNotificacaoResposta(
        UUID id,
        UUID obraId,
        UUID capituloId,
        String tituloObra,
        String slugObra,
        String urlCapa,
        TipoNotificacao tipo,
        String mensagem,
        boolean lida,
        Instant criadoEm) {

    public static DadosNotificacaoResposta resposta(Notificacoes notificacoes, DadoObraResposta obra) {
        return new DadosNotificacaoResposta(
                notificacoes.getId(),
                notificacoes.getObraId(),
                notificacoes.getCapituloId(),
                obra != null ? obra.titulo() : null,
                obra != null ? obra.slug() : null,
                obra != null ? obra.urlCapa() : null,
                notificacoes.getTipo(),
                notificacoes.getMensagem(),
                notificacoes.isLida(),
                notificacoes.getCriadoEm());
    }

}
