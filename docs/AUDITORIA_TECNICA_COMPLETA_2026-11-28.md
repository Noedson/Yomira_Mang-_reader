# YOMIRA — Relatório Completo de Auditoria Técnica (Somente Leitura)

**Data:** 2026-11-28  
**Escopo e Metodologia:** Leitura integral (100% linha a linha) dos **85 arquivos Java de produção**, das **12 classes de teste (33 métodos `@Test`)**, das **11 migrações SQL (`V1` a `V11`)**, de `pom.xml`, `application.properties`, `docker-compose.yml`, `.gitignore`, `.env.example` e dos documentos `Yomira_Context.md`, `AGENTS.md`, `SECURITY.md`, `README.md` e `docs/LEARNING_PROGRESS.md`. Nenhum segredo foi exposto e nenhum código ou banco foi alterado.

> **Premissa Arquitetural Considerada:** O armazenamento físico em Object Storage compatível com S3/R2 (MinIO no Docker local / Cloudflare R2 em produção) já está deliberadamente planejado para a etapa pós-Scans (`Yomira_Context.md`, §5.3 item 5 e §6 P1). Portanto, o comportamento simulado atual de geração de caminhos em capas/páginas é tratado como **decisão de faseamento de infraestrutura**, e não como defeito de implementação.

---

## Reconhecimento do Ambiente (Etapa 1)

- **Git & Branch:** Branch `main` sincronizada com `origin/main`, *working tree* limpa (`nothing to commit`). Histórico recente reflete a conclusão dos 9 módulos base (`V1`–`V10`) e a rodada de blindagem pré-Scans (`9636909`, `ce9ea46`, `d9ce189`), incluindo a migração **`V11__blindagem_auditoria_e_indices.sql`**.
- **Proteção de Segredos:** O `.gitignore` da raiz ignora `.env`, `.env.*`, `*.key`, `*.pem`, `*.p12`, `*.jks` e `secrets/`, mantendo apenas `!.env.example`. `git ls-files` confirma **zero** arquivos sensíveis rastreados.
- **Dependências (`pom.xml`):** Java `21`, Spring Boot `4.1.3`, `webmvc`, `data-jpa`, `flyway` + `flyway-database-postgresql`, `postgresql`, `validation`, `security`, `actuator` e `com.auth0:java-jwt:4.5.0`. Ainda não constam no `pom.xml`: `spring-boot-starter-data-redis`, SDK S3/R2, `springdoc-openapi`, `Testcontainers` nem `jacoco-maven-plugin`.
- **Configuração Spring (`application.properties`):** Importa `.env` via `spring.config.import`, usa `ddl-auto=validate`, `open-in-view=false`, `max-page-size=50` e expõe apenas `/actuator/health` (`show-details=when-authorized`). Possui `show-sql=true` e `flyway.baseline-on-migrate=true` ativos globalmente e ainda não define perfis (`dev`/`test`/`prod`) nem limites explícitos de `multipart`.
- **Infraestrutura Docker (`docker-compose.yml`):** Define `postgres:16-alpine` e `redis:7-alpine` com volumes persistentes e healthchecks. No momento da auditoria, o daemon do Docker Desktop encontrava-se desligado na máquina local.

---

## A. Resumo Executivo

O Yomira apresenta uma **fundação arquitetural sólida e bem disciplinada**: separação clara em 9 pacotes de domínio, **100% dos repositórios encapsulados como *package-private*** (10 interfaces), zero uso de Lombok, uso consistente de `record` para DTOs, senhas com `BCrypt(12)`, login com proteção anti-enumeração e anti-*timing attack*, revogação imediata de JWT para contas suspensas, sanitização XSS na entrada de comentários com histórico forense, proteção discreta anti-IDOR (`404`) em notificações e comentários, validação binária de *Magic Bytes* em uploads e auditoria administrativa protegida por trigger *append-only* no PostgreSQL (`V11`).

Para transformar o estado atual na base ideal para o módulo **Scans (`V12`)** e para o **lançamento público**, os pontos reais de atenção concentram-se em:
1. **Performance e contratos HTTP nos módulos base:** há um **N+1 + exposição integral de páginas** em `GET /api/v1/capitulos/obras/{obraId}` (carrega as páginas de todos os capítulos da obra de uma só vez), N+1 de gêneros em `GET /api/v1/catalogo/obras`, filtros combinados que se sobrepõem em `ObraServico.listar` e `BibliotecaServico.listarMinhaBiblioteca`, erro HTTP `500` ao enviar lista vazia em `@NotEmpty Set<UUID>` no `ObraController`, permissão de registrar progresso em capítulo sem páginas (`totalPaginas == 0`), ausência de paginação em 3 listagens pessoais, falta de configuração `spring.servlet.multipart.max-file-size` (padrão Tomcat = 1 MB vs regra de 5 MB no código) e retorno `403` vazio em vez de `401 ProblemDetail` quando o token JWT está ausente ou expirado.
2. **Segurança operacional para internet aberta:** ausência de Rate Limiting (deixando `/login` exposto a força bruta e DoS de CPU por causa do custo deliberado do `BCrypt` 12) e enumeração de e-mail no cadastro público.
3. **Pré-requisitos diretos para Scans (`V12`):** `obras` e `capitulos` ainda não registram autoria física (`enviado_por_usuario_id`), status de desativação (`ativa`), custódia/adoção nem vínculo com Scan; qualquer `UPLOADER` global hoje altera capas/gêneros ou publica capítulos em qualquer obra; e os testes de catálogo/capítulo que usam `@WithMockUser` precisarão migrar para `Usuario` real antes de injetarmos `@AuthenticationPrincipal Usuario` nos controllers.

