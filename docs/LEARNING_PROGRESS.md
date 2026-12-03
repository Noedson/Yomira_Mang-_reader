# Registro de Progresso e Aprendizado — Yomira

---

## 📌 Status Atual do Projeto
- **Fase Atual:** Fase 11.5 Concluída + **Infraestrutura Pré-Produção (MinIO/S3, Redis Rate Limit & Cache, Stress Test k6) e Fundação + Auth/Catálogo/Uploader do Frontend (`yomira-frontend/`) integrados e validados!**
- **Última Tarefa Concluída:**
  1. **Aquecimento Pré-`V12` (`P0.1`) 100% concluído** (`33/33` testes verdes com JWT real, `DadosCapituloResumoResposta` eliminando N+1/exposição de páginas na listagem e filtros combinados corrigidos).
  2. **Object Storage S3/MinIO completo** (`com.yomira.compartilhado.armazenamento`: upload real de capas públicas em `yomira-capas` e páginas privadas em `yomira-capitulos` com URLs pré-assinadas de 5 min).
  3. **Stress Test k6 (`1.000 VUs`, `0,00%` erro) + Tuning Java 21** (Virtual Threads + HikariCP `30`) e **Integração Redis** (Cache em `ObraServico` + `FiltroRatingLimiting` barrando `99,29%` de rajadas abusivas com `429`).
  4. **Frontend Editorial Cósmico (`yomira-frontend/`)** com sessão BFF `HttpOnly` (`/entrar`), `BarraNavegacao`, Home conectada ao catálogo real, Área do Uploader & Revisão da Moderação completa (`/uploader`, `/uploader/capas`, `/uploader/capitulos` e **`/uploader/paginas` exclusiva para `MODERADOR`/`ADMINISTRADOR`**), Página de Detalhes da Obra (`/obras/[id]`) e **Leitor Anti-Scraping em `<canvas>` (`/ler/[capituloId]`)** em cascata vertical com Proxy BFF e sincronização automática de progresso.
- **Próxima Tarefa:**
  - **Frente Frontend:** Evoluir experiências do leitor e governança (`/catalogo` filtrável, `/biblioteca`, comentários na obra, ou painéis dedicados `/moderacao` e `/administracao`).
  - **Frente Backend (`Fase 12`):** Migração `V13__criar_sistema_scans_e_vinculos.sql` e módulo `com.yomira.scan`.

---

## 🧠 O que Aprendemos até Aqui

### Fase 0 — Governança e Ambiente
1. **Mapeamento de Ambiente:** Identificação das versões de Java, Maven, Git e Docker. Compreensão da importância de fixar o Java 21 LTS como alvo.
2. **Importância do .gitignore:** Prevenção contra envio acidental de arquivos binários compilados (`target/`), configurações de IDEs e, criticamente, arquivos de credenciais (`.env`).
3. **Governança de IA (AGENTS.md):** Estabelecimento do papel da IA como mentora/professora, garantindo que o desenvolvedor Noedson escreva o código e compreenda cada decisão.
4. **Segurança por Padrão (SECURITY.md):** Formalização do compromisso com princípio de privilégio mínimo, parametrização e proteção de segredos.

### Fase 1 — Infraestrutura Local, Spring Boot e Flyway
5. **Sintaxe de Arquivos `.env` e `.yml`:** Entendimento de que variáveis em `.env` não devem ter espaços ao redor do `=`, e da importância da indentação e declaração de `volumes:` nomeados no `docker-compose.yml` para persistência de dados.
6. **Monólito Modular e Linguagem Ubíqua:** Organização do código por domínios de negócio em português (sem acentos em nomes de pacotes Java: `identidade`, `catalogo`, `capitulo`, `leitura`, `biblioteca`, `comentarios`, `notificacoes`, `administracao`, `compartilhado`) em vez de pastas técnicas genéricas.
7. **Segurança e Performance no Banco de Dados (JPA + Flyway):**
   - Uso de `spring.config.import` para ler o `.env` sem expor senhas no código.
   - Uso de `spring.jpa.hibernate.ddl-auto=validate` em conjunto com o **Flyway**, garantindo que toda evolução de schema ocorra via scripts SQL versionados (`V1__init_schemas.sql`).
   - Desativação do *Open Session in View* (`spring.jpa.open-in-view=false`) para evitar retenção desnecessária de conexões do banco durante a renderização HTTP.

### Fase 2 — Arquitetura Compartilhada (`compartilhado`) e Preparação de `identidade`
8. **Entidade Base (`@MappedSuperclass`) e Segurança de Domínio:**
   - Identificadores `UUID` gerados automaticamente para mitigar ataques de enumeração e **IDOR**.
   - Auditoria automática de datas (`@CreatedDate`, `@LastModifiedDate` com `Instant` em UTC) e controle de concorrência otimista (`@Version`).
   - Imutabilidade externa: ausência de `setters` para campos sensíveis de infraestrutura (`id`, `criadoEm`, `atualizadoEm`, `versao`) prevenindo **Mass Assignment**.
   - Implementação segura de `equals` e `hashCode` para entidades JPA (evitando colisão de entidades novas com `id == null` e mudança de hash após persistência), além da decisão arquitetural de **não utilizar Lombok** em prol de código Java 21 explícito (`record` para DTOs e entidades JPA sem efeitos colaterais de bytecode).
   - Isolamento de `@EnableJpaAuditing` em `ConfiguracaoAuditoriaJPA` para não quebrar futuros testes fatiados (`@WebMvcTest`).
9. **Tratamento Global de Exceções (RFC 9457 `ProblemDetail`):**
   - Criação de exceções de negócio (`RecursoNaoEncontradoExcecao`, `RegraDeNegocioExcecao`) estendendo `RuntimeException` para garantir rollback transacional automático no Spring.
   - Centralização no `@RestControllerAdvice` (`TratadorGlobalDeExcecoes`) retornando `ProblemDetail` padronizado (HTTP 404, 400 para `@Valid`, 422 para regras de negócio) e um fallback HTTP 500 que registra a stack trace apenas no log interno do servidor (`log.error(..., ex)`), sem jamais vazar detalhes internos para o cliente.

### Fase 3 / Fase 4 — Módulo `identidade` (Domínio e Persistência)
10. **Defesa em Profundidade no Banco de Dados e JPA (`Usuario` & `V2`):**
    - Uso de `@Enumerated(EnumType.STRING)` combinado com `CHECK constraint` (`chk_usuarios_papel`) no PostgreSQL, impedindo corrupção silenciosa ou escalada de privilégios por reordenação ordinal de enums.
    - Uso de constraint `UNIQUE` (`uk_usuarios_email`) no banco para impedir contas duplicadas mesmo sob concorrência (*Race Condition*).
    - Construtor vazio `protected Usuario()` para satisfazer o Hibernate sem permitir instanciação de usuários inválidos no código.
11. **Encapsulamento de Módulo com Visibilidade *Package-Private*:**
    - Manutenção do pacote plano em `com.yomira.identidade` para declarar `interface UsuarioRepositorio` **sem** o modificador `public`. Isso impede em tempo de compilação que outros módulos (`catalogo`, `comentarios`, etc.) acessem a tabela de usuários diretamente e façam *bypass* das regras de segurança do serviço de identidade.
12. **Consultas Derivadas (*Query Methods*) e Testes Transacionais:**
    - Uso de `findByEmailIgnoreCase` e `existsByEmailIgnoreCase` gerando `PreparedStatements` parametrizados (`?`) nativamente protegidos contra *SQL Injection*.
    - Uso de `@Transactional` em testes de integração JUnit 5 (sem modificador `public` e com sufixo `*Tests.java` para o Maven Surefire) realizando rollback automático após cada teste.
13. **Hashing Seguro de Senhas (`BCryptPasswordEncoder`) e Segurança de API (`SecurityFilterChain`):**
    - Diferença entre criptografia reversível e hashing unidirecional com *Salt* aleatório e fator de custo (`BCrypt` custo 12 = $2^{12}$ rodadas, prevenindo *Rainbow Tables* e força bruta).
    - Política *Stateless* (`SessionCreationPolicy.STATELESS`) para escalabilidade horizontal e *Deny-by-Default* (`anyRequest().authenticated()`).
