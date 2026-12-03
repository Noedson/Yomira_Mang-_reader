package com.yomira.catalogo;

import jakarta.validation.constraints.Size;

public record DadosMotivoObra(
        @Size(max = 500, message = "O motivo deve ter mo máxomo 500 caracteres") String motivo) {

}