---

## B. Matriz de Implementação

| Domínio / Funcionalidade | Classificação | Justificativa Técnica |
| :--- | :--- | :--- |
| **Monólito Modular & Encapsulamento de Repositórios** | **IMPLEMENTADO, MAS COM PROBLEMAS** | Todas as 10 interfaces `*Repositorio` são *package-private* e os módulos de negócio formam um DAG limpo, mas `compartilhado` (`ConfiguracaoDeSeguranca`) importa `identidade` e `administracao`, gerando ciclo de pacotes na base. |
| **Validação de Mídia por *Magic Bytes* e Caminhos Seguros** | **IMPLEMENTADO E VERIFICADO** | Inspeção real dos 12 primeiros bytes (PNG, JPEG, WebP), trava contra sobrescrita de páginas e nomes `UUID` anti-*Path Traversal* funcionam conforme projetado para a fase pré-Storage. |
| **Cadastro, Login Anti-Timing e Perfil (`/meuPerfil`)** | **IMPLEMENTADO, MAS COM PROBLEMAS** | BCrypt 12, hash fictício anti-timing e `/meuPerfil` via `@AuthenticationPrincipal` estão corretos, mas o cadastro permite enumeração de e-mail (`422`), `Location` aponta para rota inexistente e `findByEmailIgnoreCase` não usa índice funcional `LOWER(email)`. |
| **Autenticação JWT (`HMAC-SHA256`) e Revogação Instantânea** | **IMPLEMENTADO, MAS COM PROBLEMAS** | Segredo >= 32 bytes *fail-fast*, filtro sem duplicidade (`ConfigurcaoFiltrosIdentidade`) e checagem `Usuario::isAtivo` funcionam bem, mas falta `AuthenticationEntryPoint` (retorna `403` vazio em vez de `401` RFC 9457). |
| **Modos Globais da Plataforma (`FiltroModoPlataforma`)** | **IMPLEMENTADO, MAS COM PROBLEMAS** | Os 4 modos, o anti-deadlock em `/login` e `/actuator/health` e a limpeza em rollback funcionam, mas `modoEmCache` é atualizado antes do commit (*dirty read* entre threads), é local à JVM e compara URI sem barra final. |
| **Catálogo de Obras e Gêneros Dinâmicos (`catalogo`)** | **IMPLEMENTADO, MAS COM PROBLEMAS** | Slugs `NFKD`, `page <= 20` e busca `>= 3` chars estão ativos, mas combinar `titulo` + `genero` ignora `titulo`, há N+1 em `generos`, DTO completo na vitrine e erro `500` potencial em `@NotEmpty Set<UUID>`. |
| **Listagem e Leitura de Capítulos (`capitulo`)** | **IMPLEMENTADO, MAS COM PROBLEMAS** | Bloqueia visitantes, ordena `NUMERIC(6,2)` e notifica apenas após envio de páginas, mas `listarPorObra` sofre de N+1 em `paginas_capitulo` e devolve todas as páginas de todos os capítulos da obra de uma só vez; falta `enviado_por_usuario_id`. |
| **Progresso e Histórico de Leitura (`leitura`)** | **IMPLEMENTADO, MAS COM PROBLEMAS** | Upsert `(usuario_id, obra_id)` e anti-IDOR funcionam, mas `registrarProgresso` aceita qualquer página em capítulos ainda sem páginas (`totalPaginas == 0`) e `/historico` não é paginado. |
| **Biblioteca Pessoal e Favoritos (`biblioteca`)** | **IMPLEMENTADO, MAS COM PROBLEMAS** | Upsert, remoção `204` e filtro de seguidores ativos (`!= ABANDONADO`) funcionam, mas combinar `status` + `apenasFavorito=true` ignora o `status`, não há paginação e o DTO retorna apenas `obraId` cru. |
| **Comentários, Histórico de Edições e Soft Delete (`comentarios`)** | **IMPLEMENTADO, MAS COM PROBLEMAS** | Edição parcial, histórico, visão pública vs moderação e `404` anti-IDOR estão implementados, mas `htmlEscape` pode estourar `VARCHAR(1000)` gerando `409`, `@ElementCollection` regrava o histórico inteiro via `DELETE + INSERT`, não há trava contra múltiplas avaliações do mesmo usuário na obra e deleção por moderador não gera log em `logs_auditoria_admin`. |
| **Notificações Internas (`notificacoes`)** | **IMPLEMENTADO, MAS COM PROBLEMAS** | Disparo pós-upload de páginas, enriquecimento sem N+1 (`buscarMapaPorIds`) e `404` anti-IDOR funcionam, mas `GET /notificacoes` não é paginado e `marcarTodasComoLida` executa `N` `UPDATE`s individuais em memória. |
| **Administração e Trilha de Auditoria (`administracao` + `V11`)** | **IMPLEMENTADO, MAS COM PROBLEMAS** | Hierarquia `MODERADOR`/`ADMINISTRADOR`, motivo contextual, anti-lockout, apoio temporal e trigger `V11` funcionam, mas faltam idempotência ao suspender/reativar, proteção contra `TRUNCATE`, FKs compatíveis com exclusão LGPD e escopo para auditar obras/comentários/Scans. |
| **Exclusão Definitiva de Obras e Capítulos pela Moderação Global** | **NÃO IMPLEMENTADO** | Prevista em `AGENTS.md` §3 e `Yomira_Context.md` §5.1.6; ainda não existem métodos/rotas `DELETE` em `catalogo` ou `capitulo`. |
| **Object Storage S3/R2/MinIO, Rate Limiting, Redis e URLs Pré-Assinadas** | **NÃO IMPLEMENTADO** | Planejados no roadmap pós-Scans (`Yomira_Context.md` §5.3.5 e §6 P1/P2). |
| **CORS, Perfis `dev`/`prod`, OpenAPI e Frontend Web** | **NÃO IMPLEMENTADO** | Planejados para a etapa de preparação de lançamento público (§6 P1). |
| **Módulo de Scans (`com.yomira.scan` — `V12`)** | **NÃO IMPLEMENTADO** | Regras de produto fechadas na seção 5.3 do `Yomira_Context.md`, pronto para iniciar. |
| **Execução em Runtime da Suíte de Testes e Cobertura `%`** | **NÃO VERIFICADO** | Docker Desktop desligado no momento da auditoria + testes apontando para o banco do `.env` + ausência de JaCoCo no `pom.xml`. |