14. **Blindagem de Entrada/Saída com DTOs `record` e Serviço de Cadastro (`UsuarioServico`):**
    - Prevenção de *Mass Assignment* e escalada de privilégio: `DadosCadastroUsuario` não aceita papel na entrada e `UsuarioServico` força `PapelUsuario.LEITOR`.
    - Limite `@Size(min = 8, max = 72)` na senha para respeitar o limite de 72 bytes do BCrypt e prevenir *DoS* por exaustão de CPU com senhas gigantes.
    - Sobrescrita do `toString()` no `DadosCadastroUsuario` mascarando `senha = [PROTEGIDO]` para evitar vazamento em logs, e `DadosUsuarioResposta` sem o campo `senhaHash`.
    - Normalização universal de e-mail com `trim().toLowerCase(Locale.ROOT)`.
15. **Autenticação Stateless com JWT (`TokenJwtServico` & `FiltroAutenticacaoJwt`):**
    - Assinatura criptográfica `HMAC-SHA256` com verificação *Fail-Fast* exigindo segredo (`JWT_SEGREDO`) de no mínimo 32 bytes (256 bits) na subida da aplicação.
    - Mitigação de **User Enumeration** e **Timing Attack** no Login: resposta única HTTP `401 Unauthorized` (`CredenciaisInvalidasExcecao`) e execução de `passwordEncoder.matches` contra um hash BCrypt fictício de custo 12 mesmo quando o e-mail não existe no banco.
    - Filtro `OncePerRequestFilter` (`FiltroAutenticacaoJwt`) validando o cabeçalho `Authorization: Bearer <token>`, revalidando no banco se o usuário continua `ativo` e injetando o `Usuario` no `SecurityContextHolder` com a autoridade `ROLE_<PAPEL>`.
    - Prevenção de **IDOR** na consulta de perfil (`/api/v1/identidade/usuario/meuPerfil`) obtendo o usuário exclusivamente via `@AuthenticationPrincipal Usuario`, sem receber IDs manipuláveis na URL.

### Fase 5 — Módulo `catalogo` (Obras, Gêneros Dinâmicos, Upload Seguro de Capa e RBAC)
16. **Sanitização Unicode de Slugs (`Normalizer.Form.NFKD`) e Prevenção de Pagination DoS:**
    - Uso de decomposição de compatibilidade `NFKD` para converter caracteres ordinais/especiais (como `'ª'` em `"2ª Temporada"` → `"2a-temporada"`) e remoção de diacríticos (`\p{M}`) gerando URLs amigáveis e seguras.
    - Limite global `spring.data.web.pageable.max-page-size=50` impedindo que requisições maliciosas (`?size=9999999`) esgotem a memória RAM do servidor.
17. **Modelagem de Gêneros Dinâmicos Curados (`Genero` & `obras_generos` — Flyway `V4`):**
    - Em vez de um `Enum` estático que exigiria recompilação e deploy para cada novo gênero de mangá/webtoon, modelamos `Genero` como entidade persistida (`generos`) com `nome` e `slug` únicos, associada a `Obra` via tabela de junção `obras_generos` com chave primária composta `(obra_id, genero_id)`.
    - **Segregação de Funções no Catálogo:** apenas `MODERADOR` e `ADMINISTRADOR` criam novos gêneros na taxonomia (`POST /api/v1/catalogo/obras/generos`) e editam metadados de obras existentes (`PUT /api/v1/catalogo/obras/{id}`), enquanto `UPLOADER` pode cadastrar obras novas, classificá-las com gêneros existentes (`PUT /{id}/generos`) e enviar a capa (`PATCH /{id}/capa`).
18. **Upload Seguro de Mídia por Inspeção de *Magic Bytes* (`ArmazenamentoCapaServico`):**
    - Desacoplamento entre JSON de metadados (`DadosCadastroObra` não aceita `urlCapa` arbitrária, prevenindo *Hotlinking* e *SSRF*) e upload binário (`MultipartFile`).
    - Validação da assinatura binária real (*Magic Numbers* nos primeiros 12 bytes do `InputStream`: PNG `89 50 4E 47`, JPEG `FF D8 FF`, WebP `RIFF...WEBP`), rejeitando scripts ou executáveis maliciosos renomeados para `.png`, e geração de chave com `UUID.randomUUID()` ignorando o `getOriginalFilename()` do cliente (*Path Traversal*).

### Fase 6 — Módulo `capitulo` (Em andamento: Domínio, Persistência e Serviço)
19. **Modelagem de Capítulos (`NUMERIC(6,2)`) e Páginas como Value Object (`@Embeddable`):**
    - Uso de `NUMERIC(6,2)` (`BigDecimal` no Java) para o número do capítulo, suportando capítulos inteiros (`1`) e fracionários (`10.5`) com precisão decimal exata.
    - Desacoplamento entre módulos mantendo apenas `UUID obraId` em `Capitulo` e consultando `obraServico.existeObraPorId(obraId)` no `CapituloServico`.
    - Uso de `@Embeddable PaginaCapitulo` e `@ElementCollection` com `@OrderBy("ordem ASC")` e chave primária composta `(capitulo_id, ordem)`.
20. **Resiliência de Armazenamento (*Multi-CDN & Failover*) e Upload de Páginas:**
    - Desacoplamento entre criação dos metadados do capítulo (`DadosCadastroCapitulo`: apenas `numero` e `titulo`) e upload dos arquivos das páginas (`List<MultipartFile>`), onde o backend numera a `ordem` (`1, 2, 3...`) e valida os *Magic Bytes* de cada página.
    - Armazenamento apenas do **caminho relativo** (`/capitulos/{capituloId}/pagina-{ordem}-{uuid}.{ext}`) no banco em vez de chumbar o domínio `https://...` do S3/CDN, permitindo *failover* imediato para outro servidor de imagens no frontend/gateway caso o servidor principal caia.

### Fase 7 — Módulo `leitura` (Histórico, Progresso *Upsert* e Prevenção de IDOR)
21. **Padrão *Upsert* por `(usuario_id, obra_id)` e Integridade Entre Módulos:**
    - Em vez de inserir um registro novo a cada virada de página, utilizamos `UNIQUE (usuario_id, obra_id)` na tabela `progresso_leitura` (`V6`), atualizando o marcador existente e ordenando o histórico por `atualizado_em DESC` (com índice composto `idx_progressos_usuarui_atualizado`).
    - Comunicação desacoplada com `CapituloServico.buscarPorId(capituloId)` para descobrir automaticamente o `obraId`, barrar páginas maiores que o total do capítulo (`422`) e marcar `concluido = true` ao atingir a última página.
    - Isolamento total entre leitores contra **IDOR** extraindo o `usuarioId` exclusivamente do `@AuthenticationPrincipal Usuario` autenticado via JWT.

### Fase 8 — Módulo `biblioteca` (Estante Pessoal e Favoritos)
22. **Modelagem Unificada de Estante (`StatusBiblioteca` + `favorito`):**
    - Em vez de tabelas separadas para "Favoritos" e "Listas de Status", unificamos na tabela `itens_biblioteca` (`V7`) com `UNIQUE (usuario_id, obra_id)`, permitindo que uma obra esteja simultaneamente em um estado de leitura (`LENDO`, `PLANEJO_LER`, `CONCLUIDO`, `PAUSADO`, `ABANDONADO`) e marcada ou não como favorita (`favorito = true/false`).
    - Uso de `204 No Content` (`ResponseEntity.noContent().build()`) para remoção semântica REST (`DELETE /api/v1/bibliotecas/obras/{obraId}`).

### Fase 9 — Módulo `comentarios` (Anti-XSS, Edição Parcial, Histórico de Edições e *Soft Delete*)
23. **Mitigação de *Stored XSS* e *Double-Edit Bypass* (`HistoricoEdicaoComentario` & `V8`):**
    - Sanitização de HTML no backend com `HtmlUtils.htmlEscape` neutralizando tags `<script>` em `&lt;script&gt;` enquanto preserva códigos de figurinhas (`:pochita-feliz:`).
    - Suporte a **Edição Parcial** (editar somente a nota, somente o texto, ou ambos) empilhando cada versão anterior na tabela filha `historico_edicoes_comentario` (`@ElementCollection` ordenada por `editadoEm ASC`), impedindo que um usuário apague rastros de ofensas editando o comentário múltiplas vezes.
