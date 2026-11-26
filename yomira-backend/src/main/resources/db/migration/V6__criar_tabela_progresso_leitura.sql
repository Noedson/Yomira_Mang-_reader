CREATE TABLE progresso_leitura(
    id              UUID             NOT NULL,
    usuario_id      UUID             NOT NULL,
    obra_id         UUID             NOT NULL,
    capitulo_id     UUID             NOT NULL,
    pagina_atual    INTEGER          NOT NULL,
    concluido       BOOLEAN          NOT NULL       DEFAULT FALSE,
    criado_em       TIMESTAMPTZ      NOT NULL,
    atualizado_em   TIMESTAMPTZ      NOT NULL,       
    versao          BIGINT           NOT NULL       DEFAULT 0,

    -- Restrições --

    CONSTRAINT pk_progressoa_leitura PRIMARY KEY (id),
    -- Garante que apenas 1 marcador de progresso por (usuário, obra) --

    CONSTRAINT uk_progressos_usuario_obra UNIQUE (usuario_id, obra_id),
    CONSTRAINT fk_progressos_usuario_obra FOREIGN KEY (usuario_id) REFERENCES usuarios (id) ON DELETE CASCADE,
    CONSTRAINT fk_progressos_obra FOREIGN KEY (obra_id) REFERENCES obras (id) ON DELETE CASCADE,
    CONSTRAINT fk_progressos_capitulo FOREIGN KEY (capitulo_id) REFERENCES capitulos(id) ON DELETE CASCADE,
    CONSTRAINT chk_progresso_pagina_positiva CHECK (pagina_atual >= 1)
);

CREATE INDEX idx_progressos_usuarui_atualizado ON progresso_leitura (usuario_id, atualizado_em DESC);