---

## C. Problemas Encontrados (Priorizados por Gravidade)

### 1. Gravidade ALTA

- **[ALTO-01] Ausência de Rate Limiting e Vulnerabilidade a DoS Assimétrico de CPU no Login (`BCrypt` custo 12)**
  - **Onde:** `identidade/UsuarioController.java` (linhas 26–40), `identidade/UsuarioServico.java` (linhas 55–67) e `compartilhado/ConfiguracaoDeSeguranca.java` (linhas 37–42).
  - **Cenário de exploração e consequência:** Como o login executa deliberadamente `BCrypt` custo 12 (~250–350 ms de CPU) mesmo para e-mails inexistentes (`HAS_FICTICIO_TIME_ATTACK`, linha 61) e ainda não há rate limiting por IP, um script enviando 40–60 requisições/segundo para `/login` esgota 100% dos núcleos de CPU da aplicação (*Application-Layer DoS*), além de permitir força bruta, cadastro automatizado em massa e raspagem irrestrita.

- **[ALTO-02] Falta de Autorização por Titularidade (BOLA) e Falta de Rastreabilidade Física em Obras e Capítulos**
  - **Onde:** `compartilhado/ConfiguracaoDeSeguranca.java` (linhas 43–57), `catalogo/ObraController.java` (linhas 41–104) e `capitulo/CapituloController.java` (linhas 33–54).
  - **Cenário de exploração e consequência:** Nenhum endpoint de escrita em `catalogo` ou `capitulo` recebe `@AuthenticationPrincipal Usuario`. Qualquer conta com `UPLOADER` pode sobrescrever a capa (`PATCH /{id}/capa`), redefinir gêneros (`PUT /{id}/generos`) ou publicar capítulos em **qualquer** obra da plataforma, e o banco não registra qual pessoa física realizou o cadastro/upload (`AGENTS.md` §3). Essa modelagem de autoria/titularidade precisa entrar junto com o módulo `scan` (`V12`).

- **[ALTO-03] N+1 Severo + Exposição Integral de Todas as Páginas de Todos os Capítulos em `GET /api/v1/capitulos/obras/{obraId}`**
  - **Onde:** `capitulo/CapituloServico.java` (linhas 90–100) e `capitulo/DadosCapituloResposta.java` (linhas 16–29).
  - **Cenário de falha e consequência:** Ao listar o índice de capítulos de uma obra, `listarPorObra` mapeia cada entidade com `DadosCapituloResposta.resposta`, forçando o carregamento lazy de `capitulo.getPaginas()`. Em uma obra com 500 capítulos: (1) o Hibernate executa **1 + 500 queries SQL**; (2) o JSON devolve os caminhos de **todas as páginas de todos os 500 capítulos de uma só vez**, facilitando *scraping* da obra inteira em uma única chamada HTTP. A listagem por obra deve retornar um DTO resumido sem a coleção `paginas` (mantendo as páginas apenas em `GET /api/v1/capitulos/{capituloId}`).

---

### 2. Gravidade MÉDIA