24. ***Soft Delete* Forense e Visão Sensível ao Papel na Mesma Rota (`GET /obras/{obraId}`):**
    - Em vez de `DELETE` físico no banco que destruiria evidências para a moderação, `DELETE /api/v1/comentarios/{id}` aplica `deletado = true` (*Soft Delete*), permitido apenas ao próprio autor ou a `MODERADOR`/`ADMINISTRADOR`.
    - Na rota `GET /api/v1/comentarios/obras/{obraId}`, o backend inspeciona a autoridade do `@AuthenticationPrincipal Usuario`: para `LEITOR`/`UPLOADER` retorna apenas comentários ativos (`deletado = false`) sem histórico interno; para `MODERADOR`/`ADMINISTRADOR` retorna todos os comentários (incluindo `deletado = true`) e a linha do tempo completa do `historicoEdicoes`.

### Fase 10 — Módulo `notificacoes` e Onboarding Multi-Máquina
25. **Onboarding em Nova Máquina e Diagnóstico de *Port Shadowing* (Twelve-Factor App):**
    - Diagnóstico de precedência de variáveis de ambiente no Windows (`JAVA_HOME` de Usuário sobrepondo o de Máquina) e detecção de conflito silencioso de porta (*Port Shadowing*) onde serviços locais do PostgreSQL (`5432` e `5433`) interceptavam conexões antes do container Docker.
    - Comprovação prática do padrão **Twelve-Factor App**: alteração apenas no `.env` local (`POSTGRES_PORT=5434` e `JWT_SEGREDO`) sem modificar uma única linha de código versionado.
26. **Notificações em Lote, Enriquecimento sem *Data Staleness* (Zero N+1) e Anti-IDOR Discreto:**
    - Disparo automático em `CapituloServico.cadastrar` apenas para seguidores com status diferente de `ABANDONADO`, usando `stripTrailingZeros().toPlainString()` no `BigDecimal` para evitar zeros inúteis (`10.00`) e notação científica (`1E+1`).
    - Prevenção de *Data Staleness* e *N+1 Queries*: em vez de copiar `url_capa` na tabela `notificacoes` (que ficaria obsoleta se a capa mudasse), enriquecemos `DadosNotificacaoResposta` (`tituloObra`, `slugObra`, `urlCapa`) buscando as obras em uma única query `WHERE id IN (?)` via `ObraServico.buscarMapaPorIds`.
    - Blindagem **Anti-IDOR Discreta**: retornar `404 Not Found` (`RecursoNaoEncontradoExcecao`) em vez de `403 Forbidden` quando outro usuário tenta marcar uma notificação alheia como lida (`PATCH /{id}/lida`), evitando vazar que o `UUID` existe.

### Fase 11 — Módulo `administracao`, Governança e os 4 Modos da Plataforma
27. **Tabela Singleton (`CHECK (id = 1)`), Diferença entre `DEFAULT` e `INSERT` e Auditoria *Append-Only* (`V10`):**
    - Uso de `CONSTRAINT chk_configuracao_unica CHECK (id = 1)` no PostgreSQL garantindo fisicamente apenas 1 registro global de configuração da plataforma, compreendendo que `DEFAULT` no DDL apenas preenche futuros `INSERT`s e que uma tabela recém-criada exige um `INSERT` inicial para nascer populada.
    - Modelagem de Apoiador por tempo determinado (`apoiador_ate TIMESTAMPTZ`) desacoplado de `PapelUsuario`, expirando naturalmente via comparação `Instant.now()`.
    - Trilha forense imutável (`LogAuditoriaAdmin` com todas as colunas `updatable = false` e sem métodos mutadores).
28. **Validação Contextual, Anti-Lockout e Ordem Determinística de Filtros (`FiltroModoPlataforma`):**
    - Diferença entre validação sintática (`@NotBlank` no DTO) e validação contextual no serviço: `MODERADOR` é obrigado a justificar suspensões/reativações (`422`), enquanto `ADMINISTRADOR` possui soberania para suspender sem motivo (`@RequestBody(required = false)`).
    - Prevenção da armadilha do `@Component` em filtros Spring Boot: registro explícito de `new FiltroModoPlataforma(...)` via `.addFilterAfter(..., FiltroAutenticacaoJwt.class)` garantindo que o usuário já esteja autenticado no `SecurityContextHolder` antes de avaliar os 4 modos (`LIVRE`, `RESTRITO`, `SUPER_RESTRITO`, `HIPER_RESTRITO`) e mantendo `/login` e `/actuator/health` sempre abertos contra *Deadlock Operacional*, além de sempre usar `return;` após `filterChain.doFilter(...)`.

### Fase 11.5 — Auditoria Técnica Pré-Produção e Blindagem Forense (`V11`)
29. **Triagem Crítica de Auditoria, Imutabilidade no PostgreSQL (Triggers) e Consistência de Cache em Memória:**
    - Triagem técnica separando achados reais de falsos positivos (descartando recomendações fora de contexto como `FetchType.EAGER` em coleções JPA).
    - **Imutabilidade em Duas Camadas (`V11`):** Além do `updatable = false` no Hibernate, criação da trigger `trg_logs_auditoria_admin_imutavel` (`BEFORE UPDATE OR DELETE ON logs_auditoria_admin`) em PL/pgSQL garantindo que nem conexões diretas ao banco possam adulterar ou apagar a trilha forense administrativa, somada a índices de performance nas chaves estrangeiras `itens_biblioteca(obra_id)`, `progresso_leitura(obra_id)` e `comentarios(usuario_id)`.
    - **Cache `volatile` e Isolamento Transacional:** Cache em memória `private volatile ModoOperacaoPlataforma modoEmCache` no `AdministracaoServico` para eliminar queries repetitivas ao banco a cada requisição HTTP no `FiltroModoPlataforma`, aprendendo na prática como o rollback de testes `@Transactional` desfaz alterações no PostgreSQL mas não reverte variáveis em memória na JVM (*Dirty Cache*).
    - **Blindagem de Contratos REST, Anti-Scraping e Anti-Nuke:** Tratamento explícito RFC 9457 (`ProblemDetail`) para `DataIntegrityViolationException` (`409 Conflict`), payloads malformados (`400 Bad Request`) e uploads acima do limite (`413 Payload Too Large`); teto de paginação profunda (`page <= 20`) e busca mínima de 3 caracteres em `ObraServico.listar`; proteção contra rebaixamento entre Administradores, bloqueio de datas passadas em `apoiadorAte` e trava *Anti-Nuke* em `CapituloServico.enviarPaginas` impedindo sobrescrita de capítulos já publicados.

### Fase 11.6 — Object Storage (S3/MinIO), Performance (Virtual Threads + k6), Redis e Frontend BFF
30. **Object Storage Compatível com S3 (`AWS SDK v2` + `MinIO`) e Segregação Público vs. Privado:**
    - Separação física e de acesso entre mídias: bucket `yomira-capas` público apenas para leitura (`download`) servindo a vitrine, e bucket `yomira-capitulos` estritamente **`PRIVATE`**, onde o banco salva apenas o caminho relativo (`/capitulos/...`) e o backend assina URLs efêmeras (`S3Presigner`, expiração de `5 min`) sob demanda apenas para leitores autenticados.
    - Uso de `pathStyleAccessEnabled(true)` para compatibilidade local com MinIO (`cgr.dev/chainguard/minio:latest`) mantendo portabilidade imediata para Cloudflare R2 / AWS S3 via variáveis `.env`.
31. **Teste de Carga Real (`Grafana k6`), *Virtual Threads* (Java 21) e Proteção de Borda com Redis:**
    - Validação empírica de concorrência com rampa até **1.000 usuários virtuais simultâneos**, comprovando o impacto de `spring.threads.virtual.enabled=true` + dimensionamento do pool HikariCP (`maximum-pool-size=30`) na redução de latência sob I/O bloqueante.
    - Rate Limiting distribuído com Redis (`INCR` atômico + `EXPIRE` de janela fixa no `FiltroRatingLimiting`, registrado explicitamente antes do `FiltroAutenticacaoJwt` na `SecurityFilterChain`) barrando rajadas na borda (`429 Too Many Requests` em formato RFC 9457) antes de consumir CPU de BCrypt/JWT ou conexões do PostgreSQL.
