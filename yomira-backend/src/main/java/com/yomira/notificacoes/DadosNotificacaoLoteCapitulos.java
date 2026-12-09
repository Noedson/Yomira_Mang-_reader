package com.yomira.notificacoes;

import java.math.BigDecimal;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import java.util.UUID;

public record DadosNotificacaoLoteCapitulos(
                @Min(value = 1, message = "A quantidade de capítulos deve ser pelo menos 1") int quantidade,
                @NotNull(message = "O número do capitulo inicial é obrigatório") @DecimalMin(value = "0.00", message = "o npumero inicial não pode ser negativo") BigDecimal numeroInicial,
                @NotNull(message = "O número do capitulo final é obrigatório.") @DecimalMin(value = "0.00", message = "O númro final não pode ser negativo") BigDecimal numeroFinal,
                UUID capituloInicialId) {

}
