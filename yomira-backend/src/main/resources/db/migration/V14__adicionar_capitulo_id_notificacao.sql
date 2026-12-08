ALTER TABLE notificacoes
    ADD COLUMN capitulo_id UUID NULL
    REFERENCES capitulos (id) ON DELETE SET NULL;

CREATE INDEX idx_notificacoes_capitulo_id
    ON notificacoes (capitulo_id)
    WHERE capitulo_id IS NOT NULL;