32. **Arquitetura BFF (*Backend for Frontend*) no Next.js 16 e Segurança de Sessão sem `localStorage`:**
    - Isolamento da URL interna da API (`YOMIRA_API_URL` sem `NEXT_PUBLIC_`) com `import "server-only"`, validação anti-SSRF de caminhos relativos e armazenamento do JWT exclusivamente em cookie `HttpOnly` + `SameSite=Lax` (`sessao.ts`), eliminando exfiltração de token via XSS no navegador.
    - Uso de *Server Actions* (`useActionState`) para autenticação (`/entrar`) e upload multiparte de capas (`/uploader`) diretamente do servidor Next.js para o backend Spring Boot + MinIO.

---

## 🛠️ O que foi Implementado
- **Fase 0:** `.gitignore`, `README.md`, `AGENTS.md`, `SECURITY.md`, `docs/LEARNING_PROGRESS.md`.
- **Fase 1:**
  - `.env.example` (versionado) e `.env` (ignorado pelo Git).
  - `docker-compose.yml` com PostgreSQL 16 (`yomira-bancoDeDados-postgresql`) e Redis 7 (`yomira-redis`), volumes persistentes e healthchecks.
  - Projeto Maven `yomira-backend` com Spring Boot `4.1.3` e Java `21`.
  - Estrutura dos 9 pacotes do Monólito Modular dentro de `com.yomira` documentados com `package-info.java`.
  - `application.properties` configurado com DataSource parametrizado via `.env`, Flyway, Hibernate `validate` e Actuator seguro.
  - Primeira migração `V1__init_schemas.sql` habilitando `pgcrypto` e validando o pipeline do Flyway.
- **Fase 2 (Concluída — Módulo `compartilhado`):**
  - `EntidadeBase.java` com `UUID`, auditoria temporal (`Instant`) e lock otimista (`@Version`).
  - `ConfiguracaoAuditoriaJPA.java` habilitando auditoria do Spring Data JPA.
  - `RecursoNaoEncontradoExcecao.java`, `RegraDeNegocioExcecao.java`, `CredenciaisInvalidasExcecao.java` e `TratadorGlobalDeExcecoes.java` (RFC 9457 `ProblemDetail` cobrindo 400, 401, 404, 422 e 500).
  - `ConfiguracaoDeSeguranca.java` com `BCryptPasswordEncoder(12)`, `SecurityFilterChain` Stateless e integração do `FiltroAutenticacaoJwt`.
- **Fase 3 / Fase 4 (Concluída — Núcleo do Módulo `identidade`):**
  - `PapelUsuario.java` (`LEITOR`, `UPLOADER`, `MODERADOR`, `ADMINISTRADOR`).
  - `V2__criar_tabela_do_usuario.sql` (tabela `usuarios` com PK, `uk_usuarios_email` e `chk_usuarios_papel`).
  - `Usuario.java` herdando de `EntidadeBase` com métodos de comportamento de domínio.
  - `UsuarioRepositorio.java` (*package-private*) com buscas parametrizadas por e-mail (`IgnoreCase`).
  - `DadosCadastroUsuario.java`, `DadosLoginUsuario.java`, `DadosUsuarioResposta.java` e `DadosTokenResposta.java` (DTOs `record`).
  - `TokenJwtServico.java` e `FiltroAutenticacaoJwt.java` (Autenticação JWT Stateless).
  - `UsuarioServico.java` com cadastro (BCrypt custo 12) e autenticação segura (anti-timing attack).
  - `UsuarioController.java` (`POST /api/v1/identidade/usuario`, `POST /api/v1/identidade/usuario/login` e `GET /api/v1/identidade/usuario/meuPerfil`).
  - `UsuarioRepositorioTests.java`, `UsuarioServicoTests.java`, `TokenServicoTests.java` e `UsuarioControllerTests.java`.
- **Fase 5 (Concluída — Módulo `catalogo`):**
  - `TipoObra.java` (`MANGA`, `MANHWA`, `MANHUA`, `WEBTOON`) e `StatusObra.java` (`EM_LANCAMENTO`, `HIATO`, `FINALIZADA`, `CANCELADA`).
  - `V3__criar_tabela_de_obras.sql` e `V4__criar_tabelas_generos_e_obras_generos.sql` (tabelas `obras`, `generos` e `obras_generos`).
  - `Obra.java` e `Genero.java` herdando de `EntidadeBase`, com `definirGeneros(...)`, `atualizarMetadados(...)` e `atualizarCapa(...)`.
  - `ObraRepositorio.java` e `GeneroRepositorio.java` (*package-private*) com paginação (`Page<Obra>`, `Pageable`) e buscas por `slug`, `titulo` e `generos.slug`.
  - `DadosCadastroObra.java`, `DadoObraResposta.java`, `DadosCadastroGenero.java` e `DadosGeneroResposta.java`.
  - `ArmazenamentoCapaServico.java` (*package-private*) validando *Magic Bytes* binários (PNG, JPEG, WebP) e tamanho máximo de 5 MB.
  - `ObraServico.java` com geração/sanitização `NFKD` de `slug`, gestão de gêneros, upload de capa e `existeObraPorId(UUID)`.
  - `ObraController.java` (`POST`, `PUT /{id}`, `GET` com filtro de título/gênero, `GET /{slug}`, `POST /generos`, `GET /generos`, `PUT /{id}/generos` e `PATCH /{id}/capa`) + regras RBAC em `ConfiguracaoDeSeguranca.java`.
  - `ObraControllerTests.java` (7 testes de integração cobrindo RBAC, slugs `NFKD`, gêneros dinâmicos e inspeção de *Magic Bytes* contra arquivos maliciosos).
- **Fase 6 (Concluída — Módulo `capitulo`):**
  - `V5__criar_tabelas_capitulos_e_paginas.sql` (tabelas `capitulos` e `paginas_capitulo` com constraints e índice composto `idx_capitulos_obra_numero`).
  - `PaginaCapitulo.java` (`@Embeddable`) e `Capitulo.java` (`@Entity` com `@ElementCollection` e `@OrderBy("ordem ASC")`).
  - `CapituloRepositorio.java` (*package-private*).
  - `DadosCadastroCapitulo.java`, `DadosPaginaCapitulo.java` e `DadosCapituloResposta.java`.
  - `CapituloServico.java` (comunicação com `ObraServico.existeObraPorId`, upload ordenado de páginas com validação de *Magic Bytes* e caminho relativo `/capitulos/...`).
  - `CapituloController.java` + regras RBAC de `/api/v1/capitulos/**` em `ConfiguracaoDeSeguranca.java`.
  - `CapituloControllerTests.java` (4 testes de integração cobrindo bloqueio de visitante, RBAC de publicação, upload multiparte com *Magic Bytes* e ordenação decimal `1`, `1.5`, `2`).
- **Fase 7 (Concluída — Módulo `leitura`):**
  - `V6__criar_tabela_progresso_leitura.sql` (tabela `progresso_leitura` com `uk_progressos_usuario_obra` e índice `idx_progressos_usuarui_atualizado`).
  - `ProgressoLeitura.java` herdando de `EntidadeBase` com `atualizarProgresso(...)`.
  - `ProgressoLeituroRepositorio.java` com busca por `(usuarioId, obraId)` e histórico ordenado por `atualizadoEm DESC`.
  - `DadosRegistroProgresso.java` e `DadosProgressoResposta.java`.
  - `LeituraServico.java` (comunicação com `CapituloServico.buscarPorId`, validação de limite de páginas, *Upsert* por usuário+obra e marcação automática de `concluido`).
  - `LeituraController.java` (`PUT /api/v1/leitura/progresso`, `GET /historico` e `GET /obras/{obraId}` usando `@AuthenticationPrincipal Usuario` contra IDOR).
  - `LeituraControllerTests.java` (2 testes completos de fluxo validando *Upsert*, conclusão na última página, erro 422 para página inválida e isolamento anti-IDOR entre usuários).
