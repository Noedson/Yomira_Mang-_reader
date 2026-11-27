ALTER TABLE usuarios ADD COLUMN apoiador_ate TIMESTAMPTZ;

-- Configuração Global da plataforma (tabela Singleton: garante apenas uma linha com id = 1) --

CREATE TABLE configuracao_plataforma (
    id INTEGER NOT NULL DEFAULT 1,
    modo_operacao VARCHAR(50) NOT NULL DEFAULT 'LIVRE',
    atualizado_em TIMESTAMPTZ NOT NULL,
    atualizado_por UUID,

    -- Restruições --

    CONSTRAINT pk_configuracao_plataforma PRIMARY KEY (id),
    CONSTRAINT chk_configuracao_unica CHECK (id = 1),
    CONSTRAINT chk_configuracao_modo CHECK (
        modo_operacao IN (
            'LIVRE',
            'RESTRITO',
            'SUPER_RESTRITO',
            'HIPER_RESTRITO'
        )
    ),
    CONSTRAINT fk_configuracao_atualizado_por FOREIGN KEY (atualizado_por) REFERENCES usuarios (id) ON DELETE SET NULL 
);

INSERT INTO configuracao_plataforma (id, modo_operacao, atualizado_em) VALUES (1, 'LIVRE', now());

-- Trilha Forense imutável de Auditoria Administrativa --

CREATE TABLE logs_auditoria_admin (
    id UUID NOT NULL,
    criado_em TIMESTAMPTZ NOT NULL,
    atualizado_em TIMESTAMPTZ NOT NULL,
    versao BIGINT NOT NULL DEFAULT 0,

    responsavel_id UUID NOT NULL,
    alvo_usuario_id UUID,
    acao VARCHAR(50) NOT NULL,
    detalhes VARCHAR(500) NOT NULL,

    CONSTRAINT pk_logs_auditoria_admin PRIMARY KEY (id),
    CONSTRAINT fk_auditoria_responsavel FOREIGN KEY (responsavel_id) REFERENCES usuarios(id),
    CONSTRAINT fk_auditoria_alvo_usuario FOREIGN KEY (alvo_usuario_id) REFERENCES usuarios(id),
    CONSTRAINT chk_auditoria_acao CHECK (
        acao IN (
            'SUSPENSAO_USUARIO',
            'REATIVACAO_USUARIO',
            'ALTERACAO_PAPEL',
            'ALTERACAO_APOIO',
            'ALTERACAO_MODO_PLATAFORMA'
        )
    )
);

CREATE INDEX idx_auditoria_criado_em ON logs_auditoria_admin (criado_em DESC);
CREATE INDEX idx_auditoria_alvo_usuario ON logs_auditoria_admin (alvo_usuario_id);