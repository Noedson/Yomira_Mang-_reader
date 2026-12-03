# Registro Vivo de Progresso — Yomira (`LEARNING_PROGRESS.md`)

> **Arquivo enxuto para economia de tokens.** Todo o histórico detalhado das Fases `0` a `11.6` está preservado integralmente em `docs/historico/LEARNING_ARCHIVE.md`.

---

## 📌 Status Atual do Projeto
- **Backend (`yomira-backend/`):** Migrações `V1`–`V13` ativas; **9 módulos base + MinIO S3 + Redis (Cache & Rate Limit) + Substituição Moderada de Páginas + Desativação/Reativação Auditada de Obras (`V13`)** implementados e validados (`.\mvnw.cmd test` 34/34 verde + Stress Test k6 `1.000 VUs` com `0,00%` erro).
- **Frontend (`yomira-frontend/`):** Fundação BFF (`HttpOnly`), `/entrar`, Home (`/`), Detalhes por `UUID` (`/obras/[id]`), Leitor Anti-Scraping em `<canvas>` (`/ler/[capituloId]`) e Área de Publicação/Moderação unificada (`/uploader`, `/uploader/capitulos`, `/uploader/obras` — dinâmico entre *Gerenciar obras* e *Corrigir capa* — e `/uploader/paginas`) concluídos (`tsc --noEmit` zerado).

## 🎯 Próxima Tarefa Definida pelo Noedson (Em Ordem de Execução)
1. **Passo 1 — Página do Catálogo (`src/app/catalogo/page.tsx` + atalho na `BarraNavegacao.tsx`):**
   - Busca textual (`>= 3` chars), filtro de gêneros (`#generos`), paginação segura (`0 <= page <= 20`), botão `✦ Publicação` na navbar para `UPLOADER+`, tag/indicador de obra **desativada** no canto superior esquerdo (estilo liga/desliga para `MODERADOR+`) e botão rápido **`✦ Gerenciar obra` (`/uploader/obras?obraId=...`)**.
2. **Passo 2 — Testes de Desativação/Reativação + Exclusão Definitiva (`DELETE /obras/{id}` — exclusivo `ADMINISTRADOR`):**
   - Adicionar testes de integração para `PATCH /desativar` e `PATCH /reativar`; implementar exclusão definitiva exclusiva para `ADMINISTRADOR` (trilha `EXCLUSAO_OBRA` em `logs_auditoria_admin` + remoção de mídias no MinIO) e controles correspondentes em `/uploader/obras` (com pré-seleção via `?obraId=`).
3. **Demais Frentes Futuras:** Minha Biblioteca (`/biblioteca`), Comentários na obra, Painéis `/moderacao` e `/administracao`, e Fase de Scans (`docs/specs/SPEC_SCANS_V13.md`).

---

## 📅 Últimas Sessões Registradas

### 2026-12-03 — Desativação/Reativação Auditada de Obras (`V13`) e Eventos Transacionais
- **Backend (`V13__adicionar_desativacao_obra.sql`):** Adicionada coluna `ativa BOOLEAN NOT NULL DEFAULT TRUE` + índice em `obras` e ações `DESATIVACAO_OBRA`, `REATIVACAO_OBRA` e `EXCLUSAO_OBRA` na constraint de `logs_auditoria_admin`.
- **Arquitetura DAG (`EventoAuditoriaModeracao`):** Quebrada dependência circular indireta (`administracao -> notificacoes -> biblioteca -> catalogo -> administracao`) usando `ApplicationEventPublisher` + `@EventListener` síncrono transacional em `AdministracaoServico`.
- **Segurança & Visibilidade:** Rotas `PATCH /api/v1/catalogo/obras/{id}/desativar` e `/reativar` (`MODERADOR` motivo obrigatório, `ADMINISTRADOR` opcional); obras desativadas ocultas (`404`) em catálogo, capítulos e progresso de leitura para visitante/`LEITOR`/`UPLOADER` e visíveis com `ativa: false` para `MODERADOR+`; chave do cache Redis `obras-por-slug` segmentada por visibilidade.
- **Engenharia de Contexto:** Histórico Fases 0–11 movido para `docs/historico/LEARNING_ARCHIVE.md` e specs extraídas para `docs/specs/SPEC_SCANS_V13.md` e `docs/specs/SPEC_FRONTEND_DESIGN.md` (-91% de peso inicial) + `SHOW_SQL:false` por padrão.
- **Backend Test:** Ajustado `AdministracaoControllerTests` para validar as 3 ações mais recentes (`content[0..2]`) sem depender de banco zerado.
- **Frontend (`/uploader/obras`):** Criada tela exclusiva para `MODERADOR` e `ADMINISTRADOR` (`FormularioAlterarObra.tsx` + `acaoAlterarObra` + `listarGenerosPublicos`) editando metadados (`PUT /obras/{id}`) e gêneros (`PUT /obras/{id}/generos`).

### 2026-12-02 — Redis/Cache, Bucket Policy S3, Leitor `<canvas>` e Revisão Moderada (`V12`)
- **Backend:** `@EnableCaching` + `@CacheEvict("generos")`, correção de `getRequestURI()` e *fail-open* em `FiltroRatingLimiting`, `PutBucketPolicy` (`s3:GetObject`) automático em `yomira-capas`, segregação `PATCH` (`UPLOADER+` capa vazia) vs `PUT` (`MODERADOR+` substituição) em capas, busca de obra por `UUID` (`GET /obras/id/{id}`) e migração `V12__adicionar_auditoria_substituicao.sql` + rotas `PATCH /{id}/paginas/{ordem}` e `PUT /{id}/paginas/moderacao` auditadas.
- **Frontend:** Nested Layout em `/uploader`, telas `/uploader/capitulos`, `/uploader/capas`, `/obras/[id]`, Leitor `<canvas>` (`/ler/[capituloId]` + Proxy BFF `/api/leitura/...`) e Leitor de Inspeção e Substituição da Moderação (`/uploader/paginas` com `PainelRevisao.tsx`).