- **Fase 8 (Concluída — Módulo `biblioteca`):**
  - `StatusBiblioteca.java` (`LENDO`, `PLANEJO_LER`, `CONCLUIDO`, `PAUSADO`, `ABANDONADO`).
  - `V7__criar_tabela_item_biblioteca.sql` (tabela `itens_biblioteca` com `uk_biblioteca_usuario_obra`, `chk_biblioteca_status` e índice `idx_biblioteca_usuarios_status`).
  - `ItemBiblioteca.java` herdando de `EntidadeBase` e `ItemBibliotecaRepositorio.java` (*package-private*).
  - `DadosAtualizacaoBiblioteca.java` e `DadosItemBibliotecaResposta.java`.
  - `BibliotecaServico.java` e `BibliotecaController.java` (`PUT /api/v1/bibliotecas/obras/{obraId}`, `GET /api/v1/bibliotecas` com filtros `status` e `apenasFavorito`, e `DELETE /api/v1/bibliotecas/obras/{obraId}`).
  - `BibliotecaControllerTests.java` (teste ponta a ponta validando adição, atualização, filtro de favoritos e remoção `204`).
- **Fase 9 (Concluída — Módulo `comentarios`):**
  - `V8__criar_tabrla_comentarios.sql` (tabelas `comentarios` e `historico_edicoes_comentario` com `chk_comentarios_nota` 1..5 e índices).
  - `HistoricoEdicaoComentario.java` (`@Embeddable`) e `Comentario.java` (`@Entity` com `editar(...)` empilhando histórico e `marcarComoDeletado()`).
  - `ComentarioRepositorio.java` (*package-private*).
  - `DadosCadastroComentario.java`, `DadosHistoricoResposta.java` e `DadosComentarioResposta.java` (`respostaPublica` vs `respostaAuditoriaModeracao`).
  - `ComentarioServico.java` (sanitização `HtmlUtils.htmlEscape`, edição parcial, anti-IDOR e *Soft Delete*).
  - `ComentarioController.java` e `ComentarioControllerTests.java` (`BUILD SUCCESS`).
- **Fase 10 (Concluída — Módulo `notificacoes`):**
  - `TipoNotificacao.java` (`NOVO_CAPITULO`, `MODERACAO`, `SISTEMA`).
  - `V9__criar_tabela_notificacoes.sql` (tabela `notificacoes` com `idx_notificacoes_usuario_lida_criado`).
  - `Notificacoes.java` (`@Entity`), `NotificacoesRepositorio.java` (*package-private*, com `countByUsuarioIdAndLidaFalse`) e `DadosNotificacaoResposta.java` (enriquecido com `tituloObra`, `slugObra` e `urlCapa`).
  - `ItemBibliotecaRepositorio.findByObraIdAndStatusNot`, `BibliotecaServico.listarUsuarioQueAcompanhaObra(UUID)` e contratos `ObraServico.buscarPorId` / `buscarMapaPorIds`.
  - `NotificacoesServico.java`, integração em `CapituloServico.cadastrar`, `NotificacoeController.java` e `NotificacoesControllerTests.java` (`BUILD SUCCESS` — 31/31 testes).
- **Fase 11 (Concluída — Módulo `administracao`):**
  - `V10__criar_estrutura_administrativa_e_modo_plataforma.sql` (`apoiador_ate` em `usuarios`, tabela singleton `configuracao_plataforma` e `logs_auditoria_admin`).
  - `DadosUsuarioAdminResposta.java` e contratos administrativos encapsulados em `UsuarioServico.java` + suporte `apoiadorAte` em `Usuario.java`.
  - `ModoOperacaoPlataforma.java` (`LIVRE`, `RESTRITO`, `SUPER_RESTRITO`, `HIPER_RESTRITO`), `TipoAcaoAuditoria.java`, `ConfiguracaPlataforma.java`, `LogAuditoriaAdmin.java` e repositórios *package-private*.
  - DTOs administrativos, `AdministracaoServico.java`, `FiltroModoPlataforma.java`, `AdministracaoController.java`, regras RBAC em `ConfiguracaoDeSeguranca.java` e `AdministracaoControllerTests.java` (`BUILD SUCCESS` — 33/33 testes).
- **Fase 11.5 (Concluída — Correções da Auditoria Pré-Scans):**
  - `V11__blindagem_auditoria_e_indices.sql` (trigger PL/pgSQL `trg_logs_auditoria_admin_imutavel` bloqueando `UPDATE`/`DELETE` em `logs_auditoria_admin` + índices `idx_biblioteca_obra_id`, `idx_progresso_obra_id` e `idx_comentarios_usuario_id`).
  - Encapsulamento *package-private* em `LogAuditoriaAdminRepositorio.java`, limpeza de injeção morta em `BibliotecaController.java`, correção de JSON RFC 9457 em `FiltroModoPlataforma.java`, cache `volatile` de modo com invalidação em rollback (`afterCompletion(STATUS_ROLLED_BACK)`) + proteções de hierarquia/data em `AdministracaoServico.java`.
  - `ConfigurcaoFiltrosIdentidade.java` desabilitando o auto-registro duplicado do `FiltroAutenticacaoJwt` no container Servlet (`FilterRegistrationBean.setEnabled(false)`).
  - Blindagem Anti-IDOR discreta (`404 Not Found`) em `ComentarioServico.editar` e `deletar`.
  - Novos `@ExceptionHandler` (`400`, `409` incluindo `ObjectOptimisticLockingFailureException`, `413`) com chave `"timestamp"` padronizada em `TratadorGlobalDeExcecoes.java`, blindagem anti-scraping (`page <= 20` e busca >= 3 chars) em `ObraServico.java`, trava *Anti-Nuke* de páginas e disparo de notificação somente após publicação das páginas em `CapituloServico.java`.
- **Fase 11.6 (Concluída — Aquecimento Pré-`V12`, Object Storage MinIO/S3, Redis e Frontend Inicial):**
  - **Aquecimento Pré-`V12` (`P0.1`):** `DadosCapituloResumoResposta.java` em `CapituloServico.listarPorObra` (ocultando capítulos vazios e eliminando N+1/vazamento de páginas na listagem), correção de filtros combinados em `ObraServico.listar` e `BibliotecaServico.listarMinhaBiblioteca`, bloqueio de progresso em capítulos vazios (`LeituraServico`), limites `multipart` (`5MB` / `250MB`) e migração de `ObraControllerTests` / `CapituloControllerTests` para tokens JWT reais (`33/33` testes verdes).
  - **Object Storage (`com.yomira.compartilhado.armazenamento`):** Container `yomira-minio` (`cgr.dev/chainguard/minio:latest`) no `docker-compose.yml`, AWS SDK v2 (`2.31.18`), `PropriedadesArmazenamento.java`, `ConfiguracaoArmazenamento.java`, `ArmazenamentoObjeto.java`, upload real de capas públicas (`yomira-capas`) e páginas privadas (`yomira-capitulos`) com URLs Pré-Assinadas de 5 min em `GET /api/v1/capitulos/{id}`.
  - **Performance, Carga e Redis:** `docs/load-test/stress-test.js` (k6), `spring.threads.virtual.enabled=true` + HikariCP `30`, `spring-boot-starter-data-redis` + `spring-boot-starter-cache`, `ConfiguracaoCache.java`, `@Cacheable`/`@CacheEvict` em `ObraServico` e `FiltroRatingLimiting.java` (*package-private*, encadeado na `SecurityFilterChain`).
  - **Frontend Editorial Cósmico (`yomira-frontend/`):** Sessão BFF em cookie `HttpOnly` (`sessao.ts`, `acoesAutenticacao.ts`), `BarraNavegacao.tsx`, `/entrar` (`FormularioEntrar.tsx`), Home conectada ao catálogo real (`page.tsx` + `catalogoApi.ts`), Área do Uploader com navegação lateral (`/uploader`, `/uploader/capas` com filtro por papel e `/uploader/capitulos` com upload múltiplo ordenado), Página de Detalhes da Obra (`/obras/[id]`) e **Leitor em `<canvas>` (`/ler/[capituloId]`)** composto por `leituraApi.ts`, `acoesLeitura.ts` (*Server Action*), Route Handler Proxy BFF (`/api/leitura/capitulos/[capituloId]/paginas/[ordem]/route.ts`), `PaginaCanvas.tsx` (`IntersectionObserver` + `createImageBitmap`) e `LeitorCapitulo.tsx` (barra pegajosa, seletor de capítulos, retomada de página e sincronização com *debounce* de `800ms`).

