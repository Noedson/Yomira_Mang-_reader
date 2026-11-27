package com.yomira.comentarios;

import java.time.Instant;

import jakarta.persistence.Column;
import jakarta.persistence.Embeddable;

@Embeddable
public class HistoricoEdicaoComentario {

    @Column(name = "texto_anterior", nullable = false, length = 1000)
    private String textoAnterior;

    @Column(name = "nota_anterior")
    private Integer notaAnterior;

    @Column(name = "editado_em", nullable = false)
    private Instant editadoEm;

    protected HistoricoEdicaoComentario() {
    }

    public HistoricoEdicaoComentario(String textoAnterior, Integer notaAnterior, Instant editadoEm) {
        this.textoAnterior = textoAnterior;
        this.notaAnterior = notaAnterior;
        this.editadoEm = editadoEm;
    }

    public String getTextoAnterior() {
        return textoAnterior;
    }

    public Integer getNotaAnterior() {
        return notaAnterior;
    }

    public Instant getEditadoEm() {
        return editadoEm;
    }

}
