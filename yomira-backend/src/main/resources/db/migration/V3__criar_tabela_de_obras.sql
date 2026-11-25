CREATE TABLE obras (
    id UUID NOT NULL,
    criado_em TIMESTAMPTZ NOT NULL,
    atualizado_em TIMESTAMPTZ NOT NULL,
    versao BIGINT NOT NULL DEFAULT 0,

    -- Colunas de dominio de obra --

    titulo VARCHAR(150) NOT NULL,
    slug VARCHAR(160) NOT NULL,
    sinopse TEXT, -- Pode não existe uma sinopse ainda, o moderador pode alterar depois
    autor VARCHAR(100), -- pelo mesmo motivo assim, não pode ser not null --
    artista VARCHAR(100), -- pelo mesmo motivo que não pode ser not null --
    tipo VARCHAR(150) NOT NULL,
    status VARCHAR(50) NOT NULL,
    url_capa VARCHAR(500),

    -- Restrições de integridade de Segurança --

    CONSTRAINT pk_obras PRIMARY KEY (id),
    CONSTRAINT uk_obras_slug UNIQUE (slug),
    CONSTRAINT chk_obras_tipo CHECK (
        tipo IN(
            'MANGA',
            'MANHWA',
            'MANHUA',
            'WEBTOON'
        )
    ),
    CONSTRAINT chk_obras_status CHECK(
        status IN(
            'EM_LANCAMENTO',
            'HIATO',
            'FINALIZADA',
            'CANCELADA'
        )
    )
);

-- Indice para acelerar buscas e ordenações por titulo no catálogo --

CREATE INDEX idx_obras_titulo ON obras (titulo);