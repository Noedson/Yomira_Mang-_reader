# Auditoria Técnica do Yomira — 2026-11-28 (somente leitura)

Inspeção por amostragem dirigida. Lidos: configuração de segurança, filtros, migrations V1–V11, serviços de identidade, administração, capítulo e comentários, tratador de exceções, armazenamento de capas, controllers de catálogo e capítulo. **Não lidos linha a linha:** biblioteca, leitura, notificações e o corpo dos testes (NÃO VERIFICADO).

Ambiente: branch `main`, working tree limpo, último commit `9636909`. Spring Boot 4.1.3, Java 21, Flyway, java-jwt 4.5.0, PostgreSQL 16, Redis (sobe no Docker, sem uso no código). 97 arquivos Java, 11 migrations, 12 classes de teste.

## A. Resumo executivo

- Arquitetura base boa: 9 módulos coerentes, `ddl-auto=validate`, `open-in-view=false`, login anti-enumeração, 500 sem stack trace.
- **Maior risco:** upload de capas e páginas **não grava arquivo**. `ArmazenamentoCapaServico.validarEArmazenarCapa` e `CapituloServico.validarEGerarUrlPagina` só validam bytes e devolvem uma string de URL.
- **A V11 já existe** (trigger de imutabilidade da auditoria + índices). `Yomira_Context.md` e `AGENTS.md` ainda dizem V1–V10 e `scan` = V11. O módulo Scans deve começar na **V12**.
- Testes **não foram executados** (ver seção E).

## B. Matriz de implementação

| Item | Classificação |
|---|---|
| Cadastro/login (BCrypt 12, hash fictício anti-timing, `LEITOR` forçado) | IMPLEMENTADO E VERIFICADO |
| JWT HS256, fail-fast < 32 bytes, `isAtivo` por requisição | IMPLEMENTADO E VERIFICADO |
| RBAC por rota (`ConfiguracaoDeSeguranca`) | IMPLEMENTADO E VERIFICADO |
| Filtro de modos da plataforma | IMPLEMENTADO, MAS COM PROBLEMAS (C3, C8) |
| Auditoria administrativa (tabela + trigger V11) | IMPLEMENTADO, MAS COM PROBLEMAS (C7) |
| Comentários (htmlEscape, soft delete, histórico) | IMPLEMENTADO, MAS COM PROBLEMAS (C6) |
| Catálogo (obra, gênero, slug, busca, page <= 20) | PARCIALMENTE IMPLEMENTADO (C2, C5) |
| Capa e páginas (magic bytes, UUID, 5 MB) | PARCIALMENTE IMPLEMENTADO (C1) |
| Capítulos | IMPLEMENTADO, MAS COM PROBLEMAS (C2, C4) |
| Biblioteca, leitura, notificações | NÃO VERIFICADO |
| Exclusão definitiva de obra/capítulo pela moderação | NÃO IMPLEMENTADO |
| URLs pré-assinadas por IP | NÃO IMPLEMENTADO |
| Rate limiting, detector de velocidade, uso do Redis | NÃO IMPLEMENTADO |
| CORS | NÃO IMPLEMENTADO |
| Módulo `scan` | NÃO IMPLEMENTADO (esperado) |
| Cobertura percentual | NÃO VERIFICADO (sem JaCoCo) |

## C. Problemas encontrados

