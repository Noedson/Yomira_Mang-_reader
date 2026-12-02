ALTER TABLE logs_auditoria_admin DROP CONSTRAINT chk_auditoria_acao;

ALTER TABLE logs_auditoria_admin
    ADD CONSTRAINT chk_auditoria_acao CHECK (
        acao IN (
            'SUSPENSAO_USUARIO',
            'REATIVACAO_USUARIO',
            'ALTERACAO_PAPEL',
            'ALTERACAO_APOIO',
            'ALTERACAO_MODO_PLATAFORMA',
            'SUBSTITUICAO_PAGINAS_CAPITULO'
        )
    );