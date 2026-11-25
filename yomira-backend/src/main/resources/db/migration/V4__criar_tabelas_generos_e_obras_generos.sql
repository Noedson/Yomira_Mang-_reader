-- Quarta Migração: Criar as tabelas de generos dinamicos --
-- Permite que Moderadores/Administradores criem novos generos sem deploy --

-- 1. Tabela de Gêneros (herdar de estrutura da EntidadeBase)

CREATE TABLE generos(
    id UUID NOT NULL,
    nome VARCHAR(60) NOT NULL,
    slug VARCHAR(70) NOT NULL,
    criado_em TIMESTAMPTZ NOT NULL,
    atualizado_em TIMESTAMPTZ NOT NULL,
    versao BIGINT NOT NULL DEFAULT 0,

    -- Restrições da Tabela Genero--
     
     CONSTRAINT pk_generos PRIMARY KEY(id),
     CONSTRAINT uk_generos_nome UNIQUE(nome),
     CONSTRAINT uk_generos_slug UNIQUE(slug)
);
-- Tabela associativa Muitos-para-Muitos (Obra <-> Genero) --
CREATE TABLE obras_generos(
    obra_id UUID NOT NULL,
    genero_id UUID NOT NULL,

    -- Chave Primaria composta: impede vincular o mesmo genermo duas vezes a mesma obra --
    CONSTRAINT pk_obras_generos PRIMARY KEY (obra_id, genero_id),
    CONSTRAINT fk_obra_genero_obra FOREIGN KEY (obra_id) REFERENCES obras(id) ON DELETE CASCADE,
    CONSTRAINT fk_obra_genero_genero FOREIGN KEY (genero_id) REFERENCES generos(id) ON DELETE CASCADE
);

-- Índice para acelerar buscas de todas as obras de um determinado gênero --
CREATE INDEX idx_obras_generos_id ON obras_generos (genero_id);