| # | Gravidade | Onde | Descrição |
|---|---|---|---|
| C1 | CRÍTICO (funcional) | `ArmazenamentoCapaServico.validarEArmazenarCapa`; `CapituloServico.enviarPaginas`/`validarEGerarUrlPagina` | Nada é persistido; API responde sucesso e notifica seguidores sem imagens. `URL_BASE_CDN` fixa no código. |
| C2 | ALTO | `ConfiguracaoDeSeguranca`, `CapituloServico` | Qualquer `UPLOADER` global cria capítulo/envia páginas em qualquer obra; sem vínculo obra→autor. Bloqueia Scans. |
| C3 | MÉDIO | `AdministracaoServico.modoEmCache` (l. 26, 50, 71) | Cache `volatile` local à JVM (multi-instância inconsistente) e atualizado antes do commit. |
| C4 | MÉDIO | `CapituloServico.enviarPaginas` | Sem lock na checagem "já tem páginas"; notificação síncrona na transação do upload. |
| C5 | MÉDIO | `ObraServico.listar` (l. 104) | `LIKE %x%` sem índice trigram; mínimo de 3 caracteres não confirmado. |
| C6 | MÉDIO | `ComentarioServico.editar` | Editar comentário alheio retorna 422 com mensagem (esperado 404 discreto); risco de escape duplo. |
| C7 | MÉDIO | `AdministracaoServico.registrarAuditoria` (l. 244), V10/V11 | Truncamento em 500 chars; só 5 ações auditáveis; trigger não cobre TRUNCATE; FK sem `ON DELETE`. |
| C8 | MÉDIO | `FiltroModoPlataforma` (l. 41–43) | Condição sem parênteses claros; URI exata (`/actuator/health/` bloqueado); JSON manual fora de `ProblemDetail`. |
| C9 | MÉDIO | `TratadorGlobalDeExcecoes` | Sem handlers de `AccessDenied`/`Authentication`; chaves inconsistentes (`timestap`, `Data e hora`). |
| C10 | MÉDIO | `application.properties` | `show-sql=true` global, `baseline-on-migrate=true`, sem perfis dev/prod, fallbacks de datasource. |
| C11 | BAIXO | `EntidadeBase.hashCode` | `getClass().hashCode()`: seguro, mas ruim para coleções grandes. |
| C12 | BAIXO | Upload | Só 12 bytes de magic; sem validação de dimensão; até 200×5 MB por requisição. |
| C13 | BAIXO | `FiltroAutenticacaoJwt` | `@Component` + encadeado manualmente (contraria AGENTS); 1 consulta/requisição. |
| C14 | INFO | Nomes | Typos (`ConfiguracaPlataforma`, `NotificacoeController`, `V8__...tabrla...`). Não renomear migrations aplicadas. |
| C15 | INFO | `.env` | Não rastreado pelo Git; confirmar regra `.env` no `.gitignore`. |

Pontos positivos: BCrypt 12, anti-timing, `isAtivo` por requisição, anti mass assignment, `ProblemDetail`, UUID v4, `max-page-size=50`, trigger append-only, hierarquia de moderação e auditoria na mesma transação.

## D. Divergências documentais

| Documento | Diz | Código real |
|---|---|---|
| Context §4.1 / AGENTS | V1–V10; scan = V11 | V11 existe; scan = V12 |
| Context §5.2 | notificações evoluem | `chk_notificacoes_tipo` só tem NOVO_CAPITULO, MODERACAO, SISTEMA |
| Context / AGENTS | exclusão definitiva só pela moderação | nenhum DELETE de obra/capítulo |
| Context | entrega privada, URLs pré-assinadas | só string de caminho; sem endpoint de entrega |
| Context | rate limit, Redis, detector | nada implementado |
| Context | CORS restrito | sem CORS |
| README | Spring Boot 3.x, Testcontainers | Boot 4.1.3; sem Testcontainers |

## E. Riscos técnicos e testes

~33 `@Test` em 12 classes, todos `@SpringBootTest` + `@Transactional` contra o **PostgreSQL de desenvolvimento**, sem Testcontainers nem perfil de teste. **Suíte não executada**: rodaria Flyway no banco persistente (violaria a regra de não alterar o banco); consulta a `flyway_schema_history` foi ambígua. Resultado: NÃO VERIFICADO.

Lacunas: nenhum teste de concorrência; só `UsuarioRepositorioTests` testa banco (nada do trigger V11 ou constraints); sem teste de JWT adulterado/expirado no filtro; cobertura não medível.