---

## ⚖️ Decisões Técnicas Importantes
- **Java 21 LTS** (com *Virtual Threads* ativas) e **Spring Boot 4.1.3** definidos como base do backend.
- **Sem Lombok:** Uso de recursos nativos do Java 21 (`record`) e getters explícitos nas entidades JPA para evitar armadilhas de `equals/hashCode` e `LazyInitializationException`.
- **Monólito Modular** com nomes de pacotes de domínio em **português** (Linguagem Ubíqua) e pacote plano por módulo para aproveitar visibilidade *package-private* nos repositórios e filtros de segurança.
- **Subprojetos `yomira-backend/` e `yomira-frontend/`** na raiz: Next.js 16 (App Router) operando como **BFF** para guardar o JWT em cookie `HttpOnly` (jamais em `localStorage`).
- **Flyway + `ddl-auto=validate`** como única forma de criação e alteração de tabelas no PostgreSQL (sempre criar a migração SQL `V1`..`V11` antes da `@Entity` Java).
- **BCrypt com Fator de Custo 12** via interface `PasswordEncoder` do Spring Security para hashing de senhas.
- **Object Storage S3-Compatible (MinIO local → Cloudflare R2 em nuvem):** Capas em bucket público de leitura (`yomira-capas`) e páginas de capítulos em bucket `PRIVATE` (`yomira-capitulos`) com caminhos relativos no banco e entrega via URLs Pré-Assinadas de 5 minutos.
- **Redis (`yomira-redis`) como camada auxiliar:** Rate Limiting na borda (`FiltroRatingLimiting`) e cache de leituras de catálogo, nunca como fonte primária de verdade.

---

## 🧪 Testes e Validações Realizadas
- Validação de sintaxe e injeção de variáveis com `docker compose config` e `docker compose up -d` (`yomira-bancoDeDados-postgresql`, `yomira-redis` e `yomira-minio`).
- Inspeção direta no PostgreSQL confirmando todas as migrações `V1` a `V11` (incluindo trigger forense `trg_logs_auditoria_admin_imutavel`).
- Execução completa da suíte automatizada (`.\mvnw.cmd test`) com **`33/33` testes verdes (`BUILD SUCCESS`)**, cobrindo todos os 9 módulos com autenticação JWT real, RBAC, anti-IDOR, *Magic Bytes*, *Soft Delete* forense e os 4 Modos de Operação da Plataforma.
- **Teste de Estresse com Grafana k6 (`docs/load-test/stress-test.js`):**
  - Rampa até **1.000 VUs simultâneos** sustentada com **`0,00%` de erro** (`18.515` requisições, `~296 req/s`, latência mínima reduzida de `17.17 ms` para `5.20 ms` após Virtual Threads + HikariCP `30`).
  - Validação do `FiltroRatingLimiting` no Redis barrando **`33.968` requisições abusivas (`99,29%`)** com `429 Too Many Requests` antes de atingir o PostgreSQL (`517 req/s`).
- Validação ponta a ponta do `yomira-frontend/` (`pnpm lint` limpo, `http://localhost:3000` respondendo `200`, login/cadastro via cookie `HttpOnly` e cadastro de obra com upload real de capa no MinIO).

---

## 💬 Discussão e Planejamento Salvo — Módulos `identidade`, `catalogo` e Próximo Passo (`capitulo`)

### 1. Modelagem de Papéis, Scans e Segurança (Decisões Fechadas)
- **Visitante (não autenticado):**
  - Pode visualizar apenas o catálogo das obras registradas (`catalogo`).
  - **NUNCA** acessa capítulos nem páginas (`capitulo`). *(Consequência arquitetural: capas públicas via CDN; páginas em Object Storage privado servidas apenas via URLs pré-assinadas de curta duração para usuários autenticados e ativos).*
- **Papéis Globais (`PapelUsuario` — escopo da plataforma):**
  - `LEITOR` *(padrão de todo novo cadastro)*: lê capítulos e páginas, gerencia próprio perfil, histórico/progresso (`leitura`), biblioteca/favoritos (`biblioteca`), comentários/avaliações próprios (`comentarios`) e notificações (`notificacoes`). Pode criar e participar de **Scans**.
  - `UPLOADER` *(oficial da plataforma)*: tudo do `LEITOR` + cadastra novas obras oficiais e envia capítulos/páginas **exclusivamente em obras pertencentes à plataforma Yomira** (obras em posse de Scans só aceitam capítulos/páginas dos membros da Scan `TITULAR` ou `PARCEIRA`). **Segregação de Funções:** não pode alterar metadados de obras já existentes (solicita edição ao `MODERADOR` da plataforma).
  - `MODERADOR` *(global)*: modera comentários/denúncias, edita metadados mediante revisão, remove conteúdo infrator e suspende contas/Scans que violem regras (não gerencia outros `MODERADOR`es/`ADMINISTRADOR`es nem configurações críticas).
  - `ADMINISTRADOR` *(global)*: papel de maior autoridade da plataforma *(detalhamento dos poderes e de uma possível trilha de auditoria exclusiva para o `ADMINISTRADOR` será feito em momento oportuno, ao aprofundar o módulo `administracao`)*.
- **Conceitos Desacoplados de `PapelUsuario` (Decisões Arquiteturais):**
  - **Apoiador / Assinante (*Entitlement*):** não é um `PapelUsuario`, pois tem ciclo de vida temporal (expiração/renovação) e pode coexistir com qualquer papel. Os privilégios do apoiador serão discutidos em momento oportuno.
  - **Scans (Escopo Local):** um `LEITOR` pode criar uma Scan (continuando `LEITOR` globalmente) e torna-se `LIDER` dela, podendo convidar membros (participação por convite) e transferir a liderança para outro membro. Papéis internos da Scan (`PapelNaScan` — futuro): `UPLOADER` (cadastra/sobe capítulos pela Scan; solicita edição de metadados ao `MODERADOR` da Scan), `MODERADOR` (da Scan) e `LIDER`.

### 2. Ponto de Retomada Backend — Aquecimento Pré-V12 Concluído & Próxima Fase (`Fase 12: Scans`)
- **Passo 0 — Garantir Ambiente Ativo:**
  - Subir containers Docker (`docker compose up -d` para `yomira-bancoDeDados-postgresql`, `yomira-redis` e `yomira-minio`).
- **Passo 1 — Micro-Etapa de Aquecimento Pré-`V12` (`P0.1` — 100% Concluída):**
  - ✅ `MÉDIO-03` e `MÉDIO-09 parcial`: `HandlerMethodValidationException` adicionado ao handler `400 Bad Request` em `TratadorGlobalDeExcecoes.java`, e limites `spring.servlet.multipart.max-file-size=5MB` / `max-request-size=250MB` em `application.properties`.
  - ✅ `MÉDIO-05`: Bloqueio de progresso em capítulos vazios (`totalPaginas == 0` → `422 RegraDeNegocioExcecao`) em `LeituraServico.registrarProgresso`.
  - ✅ `MÉDIO-04`: Filtros combinados corrigidos em `ObraServico.listar` (`titulo` + `genero` + trava `page <= 20`) e `BibliotecaServico.listarMinhaBiblioteca` (`status` + `apenasFavorito`).
  - ✅ `ALTO-03`: Criado `DadosCapituloResumoResposta` em `CapituloServico.listarPorObra`, ocultando capítulos vazios para leitores comuns e eliminando *N+1 queries* e vazamento de páginas na listagem da obra.
  - ✅ `Seção E.3`: Migrados `ObraControllerTests` e `CapituloControllerTests` de `@WithMockUser` para autenticação real com Token JWT (`33/33` testes verdes).
