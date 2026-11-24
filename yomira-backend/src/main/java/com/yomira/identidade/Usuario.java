package com.yomira.identidade;

import com.yomira.compartilhado.EntidadeBase;
import jakarta.persistence.Entity;
import jakarta.persistence.Column;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Table;

@Entity
@Table(name = "usuarios")
public class Usuario extends EntidadeBase {

    @Column(name = "nome_exibicao", nullable = false, length = 50)
    private String nomeExibicao;

    @Column(name = "email", nullable = false, unique = true, length = 255)
    private String email;

    @Column(name = "senha_hash", nullable = false, length = 255)
    private String senhaHash;

    @Enumerated(EnumType.STRING)
    @Column(name = "papel", nullable = false, length = 30)
    private PapelUsuario papel;

    @Column(name = "ativo", nullable = false)
    private boolean ativo = true;

    /*
     * Construtores exigidos pela JPA/Hibernate.
     * Mantido como protected para evitar instanciação de usuarios invalidos
     */

    protected Usuario() {
    }

    public Usuario(String nomeExibicao, String email, String senhaHash, PapelUsuario papel) {
        this.nomeExibicao = nomeExibicao;
        this.email = email;
        this.senhaHash = senhaHash;
        this.papel = papel;
    }

    /* Comportamento de Dominio */

    public void alterarNomeExibicao(String novoNomeExibicao) {
        this.nomeExibicao = novoNomeExibicao;
    }

    public void alterarSenhaHash(String novaSenhaHash) {
        this.senhaHash = novaSenhaHash;
    }

    public void alterarPapel(PapelUsuario novoPapel) {
        this.papel = novoPapel;
    }

    public void desativar() {
        this.ativo = false;
    }

    public void ativar() {
        this.ativo = true;
    }

    // Getters

    public String getNomeExibicao() {
        return nomeExibicao;
    }

    public String getEmail() {
        return email;
    }

    public String getSenhaHash() {
        return senhaHash;
    }

    public PapelUsuario getPapel() {
        return papel;
    }

    public boolean isAtivo() {
        return ativo;
    }

}