package com.yomira.catalogo;

import com.yomira.compartilhado.EntidadeBase;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;

@Entity
@Table(name = "generos")
public class Genero extends EntidadeBase {

    @Column(name = "nome", nullable = false, unique = true, length = 60)
    private String nome;

    @Column(name = "slug", nullable = false, unique = true, length = 70)
    private String slug;

    /**
     * Construtor do JPA/Hibernate
     */

    protected Genero() {
    }

    public Genero(String nome, String slug) {
        this.nome = nome;
        this.slug = slug;
    }

    public void renomear(String novoNome, String novoSlug) {
        this.nome = novoNome;
        this.slug = novoSlug;
    }

    public String getNome() {
        return nome;
    }

    public String getSlug() {
        return slug;
    }

}
