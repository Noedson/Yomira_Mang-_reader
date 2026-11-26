package com.yomira.leitura;

import java.util.UUID;

import com.yomira.compartilhado.EntidadeBase;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;

@Entity
@Table(name = "progresso_leitura", uniqueConstraints = {
        @UniqueConstraint(name = "uk_progressos_usuario_obra", columnNames = {
                "usuario_id",
                "obra_id"
        })
})
public class ProgressoLeitura extends EntidadeBase {

    @Column(name = "usuario_id", nullable = false, updatable = false)
    private UUID usuarioId;

    @Column(name = "obra_id", nullable = false, updatable = false)
    private UUID obraId;

    @Column(name = "capitulo_id", nullable = false)
    private UUID capituloId;

    @Column(name = "pagina_atual", nullable = false)
    private int paginaAtual;

    @Column(name = "concluido", nullable = false)
    private boolean concluido;

    /**
     * Construturores exigidos JPA/Hibernate
     */

    protected ProgressoLeitura() {
    }

    public ProgressoLeitura(UUID usuarioId, UUID obraId, UUID capituloId, int paginaAtual, boolean concluido) {
        this.usuarioId = usuarioId;
        this.obraId = obraId;
        this.atualizarProgresso(capituloId, paginaAtual, concluido);
    }

    public void atualizarProgresso(UUID novoCapitulo, int novaPagina, boolean capituloConluido) {
        this.capituloId = novoCapitulo;
        this.paginaAtual = novaPagina;
        this.concluido = capituloConluido;
    }

    public UUID getUsuarioId() {
        return usuarioId;
    }

    public UUID getObraId() {
        return obraId;
    }

    public UUID getCapituloId() {
        return capituloId;
    }

    public int getPaginaAtual() {
        return paginaAtual;
    }

    public boolean isConcluido() {
        return concluido;
    }

}
