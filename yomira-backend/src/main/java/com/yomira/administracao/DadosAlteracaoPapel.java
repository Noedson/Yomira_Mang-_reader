package com.yomira.administracao;

import com.yomira.identidade.PapelUsuario;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record DadosAlteracaoPapel(
        @NotNull(message = "O novo papel é Obrigatório") PapelUsuario novoPapel,
        @Size(max = 300, message = "O motivo deve ter no máximo 300 caracteres") String motivo) {

}
