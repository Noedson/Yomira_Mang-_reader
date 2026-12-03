# Especificação Técnica — Sistema de Scans (`com.yomira.scan` — Migração `V13+`)

> **Arquivo carregado sob demanda:** Ler apenas quando a tarefa envolver Scans, parcerias (*Joints*), co-liderança ou custódia de obras.

## 1. Decisões de Produto e Governança Confirmadas pelo Noedson
1. **Criação Livre e Publicação Imediata:** Qualquer `LEITOR` ativo pode criar uma Scan e publicar obras/capítulos por ela mantendo `PapelUsuario.LEITOR` global.
2. **Papéis Internos (`PapelNaScan`) e Convites:** `LIDER`, `MODERADOR` e `UPLOADER` locais. Entrada exclusivamente por convite na conta (`CONVITE_SCAN` no sininho) e aceite explícito.
3. **Co-liderança + Limite de 1 Liderança por Usuário:**
   - Uma Scan pode ter 2+ `LIDER`es simultâneos, mas cada usuário só pode ser `LIDER` de **1 Scan ativa** (`UNIQUE (usuario_id) WHERE papel = 'LIDER'`), podendo ser `MODERADOR`/`UPLOADER` em várias.
   - **Invariante do Último Líder:** Scan ativa nunca cai para `0` líderes ativos (`SELECT ... FOR UPDATE` / `PESSIMISTIC_WRITE` na linha da `Scan`); um co-líder não expulsa outro unilateralmente.
4. **Quórum de `2/3` para Operações Vitais:**
   - **Transferência de obra** e **encerramento voluntário da Scan** exigem anuência de `2/3` dos líderes com conta global ativa (`(totalLideresAtivos * 2 + 2) / 3`). Ex: `1->1`, `2->2`, `3->2`, `4->3`.
   - Transferência da Scan A para Scan B exige quórum `2/3` na Scan A + **aceite** da liderança da Scan B.
5. **Parcerias (*Joints*) e Isolamento Estrito de Publicação (`obras_scans`):**
   - No máximo **1 Scan `TITULAR`** por obra (`UNIQUE (obra_id) WHERE tipo_vinculo = 'TITULAR'`) + `0..N` Scans `PARCEIRA`s.
   - **Obra com Scan `TITULAR` ativa:** Somente membros (`LIDER`/`MODERADOR`/`UPLOADER` local) da `TITULAR` ou `PARCEIRA` publicam capítulos/páginas (`UPLOADER` global sem vínculo toma `403`).
   - **Obra da Plataforma Yomira (sem `TITULAR`):** Somente equipe global (`UPLOADER`, `MODERADOR`, `ADMINISTRADOR` globais) publica.
6. **Anti-Nuke, Desativação e Guarda do Yomira:**
   - Exclusão definitiva de obras/capítulos é exclusiva da **Moderação Global**. Scans apenas desativam (`ativa = false`), ocultando do público e exibindo `tagStatus = "OBRA_DESATIVADA"` para a Moderação Global.
   - Scan encerrada/banida cancela convites pendentes, encerra parcerias e transfere obras exclusivas para a guarda do Yomira (`disponivel_adocao = true`), preservando capítulos existentes.
   - Lideranças comunitárias **não** entram nos modos globais `SUPER_RESTRITO` e `HIPER_RESTRITO`.

## 2. Diretrizes de Engenharia (`V13__criar_sistema_scans_e_vinculos.sql`)
- **Tabelas:** `scans`, `membros_scans`, `convites_scans`, `obras_scans`, `aprovacoes_scan` (`PENDENTE`, `APROVADA`, `REJEITADA`, `CANCELADA`, `EXPIRADA`) + votos, `historico_scan`.
- **Colunas Forenses:** `obras` (`ativa`, `disponivel_adocao`, `criado_por_usuario_id`) e `capitulos` (`scan_id`, `enviado_por_usuario_id`).
- **Grafo Acíclico (*DAG*):** `capitulo -> catalogo -> scan -> identidade` + `ApplicationEventPublisher` no banimento/encerramento.
- **Evolução de Constraints:** Adicionar `'CONVITE_SCAN'` e `'GOVERNANCA_SCAN'` em `chk_notificacoes_tipo` e ações de Scan em `chk_auditoria_acao`.
- **Teste Obrigatório em 3 Atos (`UPLOADER` Global vs. Obra de Scan):** `403` sem vínculo -> recebe convite e segue `403` enquanto `PENDENTE` -> `201` após aceitar convite.