- **[MÉDIO-01] Falta de `AuthenticationEntryPoint` e `AccessDeniedHandler` RFC 9457 (`403` Vazio em vez de `401 ProblemDetail`)**
  - **Onde:** `compartilhado/ConfiguracaoDeSeguranca.java` (linhas 30–75) e `administracao/FiltroModoPlataforma.java` (linhas 100–115).
  - **Problema:** Requisições sem token ou com JWT expirado/inválido caem no `Http403ForbiddenEntryPoint` padrão do Spring Security, retornando **HTTP `403 Forbidden` com corpo vazio** em vez de **HTTP `401 Unauthorized`** em formato `ProblemDetail`, impedindo que o futuro Frontend diferencie token expirado (`401`) de permissão insuficiente (`403`). Além disso, o JSON manual de `FiltroModoPlataforma` não inclui o campo `"timestamp"`.

- **[MÉDIO-02] Enumeração de Usuários no Endpoint Público de Cadastro**
  - **Onde:** `identidade/UsuarioServico.java` (linhas 37–40).
  - **Cenário de exploração:** `POST /api/v1/identidade/usuario` retorna `422` com `"Esse email já existe..."`, permitindo descobrir se determinado e-mail possui conta no Yomira (exposição de dado pessoal / LGPD).

- **[MÉDIO-03] Erro HTTP `500` Não Tratado em Validação de Parâmetro de Método (`@NotEmpty Set<UUID>`)**
  - **Onde:** `catalogo/ObraController.java` (linhas 91–97) e `compartilhado/tratamentoDeExcecao/TratadorGlobalDeExcecoes.java` (linhas 39–80).
  - **Problema:** `@RequestBody @NotEmpty Set<UUID> generosId` lança `HandlerMethodValidationException` no Spring Boot 4 quando recebe `[]`. Como essa exceção não possui `@ExceptionHandler` específico, ela cai no handler genérico `Exception.class` e responde **HTTP `500`** em vez de **`400 Bad Request`**.

- **[MÉDIO-04] Bugs de Filtros Combinados em Catálogo e Biblioteca**
  - **Onde:** `catalogo/ObraServico.java` (linhas 94–105) e `biblioteca/BibliotecaServico.java` (linhas 49–55).
  - **Problema:**
    - Em `ObraServico.listar`: enviar `?titulo=berserk&genero=fantasia` entra no `if (generoSlug != null ...)` e **ignora completamente o filtro `titulo`**.
    - Em `BibliotecaServico.listarMinhaBiblioteca`: enviar `?status=LENDO&apenasFavorito=true` entra no `if (Boolean.TRUE.equals(apenasFavorito))` e **ignora completamente o filtro `status`**.

- **[MÉDIO-05] Leitura/Progresso Permitido em Capítulos Vazios (`totalPaginas == 0`)**
  - **Onde:** `leitura/LeituraServico.java` (linhas 28–36) e `capitulo/CapituloServico.java` (linhas 90–108).
  - **Problema:** Em `LeituraServico.registrarProgresso`, a condição `if (totalPaginas > 0 && dados.paginaAtual() > totalPaginas)` não barra capítulos recém-cadastrados que ainda não receberam páginas (`totalPaginas == 0`), permitindo salvar `paginaAtual = 999` em um capítulo vazio. Capítulos sem páginas também aparecem para leitores comuns em `listarPorObra`.

- **[MÉDIO-06] Cache `modoEmCache` Atualizado Antes do Commit (*Dirty Read*) e Isolado por JVM**
  - **Onde:** `administracao/AdministracaoServico.java` (linhas 29–85) e `administracao/ConfiguracaPlataforma.java` (linhas 15–32).
  - **Problema:** `this.modoEmCache = dados.modo()` (linha 74) é executado antes do commit transacional, permitindo que outras threads leiam um modo ainda não confirmado no banco, além de não sincronizar entre múltiplas instâncias. `ConfiguracaPlataforma` também não possui `@Version`.

- **[MÉDIO-07] Ausência de Paginação em Notificações, Biblioteca e Histórico + `N` Updates em `marcarTodasComoLida` + N+1 em Obras**
  - **Onde:** `notificacoes/NotificacoesServico.java` (linhas 68–107), `biblioteca/BibliotecaController.java` (linhas 41–48), `leitura/LeituraController.java` (linhas 37–41) e `catalogo/ObraServico.java` (linhas 99–105).
  - **Problema:** Três listagens carregam todo o histórico do usuário em memória sem `Pageable`. `marcarTodasComoLida` faz `SELECT` + `N` `UPDATE`s individuais em vez de um `UPDATE` único via `@Modifying @Query`. `ObraServico.listar` inicializa `Obra.generos` de forma lazy item por item (N+1 queries) e retorna o DTO completo com `sinopse` na grade pública.

