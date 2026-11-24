CREATE TABLE usuarios (
    id UUID NOT NULL,
    criado_em TIMESTAMPTZ NOT NULL,
    atualizado_em TIMESTAMPTZ NOT NULL,
    versao BIGINT NOT NULL DEFAULT 0,

    --Colunas de dominio do Usuário---
    nome_exibicao VARCHAR(50) NOT NULL,
    email VARCHAR(255) NOT NULL,
    senha_hash VARCHAR(255) NOT NULL,
    papel VARCHAR(30) NOT NULL,
    ativo BOOLEAN NOT NULL DEFAULT TRUE,

    --Constrains (restrições) de integridade e segurança

    CONSTRAINT pk_usuario PRIMARY KEY (id),
    CONSTRAINT uk_usuarios_email UNIQUE (email),
    CONSTRAINT chk_usuarios_papel CHECK (
        papel IN (
        'LEITOR',
        'UPLOADER',
        'MODERADOR',
        'ADMINISTRADOR'
        )
        
    )

);