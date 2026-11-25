package com.yomira.catalogo;

import com.yomira.compartilhado.EntidadeBase;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Table;

@Entity
@Table(name = "obras")
public class Obra extends EntidadeBase {

    @Column(name = "titulo", nullable = false, length = 150)
    private String titulo;

    @Column(name = "slug", nullable = false, unique = true, length = 150)
    private String slug;

    @Column(name = "sinopse", columnDefinition = "TEXT")
    private String sinopse;

    @Column(name = "autor", length = 100)
    private String autor;

    @Column(name = "artista", length = 100)
    private String artista;

    @Enumerated(EnumType.STRING)
    @Column(name = "tipo", nullable = false, length = 50)
    private TipoObra tipo;

    @Enumerated(EnumType.STRING)
    @Column(name = "status", nullable = false, length = 50)
    private StatusObra status;

    @Column(name = "url_capa", length = 500)
    private String urlCapa;

    /**
     * Construtor exigido pelo JPA/Hibernate
     */

    protected Obra() {
    }

    public Obra(
            String titulo,
            String slug,
            String sinopse,
            String autor,
            String artista,
            TipoObra tipo,
            StatusObra status

    ) {
        this.titulo = titulo;
        this.slug = slug;
        this.sinopse = sinopse;
        this.autor = autor;
        this.artista = artista;
        this.tipo = tipo;
        this.status = status;

        this.atualizarMetadados(titulo, slug, sinopse, autor, artista, tipo, status);
    }

    // --- Comportamento de Dominio (Edição restrita à Moderação/Administração)
    public void atualizarMetadados(
            String titulo,
            String slug,
            String sinopse,
            String autor,
            String artista,
            TipoObra tipo,
            StatusObra status) {
        this.titulo = titulo;
        this.slug = slug;
        this.sinopse = sinopse;
        this.autor = autor;
        this.artista = artista;
        this.tipo = tipo;
        this.status = status;

    }

    public void atualizarCapa(String novaUrlCapaGeradaPeloStorage) {
        this.urlCapa = novaUrlCapaGeradaPeloStorage;
    }

    public String getTitulo() {
        return titulo;
    }

    public String getSlug() {
        return slug;
    }

    public String getSinopse() {
        return sinopse;
    }

    public String getAutor() {
        return autor;
    }

    public String getArtista() {
        return artista;
    }

    public TipoObra getTipo() {
        return tipo;
    }

    public StatusObra getStatus() {
        return status;
    }

    public String getUrlCapa() {
        return urlCapa;
    }

}
