package com.yomira.catalogo;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record DadosCadastroGenero(
        @NotBlank(message = "O nome do gênero é ogrigatório") @Size(min = 2, max = 60, message = "O nomedo gênero dever ter entre 2 a 60 caracteres") String nome) {

}
