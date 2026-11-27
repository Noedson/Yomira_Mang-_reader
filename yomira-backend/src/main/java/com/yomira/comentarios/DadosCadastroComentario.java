package com.yomira.comentarios;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Size;

public record DadosCadastroComentario(
        @Size(min = 1, max = 1000, message = "O comentário dever ter entre 1 a 1000") String texto,

        @Min(value = 1, message = "A nota minima é 1 estrelas") @Max(value = 5, message = "A nota maxima é 5 estrelas") Integer nota) {

}
