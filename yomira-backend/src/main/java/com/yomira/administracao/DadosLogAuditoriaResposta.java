package com.yomira.administracao;

import java.time.Instant;
import java.util.UUID;

public record DadosLogAuditoriaResposta(
        UUID id,
        UUID responsavelId,
        UUID alvoUsuario,
        TipoAcaoAuditoria acao,
        String detalhes,
        Instant criadoEm) {

    public static DadosLogAuditoriaResposta resposta(LogAuditoriaAdmin log) {
        return new DadosLogAuditoriaResposta(
                log.getId(),
                log.getResponsavelId(),
                log.getAlvoUsuarioId(),
                log.getAcao(),
                log.getDetalhes(),
                log.getCriadoEm());
    }

}
