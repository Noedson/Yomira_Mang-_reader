package com.yomira.capitulo;

import java.math.BigDecimal;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record DadosCadastroCapitulo(
        @NotNull(message = "O numero do Capitulo é obrigatório.") @DecimalMin(value = "0.00", message = "O numero do capitulo não pode ser negativo") @Digits(integer = 4, fraction = 2, message = "o número do capitulo dever ter no máximo 4 digitos inteiros e/ou 2 decimais.") BigDecimal numero,
        @Size(max = 150, message = "O titulo do capitulo dever ter no máximo 150 caracteres") String titulo) {

}
