create table capitulos (
    id UUID NOT NULL,
    criado_em TIMESTAMPTZ NOT NULL,
    atualizado_em TIMESTAMPTZ NOT NULL,
    versao BIGINT NOT NULL DEFAULT 0,

    -- Colunas de Dominio do Capitulo

    obra_id UUID NOT NULL,
    numero NUMERIC(6, 2) NOT NULL,
    titulo VARCHAR(150),

    -- Restruições de integridade e segurnça --

   CONSTRAINT pk_capitulos PRIMARY KEY (id),
   CONSTRAINT fk_capitulos_obra FOREIGN KEY (obra_id) REFERENCES obras (id) ON DELETE CASCADE,
   CONSTRAINT uk_capitulos_obra_numero UNIQUE (obra_id, numero),
   CONSTRAINT chk_capitulos_numero_positivo CHECK (numero >= 0)
);

-- Indice para listar rapidamente os capitulos de uma obra em ordem numérica --

CREATE INDEX idx_capitulos_obra_numero ON capitulos (obra_id, numero);

-- Tabela de paginas pertencentes a um capitulo (Value Object / ElementCollection) --

CREATE TABLE paginas_capitulo(
    capitulo_id UUID NOT NULL,
    ordem INTEGER NOT NULL,
    url_imagem VARCHAR(500) NOT NULL,

    -- Restrições --

    CONSTRAINT pk_paginas_capitulo PRIMARY KEY (capitulo_id, ordem), 
    CONSTRAINT fk_paginas_capitulo FOREIGN KEY (capitulo_id) REFERENCES capitulos (id) ON DELETE CASCADE,
    CONSTRAINT chk_paginas_numero_positivo CHECK (ordem >= 1) 
);