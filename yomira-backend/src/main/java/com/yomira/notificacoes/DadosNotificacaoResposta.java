package com.yomira.notificacoes;

import java.time.Instant;
import java.util.UUID;

public record DadosNotificacaoResposta(
        UUID id,
        UUID obraId,
        TipoNotificacao tipo,
        String mensagem,
        boolean lida,
        Instant criadoEm) {

    public static DadosNotificacaoResposta resposta(Notificacoes notificacoes) {
        return new DadosNotificacaoResposta(
                notificacoes.getId(),
                notificacoes.getObraId(),
                notificacoes.getTipo(),
                notificacoes.getMensagem(),
                notificacoes.isLida(),
                notificacoes.getCriadoEm());
    }

}
