package com.yomira.notificacoes;

import java.util.UUID;

import com.yomira.compartilhado.EntidadeBase;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Table;

@Entity
@Table(name = "notificacoes")
public class Notificacoes extends EntidadeBase {

    @Column(name = "usuario_id", nullable = false, updatable = false)
    private UUID usuarioId;

    @Column(name = "obra_id", updatable = false)
    private UUID obraId;

    @Enumerated(EnumType.STRING)
    @Column(name = "tipo", nullable = false, updatable = false, length = 50)
    private TipoNotificacao tipo;

    @Column(name = "mensagem", nullable = false, updatable = false, length = 500)
    private String mensagem;

    @Column(name = "lida", nullable = false)
    private boolean lida = false;

    @Column(name = "capitulo_id", updatable = false)
    private UUID capituloId;

    protected Notificacoes() {
    }

    public Notificacoes(UUID usuarioId, UUID obraId, TipoNotificacao tipo, String mensagem) {
        this(usuarioId, obraId, null, tipo, mensagem);
    }

    public Notificacoes(UUID usuarioId, UUID obraId, UUID capituloId, TipoNotificacao tipo, String mensagem) {
        this.usuarioId = usuarioId;
        this.obraId = obraId;
        this.capituloId = capituloId;
        this.tipo = tipo;
        this.mensagem = mensagem;
        this.lida = false;
    }

    public void marcarComoLida() {
        this.lida = true;
    }

    public UUID getUsuarioId() {
        return usuarioId;
    }

    public UUID getObraId() {
        return obraId;
    }

    public TipoNotificacao getTipo() {
        return tipo;
    }

    public String getMensagem() {
        return mensagem;
    }

    public boolean isLida() {
        return lida;
    }

    public UUID getCapituloId() {
        return capituloId;
    }

}
