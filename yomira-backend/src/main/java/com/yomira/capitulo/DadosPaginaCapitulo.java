package com.yomira.capitulo;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record DadosPaginaCapitulo(
        int ordem,
        @NotBlank(message = "A referência da imagem da pagina é obrigatória") @Size(max = 500, message = "A referencia da imagem dever no maximo 500 caracteres") String urlImagem) {

    public static DadosPaginaCapitulo resposta(PaginaCapitulo pagina) {
        return new DadosPaginaCapitulo(pagina.getOrdem(), pagina.getUrlImagem());
    }

}
