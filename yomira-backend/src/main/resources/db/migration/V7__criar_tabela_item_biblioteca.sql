CREATE TABLE itens_biblioteca(
    id UUID NOT NULL,
    usuario_id UUID NOT NULL,
    obra_id UUID NOT NULL,
    status VARCHAR(30) NOT NULL,
    favorito BOOLEAN NOT NULL DEFAULT FALSE,
    criado_em TIMESTAMPTZ NOT NULL,
    atualizado_em TIMESTAMPTZ NOT NULL,
    versao BIGINT NOT NULL DEFAULT 0,
    -- Restrições -- 
    CONSTRAINT pk_itens_biblioteca PRIMARY KEY (id),
    CONSTRAINT uk_biblioteca_usuario_obra UNIQUE (usuario_id, obra_id),
    CONSTRAINT fk_blbioteca_usuario FOREIGN KEY (usuario_id) REFERENCES usuarios (id) ON DELETE CASCADE,
    CONSTRAINT fk_biblioteca_obra FOREIGN KEY (obra_id) REFERENCES obras (id) ON DELETE CASCADE,
    CONSTRAINT chk_biblioteca_status CHECK (
        status IN (
            'LENDO',
            'PLANEJO_LER',
            'CONCLUIDO',
            'PAUSADO',
            'ABANDONADO'
        )
    )
);

CREATE INDEX idx_biblioteca_usuarios_status ON itens_biblioteca (usuario_id, status);