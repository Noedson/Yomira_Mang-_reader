package com.yomira.administracao;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record DadosModoAlteracaoPlataforma(
        @NotNull(message = "O modo de operacao é Obrigatório") ModoOperacaoPlataforma modo,
        @Size(max = 300, message = "O motivo dever ter no máxomo 300 caracteres") String motivo) {
}
