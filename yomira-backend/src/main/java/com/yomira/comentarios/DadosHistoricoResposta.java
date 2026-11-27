package com.yomira.comentarios;

import java.time.Instant;

public record DadosHistoricoResposta(
        String textoAnterior,
        Integer notaAnterior,
        Instant editadoEm) {
    public static DadosHistoricoResposta resposta(HistoricoEdicaoComentario historico) {
        return new DadosHistoricoResposta(
                historico.getTextoAnterior(),
                historico.getNotaAnterior(),
                historico.getEditadoEm());
    }
}