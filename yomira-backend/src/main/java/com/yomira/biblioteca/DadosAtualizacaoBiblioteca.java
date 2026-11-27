package com.yomira.biblioteca;

import jakarta.validation.constraints.NotNull;

public record DadosAtualizacaoBiblioteca(
        @NotNull(message = "O status na biblioteca é obrigatório") StatusBiblioteca status,
        boolean favorito) {

}