Riscos: C1, C2 e ausência de rate limit (força bruta no login); `ON DELETE CASCADE` generalizado apaga progresso/comentários ao excluir obra (exige soft delete); nenhum `@Lock`/`PESSIMISTIC_WRITE` no código; nenhum `ApplicationEventPublisher`; dependência circular não verificada por ferramenta.

## F. Preparação para Scans (V12)

1. Corrigir numeração V11→V12 na documentação.
2. Decidir quórum, titularidade (TITULAR/PARCEIRA) e saída/suspensão do último líder (Context §5.3).
3. Adicionar `scan_id`, `enviado_por_usuario_id`, `disponivel_adocao` a obras/capítulos, com backfill; resolver C2.
4. Definir estratégia de lock pessimista (sem precedente no código).
5. Estender `chk_notificacoes_tipo` e `chk_auditoria_acao`.
6. Introduzir eventos transacionais.
7. Modos da plataforma: filtro usa só `PapelUsuario`/apoio, compatível com o Context.
8. Armazenamento real (C1) antes de custódia de obras.

## G. Lançamento público

**Indispensável:** storage real + CDN; frontend mínimo (token fora de `localStorage`); perfil `prod` (sem show-sql/baseline, CORS, HTTPS, proxy, porta 8080 oculta); rate limiting; backup com teste de restauração; logs/métricas; termos, privacidade, LGPD (inclui exclusão de conta); denúncia/direitos autorais e exclusão definitiva pela moderação; banco de teste isolado + CI.

**Depois:** OpenAPI, refresh token rotativo, detector de velocidade, cache Redis de vitrine, URLs pré-assinadas por IP, leitor em canvas, notificações assíncronas, Scans completos.

## H. Plano de ação

| Prio | Tarefa | Arquivos | Critério de conclusão | Depende de |
|---|---|---|---|---|
| P0-1 | Banco de teste isolado e suíte real | `application-test.properties`, `docker-compose.yml`, pom | `.\mvnw.cmd test` passa sem tocar o banco de dev | — |
| P0-2 | Corrigir documentação (V12, README) | Context, AGENTS, README, LEARNING_PROGRESS | Divergências da seção D zeradas | — |
| P0-3 | Storage real de capas/páginas | `ArmazenamentoCapaServico`, `CapituloServico`, interface de storage | Upload grava arquivo e URL/endpoint o devolve | P0-1 |
| P0-4 | Decisões do Scan + vínculo obra→dono | Context, futura V12 | 3 decisões registradas | P0-2 |
| P1-1 | Contrato de erro único (C9) | `TratadorGlobalDeExcecoes`, `FiltroModoPlataforma`, `ConfiguracaoDeSeguranca` | 401/403/409 em RFC 9457 com testes | P0-1 |
| P1-2 | Perfis dev/prod, CORS (C10) | `application*.properties`, `ConfiguracaoDeSeguranca` | `prod` sobe sem SQL no log | P0-1 |
| P1-3 | Rate limiting via Redis | `compartilhado`, filtros | 429 após limite, com teste | P1-2 |
| P1-4 | Cache de modo consistente (C3) | `AdministracaoServico` | Atualiza só após commit ou via Redis | P1-3 |
| P1-5 | Testes de concorrência, trigger V11, JWT inválido | testes | Testes novos passando | P0-1 |
| P2-1 | Exclusão definitiva pela moderação + auditoria | `ObraServico`, `CapituloServico`, `TipoAcaoAuditoria`, migration | Endpoint e auditoria testados | P0-4 |
| P2-2 | Trigram, validação de dimensão, LGPD, OpenAPI | migrations, serviços | Por item | P1 |

## I. Próximos três passos

1. P0-1: banco de teste isolado e execução real da suíte.
2. P0-2: corrigir `Yomira_Context.md` e `AGENTS.md` (V11 existe; scan = V12).
3. P0-3: projetar o storage real de capas e páginas.