- **[MÉDIO-08] Índices Case-Sensitive vs Consultas `IgnoreCase` + Divergências de Tamanho e `@ElementCollection` sem Ordem**
  - **Onde:** `V2__criar_tabela_do_usuario.sql` (linha 17), `V3__criar_tabela_de_obras.sql` (linhas 10–22), `catalogo/Obra.java` (linhas 26–40), `V8__criar_tabrla_comentarios.sql` (linhas 29–36), `comentarios/Comentario.java` (linhas 41–44) e `V10__criar_estrutura_administrativa_e_modo_plataforma.sql` (linhas 40–41).
  - **Problemas:**
    1. `findByEmailIgnoreCase` e `findBySlugIgnoreCase` geram `UPPER(col) = UPPER(?)`, não aproveitando os índices B-Tree padrão de `uk_usuarios_email`, `uk_obras_slug` e `uk_generos_slug` (*Sequential Scan*); faltam índices funcionais `LOWER(...)` e índice `pg_trgm` para `findByTituloContainingIgnoreCase`.
    2. `obras.slug` é `VARCHAR(160)` na `V3` e `length = 150` em `Obra.java`; `obras.tipo` é `VARCHAR(150)` na `V3` e `length = 50` em `Obra.java`.
    3. `historico_edicoes_comentario` não tem PK nem `@OrderColumn`, fazendo o Hibernate deletar e reinserir todas as linhas do histórico a cada nova edição.
    4. `fk_auditoria_responsavel` e `fk_auditoria_alvo_usuario` não definem `ON DELETE`, impedindo exclusão física de conta (LGPD), e a trigger `V11` não cobre `TRUNCATE`.

- **[MÉDIO-09] Limite Multipart Padrão de 1 MB Conflitando com Regra de 5 MB + Portas Docker em `0.0.0.0`, Redis sem Senha e Falta de Perfis/CORS**
  - **Onde:** `application.properties` (linhas 1–34), `docker-compose.yml` (linhas 10–26) e `compartilhado/ConfiguracaoDeSeguranca.java` (linha 34).
  - **Problema:** `application.properties` não define `spring.servlet.multipart.max-file-size` nem `max-request-size`; o padrão do Tomcat embarcado (**1 MB** por arquivo / **10 MB** por request) bloqueará imagens reais entre 1,01 MB e 5 MB com `413` antes de chegar na regra de 5 MB dos serviços. Além disso, `docker-compose.yml` publica PostgreSQL e Redis em `0.0.0.0` (em vez de `127.0.0.1`), o Redis roda sem `requirepass`, `show-sql=true` e `baseline-on-migrate=true` estão ativos globalmente e ainda não há configuração de CORS.

---

### 3. Gravidade BAIXA e INFORMATIVA

- **[BAIXO-01] Estouro de `VARCHAR(1000)` Pós-Escape HTML (`409` Enganoso), Spam de Avaliações e Moderação de Comentários sem Auditoria**
  - **Onde:** `comentarios/ComentarioServico.java` (linhas 37–85).
  - **Problema:** `HtmlUtils.htmlEscape` expande caracteres especiais em entidades de 4–6 chars após o `@Size(max = 1000)`, podendo ultrapassar 1.000 chars no banco e disparar `409 Conflict` em vez de `400/422`. Não há limite de 1 nota por usuário/obra (*review bombing*), e deleções feitas por `MODERADOR` não gravam trilha em `logs_auditoria_admin`.

- **[BAIXO-02] Ciclo de Pacotes na Base (`compartilhado` ↔ `identidade` / `administracao`) e `@Transactional` sem `readOnly = true`**
  - **Onde:** `compartilhado/ConfiguracaoDeSeguranca.java` (linhas 14–16), `catalogo/ObraServico.java` (linha 168 — `buscarPorId`), `biblioteca/BibliotecaServico.java` (linha 70 — `listarUsuarioQueAcompanhaObra`) e `catalogo/Obra.java` (linhas 70–78 — atribuição duplicada no construtor).

- **[BAIXO-03] Falta de Idempotência em Suspensão/Reativação, `Location`s para Rotas Inexistentes e Comparação Estrita de URI no Filtro de Modo**
  - **Onde:** `administracao/AdministracaoServico.java` (linhas 97–152), `identidade/UsuarioController.java` (linhas 29–31), `comentarios/ComentarioController.java` (linhas 45–48) e `administracao/FiltroModoPlataforma.java` (linhas 41–43).

- **[INFORMATIVO-01] Padronização de Nomes e Typos**
  - Classes/métodos: `ConfiguracaPlataforma`, `ConfigurcaoFiltrosIdentidade`, `ProgressoLeituroRepositorio`, `NotificacoeController`, `DadoObraResposta`, `reposta(...)`, `isApoiadorAte()` e `DadosLogAuditoriaResposta.alvoUsuario`. *(Nunca renomear migrações já aplicadas como `V8__criar_tabrla_comentarios.sql` para preservar o checksum do Flyway).*

---

## D. Divergências Documentais

