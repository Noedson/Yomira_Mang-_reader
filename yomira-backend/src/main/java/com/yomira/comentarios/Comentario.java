package com.yomira.comentarios;

import java.time.Instant;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.UUID;

import com.yomira.compartilhado.EntidadeBase;

import jakarta.persistence.CollectionTable;
import jakarta.persistence.Column;
import jakarta.persistence.ElementCollection;
import jakarta.persistence.Entity;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.OrderBy;
import jakarta.persistence.Table;

@Entity
@Table(name = "comentarios")
public class Comentario extends EntidadeBase {

    @Column(name = "usuario_id", nullable = false, updatable = false)
    private UUID usuarioId;

    @Column(name = "obra_id", nullable = false, updatable = false)
    private UUID obraId;

    @Column(name = "texto", nullable = false, length = 1000)
    private String texto;

    @Column(name = "nota")
    private Integer nota;

    @Column(name = "editado", nullable = false)
    private boolean editado = false;

    @Column(name = "deletado", nullable = false)
    private boolean deletado = false;

    @ElementCollection
    @CollectionTable(name = "historico_edicoes_comentario", joinColumns = @JoinColumn(name = "comentario_id"))
    @OrderBy("editadoEm ASC")
    private List<HistoricoEdicaoComentario> historicoEdicoes = new ArrayList<>();

    protected Comentario() {
    }

    public Comentario(UUID usuarioId, UUID obraId, String texto, Integer nota) {
        this.usuarioId = usuarioId;
        this.obraId = obraId;
        this.texto = texto;
        this.nota = nota;
    }

    /**
     * Comportamento de Domínio: salva a versão anterior no histórico antes de
     * sobrescrever.
     */
    public void editar(String novoTexto, Integer novaNota) {
        this.historicoEdicoes.add(new HistoricoEdicaoComentario(this.texto, this.nota, Instant.now()));
        this.texto = novoTexto;
        this.nota = novaNota;
        this.editado = true;
    }

    public void marcarComoDeletado() {
        this.deletado = true;
    }

    public UUID getUsuarioId() {
        return usuarioId;
    }

    public UUID getObraId() {
        return obraId;
    }

    public String getTexto() {
        return texto;
    }

    public Integer getNota() {
        return nota;
    }

    public boolean isEditado() {
        return editado;
    }

    public boolean isDeletado() {
        return deletado;
    }

    public List<HistoricoEdicaoComentario> getHistoricoEdicoes() {
        return Collections.unmodifiableList(historicoEdicoes);
    }
}