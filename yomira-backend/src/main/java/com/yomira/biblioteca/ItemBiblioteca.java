package com.yomira.biblioteca;

import java.util.UUID;

import com.yomira.compartilhado.EntidadeBase;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;

@Entity
@Table(name = "itens_biblioteca", uniqueConstraints = {
        @UniqueConstraint(name = "uk_biblioteca_usuario_obra", columnNames = {
                "usuario_id",
                "obra_id"
        })
})
public class ItemBiblioteca extends EntidadeBase {

    @Column(name = "usuario_id", nullable = false, updatable = false)
    private UUID usuarioId;

    @Column(name = "obra_id", nullable = false, updatable = false)
    private UUID obraId;

    @Enumerated(EnumType.STRING)
    @Column(name = "status", nullable = false, length = 30)
    private StatusBiblioteca status;

    @Column(name = "favorito", nullable = false)
    private boolean favorito;

    protected ItemBiblioteca() {
    }

    public ItemBiblioteca(UUID usuarioId, UUID obraId, StatusBiblioteca status, boolean favorito) {
        this.usuarioId = usuarioId;
        this.obraId = obraId;
        this.atualizar(status, favorito);
    }

    public void atualizar(StatusBiblioteca novoStatus, boolean novoFavorito) {
        this.status = novoStatus;
        this.favorito = novoFavorito;
    }

    public UUID getUsuarioId() {
        return usuarioId;
    }

    public UUID getObraId() {
        return obraId;
    }

    public StatusBiblioteca getStatus() {
        return status;
    }

    public boolean isFavorito() {
        return favorito;
    }

}