| Documento e Seção | O que o Documento Afirma | Estado Real do Repositório |
| :--- | :--- | :--- |
| **`Yomira_Context.md` (§2, linha 27)** | Cita scripts SQL versionados `V1`..`V10`. | A seção 4.1 já lista `V1` a `V11`, mas a tabela da seção 2 permaneceu com `V1`..`V10`. |
| **`Yomira_Context.md` (§3.4, item 2)** | Marca `page <= 20` e busca `>= 3` caracteres como *"planejado para Hardening do Catálogo"*. | **Já implementado** em `ObraServico.listar` (linhas 86–92). |
| **`Yomira_Context.md` (§3.4, itens 3 a 7)** | Descreve Minimização de DTO na vitrine, Rate Limiting Redis, Detector de Velocidade e URLs pré-assinadas por IP no presente. | São itens futuros do roadmap (§6 P0/P1/P2), ainda não implementados no código. |
| **`AGENTS.md` (§3)** | Exige rastreabilidade do usuário físico em uploads e exclusão definitiva de obras/capítulos restrita à Moderação Global. | Ainda não implementados em `catalogo`/`capitulo` (devem entrar na Fase 12). |
| **`README.md` (linhas 12, 17 e 41)** | Informa `Spring Boot 3.x`, `Testcontainers` e status na *"Fase 0 — Preparação do Ambiente"*. | O projeto usa **Spring Boot `4.1.3`**, não usa `Testcontainers` no `pom.xml` e já concluiu a **Fase 11.5**. |
| **`docs/LEARNING_PROGRESS.md` (linhas 135 e 230–260)** | Afirma que os 9 pacotes possuem `package-info.java` e mantém bloco antigo de retomada da Fase 6. | Apenas `comentarios` e `notificacoes` possuem `package-info.java`. |

---

## E. Riscos Técnicos e Auditoria dos Testes

- **Estrutura atual de testes:** **12 classes / 33 métodos `@Test`**, todos com `@SpringBootTest` (e `@Transactional` com rollback em 11 delas).
- **Execução em runtime (`NÃO VERIFICADO`):** Não executada nesta auditoria porque o Docker Desktop estava desligado no ambiente local e os testes conectam-se diretamente ao banco configurado no `.env` (sem banco `yomira_test` isolado).
- **Cobertura percentual (`NÃO VERIFICADO`):** Não há `jacoco-maven-plugin` configurado no `pom.xml`.
- **Lacunas e Riscos Principais:**
  1. **Zero testes de concorrência** (`ExecutorService` / `CountDownLatch` / `OptimisticLock` / `PESSIMISTIC_WRITE`).
  2. **Zero testes automatizados para a `V11` e blindagens da Fase 11.5** (trigger bloqueando `UPDATE`/`DELETE` em `logs_auditoria_admin`, `page > 20`, `titulo < 3` chars, trava de sobrescrita de páginas, rebaixamento de Admin e `apoiadorAte` no passado).
  3. **Incompatibilidade futura de `@WithMockUser` com Scans:** `ObraControllerTests` e `CapituloControllerTests` usam `@WithMockUser` (que injeta um `User` genérico do Spring Security em vez da entidade `com.yomira.identidade.Usuario`). Assim que `ObraController` e `CapituloController` passarem a receber `@AuthenticationPrincipal Usuario` na Fase 12, `@WithMockUser` injetará `null` e quebrará esses testes se não forem migrados para autenticação real.

---

## F. Preparação para o Módulo Scans (`V12`)

*(Como a `V11__blindagem_auditoria_e_indices.sql` já existe, o módulo `com.yomira.scan` iniciará na migração **`V12`**, seguindo as decisões já confirmadas na seção 5.3 do `Yomira_Context.md`: quórum `2/3` `(totalLideresAtivos * 2 + 2) / 3`, `TITULAR` + `PARCEIRA`, no máximo 1 liderança ativa por usuário e transferência para custódia do Yomira).*

**Dependências técnicas que precisam ser tratadas antes ou na abertura da `V12`:**
1. **Colunas de Governança e Rastreabilidade em `obras` e `capitulos`:**
   - Em `obras`: `ativa BOOLEAN NOT NULL DEFAULT TRUE`, `disponivel_adocao BOOLEAN NOT NULL DEFAULT FALSE` e `criado_por_usuario_id UUID REFERENCES usuarios(id)`.
   - Em `capitulos`: `enviado_por_usuario_id UUID` (rastreabilidade física obrigatória) e `scan_id UUID` opcional (identificando qual Scan titular ou parceira publicou o capítulo, ou `NULL` quando for publicação oficial da equipe global).
2. **Ajuste do RBAC de Borda em `ConfiguracaoDeSeguranca`:**
   - Hoje `POST /api/v1/catalogo/obras`, `PATCH /{id}/capa`, `PUT /{id}/generos` e `POST/PUT /api/v1/capitulos/**` exigem `hasAnyRole("UPLOADER", "MODERADOR", "ADMINISTRADOR")`, o que barraria membros/líderes de Scans comunitárias (cujo papel global permanece `PapelUsuario.LEITOR`).
   - Essas rotas deverão exigir `authenticated()` na borda e validar a permissão contextual no Serviço (*equipe global autorizada OU membro ativo com `PapelNaScan` adequado na Scan `TITULAR`/`PARCEIRA` da obra*).
   - `FiltroModoPlataforma` já está 100% aderente: continua barrando membros/líderes de Scans nos modos `SUPER_RESTRITO` e `HIPER_RESTRITO`.
