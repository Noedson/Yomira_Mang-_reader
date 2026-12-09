# Yomira — Mapa Executivo de Arquitetura e Contexto (`Yomira_Context.md`)

> *"Mil histórias. Infinitos mundos."*  
> **Nota de Eficiência de Tokens:** As regras de governança e segurança já estão em `AGENTS.md`. Especificações detalhadas vivem sob demanda em `docs/specs/` — **só leia quando a tarefa exigir**.

## 1. Infraestrutura Ativa (`docker-compose.yml` + `.env`)
- **PostgreSQL 16 (`yomira-bancoDeDados-postgresql`):** Flyway `V1`–`V13` (`ddl-auto=validate`, `open-in-view=false`, HikariCP `30`).
- **Redis 7 (`yomira-redis`):** Cache Spring (`@EnableCaching` em `ObraServico`, TTL `60s`) + Rate Limiting na borda (`FiltroRatingLimiting`, *fail-open*, `120 req/min`).
- **Garage S3 (`yomira-garage` — `dxflrs/garage:v1.1.0`, S3 `http://127.0.0.1:3900` / Web `3902`):** `compression_level = "none"` (páginas já são WebP), `db_engine = "sqlite"`, bootstrap via `infra/garage/bootstrap-garage.ps1`. Bucket `yomira-capas` público somente leitura via `website` (`http://yomira-capas.web.garage.localhost:3902`); bucket `yomira-capitulos` estritamente **`PRIVATE`** (URLs pré-assinadas de `5 min`). MinIO mantido apenas como fallback opcional (`--profile minio`). Produção planejada *self-hosted* com Garage.
- **Runtime:** Java 21 LTS (`spring.threads.virtual.enabled=true`) + Spring Boot `4.1.3` (`yomira-backend/`) e Next.js `16.4.6` BFF (`yomira-frontend/`).

## 2. Mapa dos 9 Módulos Implementados (`yomira-backend/` — `V1` a `V13`)
1. **`compartilhado`:** `EntidadeBase` (`UUID`, `Instant`, `@Version`), `EventoAuditoriaModeracao` (desacoplamento DAG), `TratadorGlobalDeExcecoes` (RFC 9457: `400`, `401`, `404`, `409`, `413`, `422`, `500`), `ConfiguracaoDeSeguranca`, `FiltroRatingLimiting`, `ConfiguracaoCache`, `armazenamento` (`ArmazenamentoObjeto`).
2. **`identidade` (`V2`):** `POST /api/v1/identidade/usuario` (sempre `LEITOR`, BCrypt 12), `POST /login` (JWT `HMAC-SHA256`, anti-timing), `GET /meuPerfil` (`@AuthenticationPrincipal`).
3. **`catalogo` (`V3`, `V4`, `V13`):** `/api/v1/catalogo/obras` (`GET`, `GET /{slug}`, `GET /id/{id}`, `POST`, `PUT /{id}` `MODERADOR+`, `PATCH /{id}/desativar` & `/reativar` auditados `MODERADOR+`, `GET/POST /generos`, `PUT /{id}/generos`). Capas: `PATCH /{id}/capa` (`UPLOADER+` só quando sem capa) e `PUT /{id}/capa` (`MODERADOR+` substitui). Teto `page <= 20`, busca `>= 3` chars e obras desativadas ocultas (`404`) para não-moderadores.
4. **`capitulo` (`V5`, `V12`):** `/api/v1/capitulos` (`POST /obras/{obraId}`, `PUT /{id}/paginas` com trava *Anti-Nuke*, `GET /obras/{obraId}` resumido sem N+1, `GET /{id}` com URLs assinadas). Moderação (`MODERADOR` c/ motivo obrigatório, `ADMINISTRADOR` opcional): `PATCH /{id}/paginas/{ordem}` e `PUT /{id}/paginas/moderacao` (auditados em `logs_auditoria_admin`).
5. **`leitura` (`V6`):** `/api/v1/leitura/progresso` (`PUT` *Upsert*, `GET /historico`, `GET /obras/{obraId}`).
6. **`biblioteca` (`V7`):** `/api/v1/bibliotecas` (`PUT /obras/{obraId}`, `GET` c/ `status` e `apenasFavorito`, `DELETE /obras/{obraId}`).
7. **`comentarios` (`V8`):** `/api/v1/comentarios` (`HtmlUtils.htmlEscape`, histórico imutável de edições, *soft delete* e visão forense para `MODERADOR+`).
8. **`notificacoes` (`V9`):** `/api/v1/notificacoes` (`saveAll` para seguidores ativos, enriquecimento em lote `WHERE id IN (?)` zero N+1, anti-IDOR `404`).
9. **`administracao` (`V10`, `V11`, `V12`):** `/api/v1/administracao` (`modo-plataforma` com os 4 modos `LIVRE`/`RESTRITO`/`SUPER_RESTRITO`/`HIPER_RESTRITO` e cache `volatile`, suspensão/reativação, `papel`, `apoio` temporal `apoiador_ate` e `auditoria` imutável protegida por trigger PL/pgSQL `V11`).

## 3. Documentos Sob Demanda (Ler SOMENTE quando aplicável)
- **Vai mexer em Scans (`V13+` / `com.yomira.scan`)?** Leia `docs/specs/SPEC_SCANS_V13.md`.
- **Vai mexer no Frontend (`yomira-frontend/`)?** Leia `docs/specs/SPEC_FRONTEND_DESIGN.md`.
- **Precisa consultar aprendizados antigos (Fases 0–11)?** Consulte `docs/historico/LEARNING_ARCHIVE.md`.
- **Histórico Desduplicado de Leituras (Padrão Netflix VHS — Futuro `P1`):** Tabela `historico_capitulos_lidos` (`UNIQUE (usuario_id, capitulo_id)`, `quantidade_leituras`, disparo por evento sem poluir `logs_auditoria_admin`).
