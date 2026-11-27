package com.yomira.administracao;

import jakarta.validation.constraints.Size;

public record DadosSuspensaoUsuario(
        @Size(max = 300, message = "O motivo dever ter no máximo 300 caracteres") String motivo) {

}
