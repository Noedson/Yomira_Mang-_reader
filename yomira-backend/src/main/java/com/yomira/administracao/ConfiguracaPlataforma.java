package com.yomira.administracao;

import java.time.Instant;
import java.util.UUID;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

@Entity
@Table(name = "configuracao_plataforma")
public class ConfiguracaPlataforma {

    public static final Integer ID_UNICO = 1;

    @Id
    @Column(name = "id", nullable = false, updatable = false)
    private Integer id = ID_UNICO;

    @Enumerated(EnumType.STRING)
    @Column(name = "modo_operacao", nullable = false, length = 50)
    private ModoOperacaoPlataforma modoOperacaoPlataforma;

    @Column(name = "atualizado_em", nullable = false)
    private Instant atualizadoEm;

    @Column(name = "atualizado_por")
    private UUID atualizadoPor;

    protected ConfiguracaPlataforma() {
    }

    public ConfiguracaPlataforma(ModoOperacaoPlataforma modoOperacaoPlataforma, UUID atualizadoPor) {
        this.id = ID_UNICO;
        this.modoOperacaoPlataforma = modoOperacaoPlataforma;
        this.atualizadoPor = atualizadoPor;
        this.atualizadoEm = Instant.now();
    }

    public void alterarModo(ModoOperacaoPlataforma novoModo, UUID responsavelId) {
        this.modoOperacaoPlataforma = novoModo;
        this.atualizadoPor = responsavelId;
        this.atualizadoEm = Instant.now();
    }

    public Integer getId() {
        return id;
    }

    public ModoOperacaoPlataforma getModoOperacaoPlataforma() {
        return modoOperacaoPlataforma;
    }

    public Instant getAtualizadoEm() {
        return atualizadoEm;
    }

    public UUID getAtualizadoPor() {
        return atualizadoPor;
    }

}
