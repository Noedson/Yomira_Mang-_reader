package com.yomira.administracao;

import java.util.UUID;

import com.yomira.compartilhado.EntidadeBase;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Table;

@Entity
@Table(name = "logs_auditoria_admin")
public class LogAuditoriaAdmin extends EntidadeBase {

    @Column(name = "responsavel_id", nullable = false, updatable = false)
    private UUID responsavelId;

    @Column(name = "alvo_usuario_id", updatable = false)
    private UUID alvoUsuarioId;

    @Enumerated(EnumType.STRING)
    @Column(name = "acao", nullable = false, updatable = false, length = 50)
    private TipoAcaoAuditoria acao;

    @Column(name = "detalhes", nullable = false, updatable = false, length = 500)
    private String detalhes;

    protected LogAuditoriaAdmin() {
    }

    public LogAuditoriaAdmin(UUID responsavelId, UUID alvoUsuarioId, TipoAcaoAuditoria acao, String detalhes) {
        this.responsavelId = responsavelId;
        this.alvoUsuarioId = alvoUsuarioId;
        this.acao = acao;
        this.detalhes = detalhes;
    }

    public UUID getResponsavelId() {
        return responsavelId;
    }

    public UUID getAlvoUsuarioId() {
        return alvoUsuarioId;
    }

    public TipoAcaoAuditoria getAcao() {
        return acao;
    }

    public String getDetalhes() {
        return detalhes;
    }

}