3. **Índices Parciais e Lock Pessimista no Banco:**
   - `UNIQUE (usuario_id) WHERE papel = 'LIDER' AND ativo = true` em `membros_scans`.
   - `UNIQUE (obra_id) WHERE tipo_vinculo = 'TITULAR' AND ativo = true` em `obras_scans`.
   - `@Lock(LockModeType.PESSIMISTIC_WRITE)` (`SELECT ... FOR UPDATE` na linha da `Scan`) ao remover/sair da liderança, avaliar quórum `2/3` ou encerrar a Scan.
4. **Eventos Transacionais para Preservar o DAG (`capitulo → catalogo → scan → identidade`):**
   - Uso de `ApplicationEventPublisher` quando uma Scan for banida/encerrada ou um líder for suspenso globalmente, transferindo obras exclusivas para custódia do Yomira sem criar dependência circular entre módulos.
5. **Evolução de Constraints Existentes:**
   - Incluir `'CONVITE_SCAN'` e `'GOVERNANCA_SCAN'` em `chk_notificacoes_tipo`.
   - Expandir `logs_auditoria_admin` (`chk_auditoria_acao` + referência opcional de Scan/Obra) para auditar banimento de Scan, adoção de obra e exclusão definitiva de obras/capítulos pela Moderação Global.

---

## G. Preparação para Lançamento Público

### 1. Indispensável para o Primeiro Lançamento Público
- **Object Storage Real + CDN (MinIO local / Cloudflare R2 em produção):** Persistência real de capas (públicas via CDN) e páginas (privadas via URLs pré-assinadas de curta duração), ajuste de `spring.servlet.multipart.max-file-size=5MB` / `max-request-size=250MB` e validação de dimensões máximas de imagem contra *Pixel Bombs*.
- **Saneamento de Capítulos e Moderação de Conteúdo:** Separar DTO resumido em `listarPorObra` (sem páginas/N+1), ocultar capítulos sem páginas para leitores e implementar exclusão definitiva de obras/capítulos restrita à Moderação Global com auditoria.
- **Segurança de Borda, Perfis (`dev`/`test`/`prod`), CORS e HTTPS:** Desativar `show-sql` e `baseline-on-migrate` em `prod`, padronizar `401`/`403` em RFC 9457, restringir CORS ao domínio oficial, exigir senha no Redis (`requirepass`), restringir portas de banco/Redis à rede privada/`127.0.0.1` e operar atrás de Proxy Reverso/WAF com HTTPS sem expor a porta `8080`.
- **Rate Limiting Essencial (via Redis):** Proteção de `/login`, `/usuario`, catálogo e leitura contra força bruta e DoS de BCrypt.
- **Frontend Web Mínimo Viável:** Catálogo, leitor, login/cadastro (sem JWT em `localStorage`), estante/progresso, área de Scans e painel de moderação/administração.
- **Backups Testados, Observabilidade, LGPD e Direitos Autorais (DMCA):** Rotina automatizada de backup do PostgreSQL com teste real de restauração, logs estruturados, Termos de Uso, Política de Privacidade, fluxo de exclusão/anonimização de conta e canal de denúncias/remoção de conteúdo infrator.

### 2. Pode Ficar para Pós-Lançamento
- Documentação interativa OpenAPI/Swagger.
- *Refresh Token* rotativo com detecção de reuso no Redis.
- Detector automatizado de velocidade sobre-humana em capítulos (*Velocity Check*).
- URLs pré-assinadas vinculadas ao IP (*IP-Bound Signed URLs*) e leitor renderizado em `<canvas>`.
- Cache Redis de vitrines públicas e Pub/Sub do `ModoOperacaoPlataforma` para múltiplas réplicas.
- Notificações assíncronas (*Transactional Outbox*).

---

## H. Plano de Ação Priorizado (P0, P1 e P2)