- **Passo 2 — Fase 12: Migração `V12__criar_sistema_scans_e_vinculos.sql` e Módulo `com.yomira.scan` (Pendente):**
  - Modelar tabelas `scans`, `membros_scans` (`UNIQUE (usuario_id) WHERE papel = 'LIDER'`), `convites_scans`, `obras_scans` (`TITULAR` + `PARCEIRA`), `aprovacoes_scan` e votos (quórum `2/3`: `(totalLideresAtivos * 2 + 2) / 3` com `PESSIMISTIC_WRITE`).
  - Adicionar colunas forenses e de governança em `obras` (`ativa`, `disponivel_adocao`, `criado_por_usuario_id`) e `capitulos` (`scan_id`, `enviado_por_usuario_id`), além de evoluir `chk_notificacoes_tipo` e `chk_auditoria_acao` e implementar exclusão definitiva restrita à Moderação Global.
  - **Teste de Fronteira Obrigatório (`UPLOADER` Global vs. Custódia de Scan):** Validar em 3 atos que um `UPLOADER` global recebe `403` ao tentar publicar em obra de Scan, recebe o convite da Scan (`CONVITE_SCAN` no sininho) mantendo `403` enquanto `PENDENTE`, e só consegue publicar (`201`) após aceitar o convite.
- **Descartados / Adiados Conscientemente da Auditoria:**
  - *Descartados por conflito arquitetural/UX:* `afterCommit` puro em `modoEmCache` (quebra testes `@Transactional`; mantido `afterCompletion(STATUS_ROLLED_BACK)`), `ON DELETE` em `logs_auditoria_admin` (viola trigger imutável `V11` e trilha forense; LGPD usará anonimização em `usuarios`) e ocultar erro de e-mail duplicado no cadastro sem SMTP.
  - *Adiados para `P1`/`P2`:* Histórico Desduplicado de Capítulos Lidos & Visão Administrativa (*Padrão Netflix VHS* — `historico_capitulos_lidos` com `UNIQUE (usuario_id, capitulo_id)`), evolução do Rate Limiting para dupla janela (*burst* + horária + *Velocity Check* por `usuarioId`), `AuthenticationEntryPoint` (`401` vs `403`), paginação das listagens pessoais, validação de dimensões contra *Image Bombs*, perfis `dev`/`prod` e CORS.

---

## ⚠️ Problemas, Pontos de Atenção na Revisão e Pendências
- **✅ Pontos Técnicos de Cache, Rate Limit e `.env.example` Resolvidos e Validados (`33/33` testes verdes):**
  1. Adicionado `@EnableCaching` em `ConfiguracaoCache.java` + `@CacheEvict(value = "generos", allEntries = true)` em `ObraServico.cadastrarGenero`.
  2. Corrigido `request.getRequestURI()`, separador `"yomira:ratelimit:"`, `UTF-8` e resiliência *Fail-Open* (`try/catch DataAccessException`) em `FiltroRatingLimiting.java`.
  3. Corrigidos `STORAGE_ENDPOINT=http://localhost:9000` (HTTP local sem TLS) e `MINIO_CONSOLE_PORT=9001` no `.env` e `.env.example`.
- **Em andamento / Próximo Grande Marco Backend — Fase 12: Módulo `com.yomira.scan`:**
  - **Regras de Domínio Fechadas:**
    1. **Co-liderança permitida na mesma Scan + Quórum de `2/3`:** Uma Scan pode ter **2 ou mais `LIDER`es** simultâneos (invariante: nunca pode cair para 0 líderes ativos com lock pessimista `PESSIMISTIC_WRITE`, e um co-líder não expulsa outro co-líder unilateralmente). Operações vitais (transferência de obra e encerramento da Scan) exigem anuência de **`2/3` dos líderes ativos** (`(totalLideresAtivos * 2 + 2) / 3`).
    2. **Limite de 1 Liderança por Usuário:** Cada usuário só pode ser `LIDER` de **1 Scan** por vez (`UNIQUE (usuario_id) WHERE papel = 'LIDER'`), mas pode participar livremente como `MODERADOR` ou `UPLOADER` convidado em outras Scans.
    3. **Titularidade (`TITULAR` + `PARCEIRA`), Isolamento de Publicação e Transferência com Aceite:** Na tabela `obras_scans`, cada obra de Scan tem no máximo **1 Scan `TITULAR`** (`UNIQUE (obra_id) WHERE tipo_vinculo = 'TITULAR'`) e 0..N Scans `PARCEIRA`s (*Joints*). Enquanto uma obra estiver em posse de uma Scan, **somente membros autorizados da Scan `TITULAR` ou `PARCEIRA`** podem publicar capítulos/páginas nela (o `UPLOADER` global da plataforma só publica em obras pertencentes à plataforma Yomira). A transferência de titularidade exige anuência de `2/3` dos líderes da Scan origem + **aceite** da liderança da Scan destino.
    4. **Proteção Anti-Sabotagem (*Anti-Nuke*) e Tag de Obra Desativada:** Somente a Moderação Global (`MODERADOR`/`ADMINISTRADOR` da plataforma) pode remover definitivamente obras ou capítulos. A liderança/moderação da Scan pode apenas **desativar** a obra (`ativa = false`), ocultando-a do público comum mas mantendo-a visível para a Moderação Global com `tagStatus = "OBRA_DESATIVADA"` para alerta no Frontend.
- *(Futuro)* Refresh Token rotativo no Redis, URLs pré-assinadas vinculadas ao IP + Cloudflare R2 em produção.

---

## 🎨 Ponto de Retomada — Frontend Web (`yomira-frontend/`)
- **Decisões Arquiteturais e Visuais Fechadas:**
  - **Stack:** Next.js `16.4.6` (App Router) + React `19.3.0` + TypeScript estrito + Tailwind CSS `4.3.3` + `pnpm 12.25.1` em `yomira-frontend/` (servidor Next.js completo atuando como **BFF**, mantendo o JWT em cookie `HttpOnly` e fora de `localStorage`).
  - **Identidade Visual:** **Editorial Cósmico** (tema escuro `#0b0d12` / superfícies grafite `#121620`, `#191e2a` / marca violeta `#8b6cff` / acento ciano `#4fd1c5` / fontes `Manrope` para UI e `Fraunces` para títulos editoriais).
  - **Fluxos Mapeados:** Home (pública e autenticada), Detalhes da obra, Leitor (desktop/mobile com preparo para `<canvas>`), Biblioteca, Histórico de leitura, Área de Publicação (`UPLOADER`), Centro de Moderação (`MODERADOR`) e Administração (`ADMINISTRADOR`).
- **Etapa 1 & Etapa 2 Parcial — Fundação, Autenticação BFF, Home e Cadastro de Obra (Concluídas e Validadas):**
  - `yomira-frontend/` criado com `pnpm 12.25.1` (Node `v24.18.0`), `.gitignore` ajustado (`!.env.example`) e `.env.local` com `YOMIRA_API_URL=http://localhost:8080` (sem prefixo `NEXT_PUBLIC_`).
  - `src/app/globals.css` com `@theme inline` do Tailwind v4, `src/app/layout.tsx` com `Manrope` + `Fraunces` e `BarraNavegacao.tsx` sensível à sessão.
  - `src/infraestrutura/api/problemDetail.ts` e `clienteServidor.ts` (`import "server-only"`, anti-SSRF, parser RFC 9457).
  - `src/infraestrutura/autenticacao/sessao.ts` e `acoesAutenticacao.ts` + tela `/entrar` (`FormularioEntrar.tsx` com Login e Cadastro via cookie `HttpOnly`).
  - Home Editorial Cósmico (`src/app/page.tsx` + `catalogoApi.ts`) consumindo obras e gêneros reais do backend, com suporte a imagens do MinIO local em `next.config.ts`.
  - Área do Uploader (`/uploader` com `FormularioCadastroObra.tsx`, preview ao vivo e `acoesUploader.ts` cadastrando obra + capa real no MinIO) e **Publicação de Capítulos (`/uploader/capitulos` com `FormularioPublicarCapitulo.tsx`**, ordenação numérica natural de arquivos, reordenação visual `↑`/`↓` e envio multiparte para o bucket privado `yomira-capitulos`).
- **Próximas Etapas do Frontend:**
  1. **Página de Detalhes da Obra (`/obras/[slug]`) e Catálogo Filtrável (`/obras`):** Ficha editorial da obra, gêneros, listagem resumida de capítulos (`DadosCapituloResumoResposta`) e integração com Biblioteca/Comentários.
  2. **Leitor de Capítulos em `<canvas>` (`/ler/[capituloId]`):** Renderização das URLs Pré-Assinadas de 5 min sem expor `<img src>` estático no DOM e marcação de progresso de leitura.


---

