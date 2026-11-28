-- Função de Trigger que proibem Update e Delete na tabela logs_auditoria_admin --
CREATE OR REPLACE FUNCTION impedir_adulteracao_auditoria_admin () RETURNS TRIGGER AS $$
BEGIN
    RAISE EXCEPTION 'Operacao proibida: a tabela de auditoria (logs_auditoria_admin) e imutavel(append-only)';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_logs_auditoria_admin_imutavel
BEFORE UPDATE OR DELETE ON logs_auditoria_admin FOR EACH ROW
EXECUTE FUNCTION impedir_adulteracao_auditoria_admin ();

-- Indice de performance em chaves estrangeirs consultada frequentemente
CREATE INDEX IF NOT EXISTS idx_biblioteca_obra_id ON itens_biblioteca (obra_id);

CREATE INDEX IF NOT EXISTS idx_progresso_obra_id ON progresso_leitura (obra_id);

CREATE INDEX IF NOT EXISTS idx_comentarios_usuario_id ON comentarios (usuario_id);