| Prioridade | O que precisa ser feito | Por que precisa ser feito | Arquivos provavelmente envolvidos | Critério objetivo de conclusão | Dependências |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **P0-1** | Isolar banco de testes (`application-test.properties`), adicionar JaCoCo, migrar `@WithMockUser` para `Usuario` real e rodar a suíte com testes extras para `V11`/Fase 11.5 | Confirma o estado real dos testes sem tocar no banco de dev e evita quebra quando `@AuthenticationPrincipal Usuario` entrar em `catalogo`/`capitulo` | `pom.xml`, `src/test/resources/application-test.properties`, `ObraControllerTests.java`, `CapituloControllerTests.java`, `AdministracaoControllerTests.java` | `.\mvnw.cmd test` 100% verde em banco isolado + relatório JaCoCo gerado | Nenhuma |
| **P0-2** | Corrigir N+1 e exposição de páginas em `CapituloServico.listarPorObra`, bloquear leitura de capítulos vazios, padronizar `401`/`403`/`400` RFC 9457, ajustar `modoEmCache` (`afterCommit`), limites `multipart`, filtros combinados e documentação | Elimina gargalos, bugs funcionais e inconsistências de contrato HTTP antes de acoplar Scans e Frontend | `CapituloServico.java`, `DadosCapituloResumoResposta.java` *(novo)*, `LeituraServico.java`, `ConfiguracaoDeSeguranca.java`, `TratadorGlobalDeExcecoes.java`, `AdministracaoServico.java`, `ObraServico.java`, `BibliotecaServico.java`, `application.properties`, `README.md`, `Yomira_Context.md` | Zero N+1 em listagem de capítulos, `400`/`401`/`403` em `ProblemDetail`, filtros combinados testados e docs alinhados | `P0-1` |
| **P0-3** | Modelar e implementar a migração `V12` e o módulo `com.yomira.scan` + autoria física, desativação (`OBRA_DESATIVADA`) e exclusão definitiva exclusiva da Moderação Global | Entrega a Fase 12 completa e resolve a titularidade e rastreabilidade forense em obras e capítulos (`ALTO-02`) | `V12__*.sql`, `com.yomira.scan/*`, `ConfiguracaoDeSeguranca.java`, `Obra*.java`, `Capitulo*.java`, `TipoNotificacao.java`, `TipoAcaoAuditoria.java`, `AdministracaoServico.java`, `Scan*Tests.java` | Ciclo de vida de Scans, quórum `2/3`, lock pessimista do último líder, parcerias e custódia 100% cobertos por testes verdes | `P0-1`, `P0-2` |
| **P1-1** | Implementar Object Storage S3-compatible (MinIO no Docker / Cloudflare R2 em prod), URLs pré-assinadas e validação de dimensões contra *Pixel Bombs* | Viabiliza armazenamento e entrega real, segura e econômica das capas e páginas para lançamento | `docker-compose.yml`, `.env.example`, `pom.xml`, `ArmazenamentoCapaServico.java`, `CapituloServico.java`, serviço de storage | Imagens reais salvas/lidas via bucket, *Pixel Bombs* rejeitadas (`422`) e URLs efêmeras funcionando | `P0-3` |
| **P1-2** | Integrar Redis com senha + Rate Limiting, paginar listagens restantes, otimizar `marcarTodasComoLida`, criar índices `LOWER`/`pg_trgm` e separar perfis `dev`/`prod` + CORS | Mitiga força bruta e DoS de CPU no login (`ALTO-01`), elimina *Sequential Scans* e blinda a configuração de produção | `pom.xml`, `docker-compose.yml`, `application-dev.properties`, `application-prod.properties`, `V13__*.sql`, filtro de Rate Limit, serviços de `notificacoes`/`biblioteca`/`leitura` | Excesso de chamadas retorna `429 ProblemDetail`, portas isoladas em `127.0.0.1` e perfil `prod` sem `show-sql`/`baseline` | `P0-2` |
| **P1-3** | Adequação LGPD, denúncias/DMCA, OpenAPI, Frontend Web (sem JWT em `localStorage`), proxy HTTPS e backup automatizado testado | Requisitos operacionais, legais e de interface indispensáveis para abrir o Yomira ao público | Novos endpoints de conta/denúncia, projeto `yomira-frontend/`, scripts de backup e proxy reverso | Fluxo completo navegável via HTTPS e restauração de backup validada | `P0-3`, `P1-1`, `P1-2` |
| **P2-1** | Refresh Token rotativo, Detector de Velocidade em capítulos, URLs pré-assinadas por IP, leitor em `<canvas>` e cache Redis de vitrine | Camadas avançadas de retenção de sessão, escala e defesa contra *scrapers-as-a-service* de IA | `identidade`, `capitulo`, `catalogo`, `yomira-frontend` | Reuso de refresh token revoga sessão, scraping veloz bloqueado e vitrine servida via cache | `P1-1`, `P1-2`, `P1-3` |

---

## I. Próximos Três Passos Recomendados

1. **Passo 1 (`P0-1`):** Subir os containers Docker, configurar um banco de testes isolado (`application-test.properties`) com JaCoCo, trocar `@WithMockUser` por helper de `Usuario` autenticado real e rodar `.\mvnw.cmd test` validando a suíte atual + testes da `V11` e das travas da Fase 11.5.
2. **Passo 2 (`P0-2`):** Corrigir os gargalos e contratos base antes de iniciar Scans — especialmente o DTO sem páginas/N+1 em `CapituloServico.listarPorObra`, o bloqueio de leitura em capítulos vazios (`0` páginas), a distinção `401` vs `403` em RFC 9457, o handler de `HandlerMethodValidationException` (`400`), os limites `multipart`, os filtros combinados e o alinhamento documental.
3. **Passo 3 (`P0-3`):** Desenhar e implementar passo a passo a migração **`V12`** e o módulo **`com.yomira.scan`** (grupos, convites, co-liderança com lock pessimista, quórum `2/3`, parcerias `TITULAR`/`PARCEIRA`, custódia do Yomira e exclusão definitiva exclusiva da Moderação Global).
