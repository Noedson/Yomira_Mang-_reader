package com.yomira.capitulo;

import java.util.Objects;

import jakarta.persistence.Column;
import jakarta.persistence.Embeddable;

@Embeddable
public class PaginaCapitulo {

    @Column(name = "ordem", nullable = false)
    private int ordem;

    @Column(name = "url_imagem", nullable = false, length = 500)
    private String urlImagem;

    protected PaginaCapitulo() {
    }

    public PaginaCapitulo(int ordem, String urlImagem) {

        this.ordem = ordem;
        this.urlImagem = urlImagem;
    }

    // Getters
    public int getOrdem() {
        return ordem;
    }

    public String getUrlImagem() {
        return urlImagem;
    }

    @Override
    public boolean equals(Object o) {
        if (this == o)
            return true;
        if (o == null || getClass() != o.getClass())
            return false;
        PaginaCapitulo that = (PaginaCapitulo) o;
        return ordem == that.ordem && Objects.equals(urlImagem, that.urlImagem);
    }

    @Override
    public int hashCode() {
        return Objects.hash(ordem, urlImagem);
    }

}