### 📅 Registro da Sessão 2026-12-01 — MinIO/S3, Stress Test (1.000 VUs), Redis e Frontend Editorial Cósmico
- **✅ Micro-Etapa de Aquecimento Pré-`V12` (`P0.1`) Concluída (33/33 testes verdes):**
  - Filtros combinados corrigidos em `ObraServico.listar` (`titulo` + `genero` + trava `page <= 20`) e `BibliotecaServico.listarMinhaBiblioteca` (`status` + `apenasFavorito`).
  - Criado `DadosCapituloResumoResposta` em `CapituloServico.listarPorObra`, eliminando *N+1 queries* e vazamento de páginas na listagem da obra.
  - Migrados `CapituloControllerTests` e `ObraControllerTests` de `@WithMockUser` para autenticação real com Token JWT (`Authorization: Bearer ...`).
- **✅ Object Storage Real com MinIO / AWS SDK v2 (`com.yomira.compartilhado.armazenamento`):**
  - Container `yomira-minio` ativo (`9000` API S3 / `9001` Console) com política pública (`download`) no bucket `yomira-capas` e bucket `yomira-capitulos` mantido `PRIVATE`.
  - Criados `PropriedadesArmazenamento`, `ConfiguracaoArmazenamento` (`S3Client` + `S3Presigner` com `pathStyleAccessEnabled(true)`) e `ArmazenamentoObjeto`.
  - Integrado upload real de capas em `ArmazenamentoCapaServico` e de páginas em `CapituloServico` (mantendo apenas caminhos relativos no PostgreSQL e entregando **URLs Pré-Assinadas de 5 min** em `GET /api/v1/capitulos/{id}`).
- **✅ Stress Test com Grafana k6 (`docs/load-test/stress-test.js`) + Tuning Java 21:**
  - Teste de rampa até **1.000 VUs simultâneos** sustentado com **`0,00%` de erro** (`18.515` requisições, `~296 req/s`).
  - Ativados `spring.threads.virtual.enabled=true` (Virtual Threads Java 21) e `spring.datasource.hikari.maximum-pool-size=30` (`min` caiu de `17.17 ms` para `5.20 ms`).
- **✅ Integração com Redis (`yomira-redis`):**
  - Dependências `spring-boot-starter-data-redis` e `spring-boot-starter-cache`, `ConfiguracaoCache` (`@EnableCaching`), `Serializable` em `DadoObraResposta`/`DadosGeneroResposta` e `@Cacheable`/`@CacheEvict` em `ObraServico`.
  - Criado `FiltroRatingLimiting` encadeado antes do `FiltroAutenticacaoJwt` na `SecurityFilterChain` (sem `@Component` solto), validado no k6 barrando **33.968 requisições abusivas** (`99,29%`) com **`429 Too Many Requests`** antes de tocar no PostgreSQL (`517 req/s`, `p(95)=1.74s`).
- **✅ Frontend Web (`yomira-frontend/` — Next.js 16 + React 19 + Tailwind CSS 4 · Editorial Cósmico):**
  - Sessão BFF 100% segura via cookie `HttpOnly` (`src/infraestrutura/autenticacao/sessao.ts` e `acoesAutenticacao.ts`, zero `localStorage`).
  - Implementados `BarraNavegacao.tsx`, tela `/entrar` (Login + Cadastro com `useActionState`), Home Editorial Cósmico (`src/app/page.tsx` + `catalogoApi.ts`) conectada ao catálogo real e Área do Uploader (`/uploader` com `FormularioCadastroObra.tsx`, preview ao vivo, botão clicável de capa via `useRef` e upload real para o MinIO via `acoesUploader.ts`).
- **🔜 Ponto de Retomada na Próxima Sessão:**
  1. Construir a **Página de Detalhes da Obra (`/obras/[slug]`)** (exibindo ficha completa e lista de capítulos publicados) e o **Leitor de Capítulos em `<canvas>` (`/ler/[capituloId]`)** consumindo as URLs Pré-Assinadas do MinIO.

### 📅 Registro da Sessão 2026-12-02 — Refinamento Redis/Cache, Bucket Policy S3, Leitor `<canvas>` e Substituição Moderada de Páginas (`V12`)
- **✅ Revisão e Blindagem de Cache, Rate Limit e `.env.example` (`33/33` testes verdes):**
  - Ativado `@EnableCaching` em `ConfiguracaoCache.java` + invalidação `@CacheEvict(value = "generos", allEntries = true)` em `ObraServico.cadastrarGenero`.
  - Ajustados `request.getRequestURI()`, namespace `"yomira:ratelimit:"`, codificação `UTF-8` e *Fail-Open* (`DataAccessException`) em `FiltroRatingLimiting.java`.
  - Corrigidos `STORAGE_ENDPOINT=http://localhost:9000` e `MINIO_CONSOLE_PORT=9001` no `.env.example`.
- **✅ Política Pública Automática de Leitura (`s3:GetObject`) + Segregação de Permissão de Capas (`7/7` testes de Catálogo verdes):**
  - `ArmazenamentoObjeto.java` aplica automaticamente `PutBucketPolicy` de privilégio mínimo (`s3:GetObject` apenas em `yomira-capas/*`, mantendo `yomira-capitulos` `PRIVATE`).
  - Segregação REST Anti-Sabotagem em `ObraController` / `ObraServico` / `ConfiguracaoDeSeguranca`: `PATCH /{id}/capa` (`UPLOADER+`) aceita apenas obras ainda sem capa (`422` se já tiver), enquanto `PUT /{id}/capa` (`MODERADOR` e `ADMINISTRADOR` apenas, `403` para `UPLOADER`) substitui capas existentes.
- **✅ Layout Compartilhado do Uploader, Detalhes da Obra por `UUID` (`/obras/[id]`) e Leitor Anti-Scraping em `<canvas>` (`/ler/[capituloId]`):**
  - Criados `src/app/uploader/layout.tsx` + `MenuLateralUploader.tsx` (DRY), `src/app/uploader/capitulos/` e `src/app/uploader/capas/`.
  - Criada rota `GET /api/v1/catalogo/obras/id/{id}` + `src/app/obras/[id]/page.tsx` usando `UUID` imutável na URL contra enumeração por dicionário.
  - Implementado o Leitor de Capítulos em `<canvas>` (`src/app/ler/[capituloId]/page.tsx`, `LeitorCapitulo.tsx`, `PaginaCanvas.tsx`), Route Handler Proxy BFF (`/api/leitura/capitulos/[capituloId]/paginas/[ordem]/route.ts`) sem vazar URLs assinadas do MinIO no HTML e sincronização automática de progresso (`leituraApi.ts` / `acoesLeitura.ts`).
- **✅ Correção Moderada de Páginas Defeituosas (`V12__adicionar_auditoria_substituicao.sql` — Commit `536c03f`):**
  - Adicionado `SUBSTITUICAO_PAGINAS_CAPITULO` em `TipoAcaoAuditoria` e na `CHECK constraint` `chk_auditoria_acao` (`V12` — *nota: a migração de Scans passará a ser `V13+`*).
  - Implementados `PATCH /api/v1/capitulos/{capituloId}/paginas/{ordem}` (substituição individual) e `PUT /api/v1/capitulos/{capituloId}/paginas/moderacao` (substituição integral do lote), restritos a `MODERADOR` (motivo obrigatório) e `ADMINISTRADOR`, com remoção do objeto antigo no MinIO (`removerPaginaCapitulo`) e registro forense em `AdministracaoServico.registrarAuditoriaConteudoModerado` + cobertura em `CapituloControllerTests`.
  - Preparadas as Server Actions de moderação em `acoesUploader.ts` (`acaoListarCapitulosModeracao`, `acaoCarregarOrdensCapituloModeracao`, `acaoSubstituirPaginaIndividualModeracao`, `acaoSubstituirLotePaginasModeracao`), link condicional `/uploader/paginas` em `MenuLateralUploader.tsx` e **Tela de Leitura de Inspeção e Substituição da Moderação (`src/app/uploader/paginas/page.tsx` + `PainelRevisao.tsx`)** com bloqueio estrito de papel (`MODERADOR`/`ADMINISTRADOR`), modos de leitura vertical e grade via Proxy BFF, cache-busting instantâneo (`?v=...`) e motivo contextual obrigatório para `MODERADOR` (`tsc --noEmit` e `pnpm lint` 100% limpos).
