# Registro Vivo de Progresso — Yomira (`LEARNING_PROGRESS.md`)

> **Arquivo enxuto para economia de tokens.** Todo o histórico detalhado das Fases `0` a `11.6` está preservado integralmente em `docs/historico/LEARNING_ARCHIVE.md`.

---

## 📌 Status Atual do Projeto
- **Backend (`yomira-backend/`):** Migrações `V1`–`V12` ativas; **9 módulos base + MinIO S3 + Redis (Cache & Rate Limit) + Substituição Moderada de Páginas** 100% implementados e validados (`.\mvnw.cmd test` verde + Stress Test k6 `1.000 VUs` com `0,00%` erro).
- **Frontend (`yomira-frontend/`):** Fundação BFF (`HttpOnly`), `/entrar`, Home (`/`), Detalhes por `UUID` (`/obras/[id]`), Leitor Anti-Scraping em `<canvas>` (`/ler/[capituloId]`) e Área de Publicação/Revisão completa (`/uploader`, `/uploader/capitulos`, `/uploader/capas` e `/uploader/paginas` da Moderação) concluídos (`tsc --noEmit` e `pnpm lint` zerados).

## 🎯 Próximas Frentes Disponíveis (Aguardando Escolha do Noedson)
1. **Frente Frontend (`docs/specs/SPEC_FRONTEND_DESIGN.md`):**
   - Catálogo filtrável (`/catalogo` com busca `>= 3` chars, filtro de gênero e paginação), Minha Biblioteca (`/biblioteca`), Comentários na obra (`/obras/[id]`) ou Painéis `/moderacao` e `/administracao`.
2. **Frente Backend — Fase de Scans (`docs/specs/SPEC_SCANS_V13.md`):**
   - Criar migração `V13__criar_sistema_scans_e_vinculos.sql` e módulo `com.yomira.scan` (co-liderança `PESSIMISTIC_WRITE`, quórum `2/3`, parcerias `TITULAR` + `PARCEIRA`, custódia do Yomira e teste em 3 atos do `UPLOADER` global).

---

## 📅 Últimas Sessões Registradas

### 2026-12-03 — Engenharia de Contexto ("Dieta de Tokens")
- Fatiamento da documentação para reduzir em ~85% o consumo de tokens na inicialização das conversas: histórico Fases 0–11 movido para `docs/historico/LEARNING_ARCHIVE.md` e especificações específicas extraídas para `docs/specs/SPEC_SCANS_V13.md` e `docs/specs/SPEC_FRONTEND_DESIGN.md` (carregadas sob demanda).

### 2026-12-02 — Redis/Cache, Bucket Policy S3, Leitor `<canvas>` e Revisão Moderada (`V12`)
- **Backend:** `@EnableCaching` + `@CacheEvict("generos")`, correção de `getRequestURI()` e *fail-open* em `FiltroRatingLimiting`, `PutBucketPolicy` (`s3:GetObject`) automático em `yomira-capas`, segregação `PATCH` (`UPLOADER+` capa vazia) vs `PUT` (`MODERADOR+` substituição) em capas, busca de obra por `UUID` (`GET /obras/id/{id}`) e migração `V12__adicionar_auditoria_substituicao.sql` + rotas `PATCH /{id}/paginas/{ordem}` e `PUT /{id}/paginas/moderacao` auditadas.
- **Frontend:** Nested Layout em `/uploader`, telas `/uploader/capitulos`, `/uploader/capas`, `/obras/[id]`, Leitor `<canvas>` (`/ler/[capituloId]` + Proxy BFF `/api/leitura/...`) e Leitor de Inspeção e Substituição da Moderação (`/uploader/paginas` com `PainelRevisao.tsx`).
