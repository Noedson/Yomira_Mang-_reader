CREATE TABLE notificacoes (
    -- Colunas herdaddas da EntidadeBase --
    id UUID NOT NULL,
    criado_em TIMESTAMPTZ NOT NULL,
    atualizado_em TIMESTAMPTZ NOT NULL,
    versao BIGINT NOT NULL DEFAULT 0,
    -- Colunas de dominio de Notificacao --
    usuario_id UUID NOT NULL,
    obra_id UUID,
    tipo VARCHAR(50) NOT NULL,
    mensagem VARCHAR(500) NOT NULL,
    lida BOOLEAN NOT NULL DEFAULT FALSE,
    -- Restruições de Integridade --
    CONSTRAINT pk_notificacoes PRIMARY KEY (id),
    CONSTRAINT fk_notificacoes_usuario FOREIGN KEY (usuario_id) REFERENCES usuarios (id) ON DELETE CASCADE,
    CONSTRAINT fk_notificacoes_obra FOREIGN KEY (obra_id) REFERENCES obras (id) ON DELETE CASCADE,
    CONSTRAINT chk_notificacoes_tipo CHECK (tipo IN ('NOVO_CAPITULO', 'MODERACAO', 'SISTEMA'))
);

CREATE INDEX idx_notificacoes_usuario_lida_criado ON notificacoes (usuario_id, lida, criado_em DESC);