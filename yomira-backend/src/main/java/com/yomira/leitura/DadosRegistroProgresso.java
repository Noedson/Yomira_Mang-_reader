package com.yomira.leitura;

import java.util.UUID;

import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;

public record DadosRegistroProgresso(
        @NotNull(message = "O Identificador do capitulo é obrigatório") UUID capituloId,

        @Min(value = 1, message = "A pagina atual deve ser no minimo 1") int paginaAtual) {

}
