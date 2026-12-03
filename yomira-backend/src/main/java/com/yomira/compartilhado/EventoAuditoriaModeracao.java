package com.yomira.compartilhado;

import java.util.UUID;

public record EventoAuditoriaModeracao(
        UUID responsavelId,
        String papelResponsavel,
        boolean motivoObrigatorio,
        String acao,
        String descricaoBase,
        String motivo
) {
}
