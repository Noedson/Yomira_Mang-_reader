package com.yomira.catalogo;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record DadosCadastroObra(
        @NotBlank(message = "O Titulo da obra é obrgatório.") @Size(min = 1, max = 150, message = "o Titulo dever ter entre 1 a 150 caracteres.") String titulo,

        @Size(max = 2000, message = "A sinopse deve ter no máximo 2000 caracteres.") String sinopse,

        @Size(max = 100, message = "O nome do Autor deve ter no máximo 100 caracteres") String autor,

        @Size(max = 100, message = "O nome do artista deve ter no máximo 100 caracteres") String artista,

        @NotNull(message = "O tipo da obra é Obrigatório") TipoObra tipo,

        @NotNull(message = "O status da obra é obrigatório") StatusObra status

) {
}
