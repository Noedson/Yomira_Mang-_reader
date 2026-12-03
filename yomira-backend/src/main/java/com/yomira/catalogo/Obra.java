package com.yomira.catalogo;

import com.yomira.compartilhado.EntidadeBase;

import java.util.Collections;
import java.util.HashSet;
import java.util.Set;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.JoinTable;
import jakarta.persistence.ManyToMany;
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

    @Column(name = "ativa", nullable = false)
    private boolean ativa = true;

    @ManyToMany(fetch = FetchType.LAZY)
    @JoinTable(name = "obras_generos", joinColumns = @JoinColumn(name = "obra_id"), inverseJoinColumns = @JoinColumn(name = "genero_id"))
    private Set<Genero> generos = new HashSet<>();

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

    public void desativar() {
        this.ativa = false;
    }

    public void reativar() {
        this.ativa = true;
    }

    public void definirGeneros(Set<Genero> novosGeneros) {
        this.generos.clear();
        if (novosGeneros != null) {
            this.generos.addAll(novosGeneros);
        }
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

    public Set<Genero> getGeneros() {
        return Collections.unmodifiableSet(generos);
    }

    public boolean isAtiva() {
        return ativa;
    }

}
