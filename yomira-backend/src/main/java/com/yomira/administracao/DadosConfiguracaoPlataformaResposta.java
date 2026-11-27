package com.yomira.administracao;

import java.time.Instant;
import java.util.UUID;

public record DadosConfiguracaoPlataformaResposta(
        ModoOperacaoPlataforma modoOperacao,
        Instant atualizadoEm,
        UUID atualizadoPor) {

    public static DadosConfiguracaoPlataformaResposta resposta(ConfiguracaPlataforma configuracao) {
        return new DadosConfiguracaoPlataformaResposta(
                configuracao.getModoOperacaoPlataforma(),
                configuracao.getAtualizadoEm(),
                configuracao.getAtualizadoPor());
    }

}
