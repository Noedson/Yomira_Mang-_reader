CREATE TABLE comentarios (
    id UUID NOT NULL,
    criado_em TIMESTAMPTZ NOT NULL,
    atualizado_em TIMESTAMPTZ NOT NULL,
    versao BIGINT NOT NULL DEFAULT 0,
    -- Colunas de Dominio de comentário --
    usuario_id UUID NOT NULL,
    obra_id UUID NOT NULL,
    texto VARCHAR(1000) NOT NULL, -- os usuarios podem comentar também com figurinhas (estilo whatsapp) --
    nota INTEGER,
    editado BOOLEAN NOT NULL DEFAULT FALSE,
    deletado BOOLEAN NOT NULL DEFAULT FALSE, -- Soft delete: administração ainda vê com a tag de "deletado"
    -- Restrições de Integridade --
    CONSTRAINT pk_comentarios PRIMARY KEY (id),
    CONSTRAINT fk_comentarios_usuarios FOREIGN KEY (usuario_id) REFERENCES usuarios (id) ON DELETE CASCADE,
    CONSTRAINT fk_comentarios_obras FOREIGN KEY (obra_id) REFERENCES obras (id) ON DELETE CASCADE,
    CONSTRAINT chk_comentarios_nota CHECK (
        nota IS NULL
        OR (
            nota >= 1
            AND nota <= 5
        )
    )
);

CREATE INDEX idx_comentarios_obra_criado ON comentarios (obra_id, criado_em DESC);

-- Tabela de histórico de todas as edições do comentário (visível para a Moderação/Administração)
CREATE TABLE historico_edicoes_comentario (
    comentario_id UUID NOT NULL,
    texto_anterior VARCHAR(1000) NOT NULL,
    nota_anterior INTEGER,
    editado_em TIMESTAMPTZ NOT NULL,
    CONSTRAINT fk_historico_comentario FOREIGN KEY (comentario_id) REFERENCES comentarios (id) ON DELETE CASCADE

);

CREATE INDEX idx_historico_comentario_id ON historico_edicoes_comentario (comentario_id);