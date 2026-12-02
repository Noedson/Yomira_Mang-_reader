# Registro de Progresso e Aprendizado — Yomira

---

## 📌 Status Atual do Projeto
- **Fase Atual:** Fase 11 Concluída — **Todos os 9 Módulos Base do Monólito Modular (`compartilhado`, `identidade`, `catalogo`, `capitulo`, `leitura`, `biblioteca`, `comentarios`, `notificacoes` e `administracao`) 100% implementados e testados!**
- **Última Tarefa Concluída:** **Passos 1 e 2 do Object Storage S3/MinIO concluídos** — container `yomira-minio` (`cgr.dev/chainguard/minio:latest`, devido à restrição de pull anônimo da MinIO em 2026) configurado e validado no `docker-compose.yml`, variáveis `STORAGE_*` documentadas no `.env.example`, dependência `software.amazon.awssdk:s3` (`2.31.18`) adicionada ao `pom.xml` e propriedades `yomira.armazenamento.*` mapeadas no `application.properties`. *(Antes disso: Etapa 1 do Frontend `yomira-frontend/` concluída e validada.)*
- **Próxima Tarefa:** **Passo 3 do Object Storage S3/MinIO** (criar `com.yomira.compartilhado.armazenamento` com `ConfiguracaoArmazenamentoS3` e `ArmazenamentoObjetoServico`, integrar em `ArmazenamentoCapaServico` e rodar `.\mvnw.cmd test`) → em seguida, **Etapa 2 do Frontend — Catálogo Público** (seguindo os mockups em `docs/design-referenceseditorial-cosmico/`).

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

---

## ⚖️ Decisões Técnicas Importantes
- **Java 21 LTS** e **Spring Boot 4.1.3** definidos como base do backend.
- **Sem Lombok:** Uso de recursos nativos do Java 21 (`record`) e getters explícitos nas entidades JPA para evitar armadilhas de `equals/hashCode` e `LazyInitializationException`.
- **Monólito Modular** com nomes de pacotes de domínio em **português** (Linguagem Ubíqua) e pacote plano por módulo para aproveitar visibilidade *package-private* nos repositórios.
- **Subprojeto `yomira-backend/`** mantido em diretório próprio na raiz para permitir futura separação limpa com o frontend.
- **Flyway + `ddl-auto=validate`** como única forma de criação e alteração de tabelas no PostgreSQL (sempre criar a migração SQL `V2`, `V3`... antes da `@Entity` Java).
- **BCrypt com Fator de Custo 12** via interface `PasswordEncoder` do Spring Security para hashing de senhas.

---

## 🧪 Testes e Validações Realizadas
- Validação de sintaxe e injeção de variáveis com `docker compose config` e `docker compose up -d`.
- Inspeção direta no container PostgreSQL confirmando as migrações `V1__init_schemas.sql`, `V2__criar_tabela_do_usuario.sql`, `V3__criar_tabela_de_obras.sql` e `V4__criar_tabelas_generos_e_obras_generos.sql`.
- Execução da suíte de testes (`.\mvnw.cmd test`) passando com sucesso (`YomiraBackendApplicationTests`, `UsuarioRepositorioTests`, `UsuarioServicoTests`, `TokenServicoTests`, `UsuarioControllerTests` e `ObraControllerTests` — validando cadastro, login JWT, RBAC de catálogo, slugs `NFKD`, gêneros dinâmicos e inspeção de *Magic Bytes* de PNG contra upload malicioso).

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

### 2. Ponto de Retomada para a Próxima Sessão (Aquecimento Pré-V12 + Fase 12: Scans)
- **Passo 0 — Garantir Ambiente Ativo:**
  - Subir containers Docker (`docker compose up -d` para `yomira-bancoDeDados-postgresql` e `yomira-redis`).
- **Passo 1 — Micro-Etapa de Aquecimento Pré-`V12` (Achados Validados de `docs/AUDITORIA_TECNICA_COMPLETA_2026-11-28.md`):**
  - ✅ **Concluídos:**
    - `MÉDIO-03` e `MÉDIO-09 parcial`: `HandlerMethodValidationException` adicionado ao handler `400 Bad Request` em `TratadorGlobalDeExcecoes.java`, e limites `spring.servlet.multipart.max-file-size=5MB` / `max-request-size=250MB` em `application.properties`.
    - `MÉDIO-05`: Bloqueio de progresso em capítulos vazios (`totalPaginas == 0` → `422 RegraDeNegocioExcecao`) em `LeituraServico.registrarProgresso`.
  - 🔄 **Em andamento (Retomar na próxima máquina no Passo 3):**
    - **Corrigir 3 detalhes de compilação/lógica antes de avançar no Passo 3 (`MÉDIO-04`):**
      1. Em `ObraServico.listar`: restaurar `if (paginacao.getPageNumber() > 20)` no início do método e colocar a palavra **`return`** na linha 96 (`return obraRepositorio.findByTituloContainingIgnoreCaseAndGenerosSlugIgnoreCase(...)`).
      2. Em `ItemBibliotecaRepositorio`: corrigir o nome do método para `findByUsuarioIdAndStatusAndFavoritoTrueOrderByAtualizadoEmDesc` (faltaram o `Id` em `UsuarioId` e o `And` antes de `FavoritoTrue`).
      3. Em `BibliotecaServico.listarMinhaBiblioteca`: atribuir `itens = ...;` na linha 52, chamar `findByUsuarioIdAndFavoritoTrueOrderByAtualizadoEmDesc` no `else if (Boolean.TRUE.equals(apenasFavorito))` e manter o `else if (status != null)` para `findByUsuarioIdAndStatusOrderByAtualizadoEmDesc`.
  - ⏳ **Pendentes do Aquecimento Pré-`V12`:**
    1. **Eliminar N+1 e Vazamento de Páginas em `CapituloServico.listarPorObra` (`ALTO-03`):** Criar `DadosCapituloResumoResposta` (sem a lista `paginas`, expondo apenas metadados/`quantidadePaginas`) para `GET /api/v1/capitulos/obras/{obraId}`, mantendo as páginas apenas em `GET /api/v1/capitulos/{capituloId}` e ocultando capítulos vazios (`0` páginas) para leitores comuns.
    2. **Migrar `@WithMockUser` para Token JWT Real nos Testes (`Seção E.3`):** Atualizar `ObraControllerTests` e `CapituloControllerTests` para usar autenticação real de `Usuario` antes de introduzirmos `@AuthenticationPrincipal Usuario` nos controllers de catálogo e capítulo na `V12`.
- **Passo 2 — Fase 12: Migração `V12__criar_sistema_scans_e_vinculos.sql` e Módulo `com.yomira.scan`:**
  - Modelar tabelas `scans`, `membros_scans` (`UNIQUE (usuario_id) WHERE papel = 'LIDER'`), `convites_scans`, `obras_scans` (`TITULAR` + `PARCEIRA`), `aprovacoes_scan` e votos (quórum `2/3`: `(totalLideresAtivos * 2 + 2) / 3` com `PESSIMISTIC_WRITE`).
  - Adicionar colunas forenses e de governança em `obras` (`ativa`, `disponivel_adocao`, `criado_por_usuario_id`) e `capitulos` (`scan_id`, `enviado_por_usuario_id`), além de evoluir `chk_notificacoes_tipo` e `chk_auditoria_acao` e implementar exclusão definitiva restrita à Moderação Global.
  - **Teste de Fronteira Obrigatório (`UPLOADER` Global vs. Custódia de Scan):** Validar em 3 atos que um `UPLOADER` global recebe `403` ao tentar publicar em obra de Scan, recebe o convite da Scan (`CONVITE_SCAN` no sininho) mantendo `403` enquanto `PENDENTE`, e só consegue publicar (`201`) após aceitar o convite.
- **Descartados / Adiados Conscientemente da Auditoria:**
  - *Descartados por conflito arquitetural/UX:* `afterCommit` puro em `modoEmCache` (quebra testes `@Transactional`; mantido `afterCompletion(STATUS_ROLLED_BACK)`), `ON DELETE` em `logs_auditoria_admin` (viola trigger imutável `V11` e trilha forense; LGPD usará anonimização em `usuarios`) e ocultar erro de e-mail duplicado no cadastro sem SMTP.
  - *Adiados para `P1` (Pré-Produção / Frontend):* Histórico Desduplicado de Capítulos Lidos & Visão Administrativa (*Padrão Netflix VHS* — `historico_capitulos_lidos` com `UNIQUE (usuario_id, capitulo_id)`, contador `quantidade_leituras`, `primeira_leitura_em`/`ultima_leitura_em` e disparo desacoplado por evento sem poluir `logs_auditoria_admin`), Rate Limiting + Redis, `AuthenticationEntryPoint` (`401` vs `403`), paginação das listagens pessoais, Object Storage (MinIO local / Cloudflare R2), perfis `dev`/`prod` e CORS.

---

## ⚠️ Problemas ou Pendências
- **Em andamento — Fase 12: Módulo `com.yomira.scan` (Sistema de Scans e Publicação Contextual):**
  - **Regras de Domínio Fechadas:**
    1. **Co-liderança permitida na mesma Scan + Quórum de `2/3`:** Uma Scan pode ter **2 ou mais `LIDER`es** simultâneos (invariante: nunca pode cair para 0 líderes ativos com lock pessimista `PESSIMISTIC_WRITE`, e um co-líder não expulsa outro co-líder unilateralmente). Operações vitais (transferência de obra e encerramento da Scan) exigem anuência de **`2/3` dos líderes ativos** (`(totalLideresAtivos * 2 + 2) / 3`).
    2. **Limite de 1 Liderança por Usuário:** Cada usuário só pode ser `LIDER` de **1 Scan** por vez (`UNIQUE (usuario_id) WHERE papel = 'LIDER'`), mas pode participar livremente como `MODERADOR` ou `UPLOADER` convidado em outras Scans.
    3. **Titularidade (`TITULAR` + `PARCEIRA`), Isolamento de Publicação e Transferência com Aceite:** Na tabela `obras_scans`, cada obra de Scan tem no máximo **1 Scan `TITULAR`** (`UNIQUE (obra_id) WHERE tipo_vinculo = 'TITULAR'`) e 0..N Scans `PARCEIRA`s (*Joints*). Enquanto uma obra estiver em posse de uma Scan, **somente membros autorizados da Scan `TITULAR` ou `PARCEIRA`** podem publicar capítulos/páginas nela (o `UPLOADER` global da plataforma só publica em obras pertencentes à plataforma Yomira). A transferência de titularidade exige anuência de `2/3` dos líderes da Scan origem + **aceite** da liderança da Scan destino.
    4. **Proteção Anti-Sabotagem (*Anti-Nuke*) e Tag de Obra Desativada:** Somente a Moderação Global (`MODERADOR`/`ADMINISTRADOR` da plataforma) pode remover definitivamente obras ou capítulos. A liderança/moderação da Scan pode apenas **desativar** a obra (`ativa = false`), ocultando-a do público comum mas mantendo-a visível para a Moderação Global com `tagStatus = "OBRA_DESATIVADA"` para alerta no Frontend.
  - **Próximo passo (Na próxima sessão):** Criar `com.yomira.scan` e a migração `V12__criar_sistema_scans_e_vinculos.sql`.
- *(Futuro)* Refresh Token + Cache Redis, integração real com Object Storage (S3/R2) e Frontend Web.

---

## 🎨 Ponto de Retomada — Frontend Web (`yomira-frontend/`)
- **Decisões Arquiteturais e Visuais Fechadas:**
  - **Stack:** Next.js `16.4.6` (App Router) + React `19.3.0` + TypeScript estrito + Tailwind CSS `4.3.3` + `pnpm 12.25.1` em `yomira-frontend/` (servidor Next.js completo atuando como **BFF**, mantendo o JWT em cookie `HttpOnly` e fora de `localStorage`).
  - **Identidade Visual:** **Editorial Cósmico** (tema escuro `#0b0d12` / superfícies grafite `#121620`, `#191e2a` / marca violeta `#8b6cff` / acento ciano `#4fd1c5` / fontes `Manrope` para UI e `Fraunces` para títulos editoriais).
  - **Fluxos Mapeados:** Home (pública e autenticada), Detalhes da obra, Leitor (desktop/mobile com preparo para `<canvas>`), Biblioteca, Histórico de leitura, Área de Publicação (`UPLOADER`), Centro de Moderação (`MODERADOR`) e Administração (`ADMINISTRADOR`).
- **Etapa 1 — Fundação (Concluída e Validada):**
  - `yomira-frontend/` criado com `pnpm 12.25.1` (Node `v24.18.0`), `.gitignore` ajustado (`!.env.example`) e `.env.example`/`.env.local` com `YOMIRA_API_URL=http://localhost:8080` (sem prefixo `NEXT_PUBLIC_`).
  - `src/app/globals.css` corrigido com bloco `@theme inline` do Tailwind v4 (incluindo tokens semânticos `--sucesso`, `--alerta`, `--perigo`, `--info`) e `src/app/layout.tsx` com `Manrope` + `Fraunces` via `next/font/google`.
  - `src/infraestrutura/api/problemDetail.ts` (contrato RFC 9457 + `ErroApiYomira`) e `src/infraestrutura/api/clienteServidor.ts` (`import "server-only"`, validação anti-SSRF de URL/caminho relativo, parser seguro de `ProblemDetail`, `cache: "no-store"`).
  - `src/app/page.tsx` validada em `http://localhost:3000` (`GET / 200`, `pnpm lint` limpo) com `<Suspense>` compatível com `cacheComponents: true` consumindo `/actuator/health`.
- **Próxima Etapa — Etapa 2: Catálogo Público (`GET /api/v1/catalogo/obras`):**
  1. Diagnóstico dos contratos reais do backend (`ObraController`, `DadoObraResposta`, `DadosGeneroResposta`).
  2. Criação de `src/dominio/catalogo/` (tipos e serviço server-only) e cabeçalho público do Yomira.
  3. Listagem paginada do catálogo e página de detalhes (`/obras` e `/obras/[slug]`), respeitando `page <= 20` e busca mínima de 3 caracteres.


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
  1. Construir a tela **Publicar Capítulo (`/uploader/capitulos`)** com `<input type="file" multiple />` para subir múltiplas páginas `.webp`/`.png`/`.jpg` ordenadas para o bucket privado `yomira-capitulos`.
  2. Construir a **Página de Detalhes da Obra (`/obras/[slug]`)** e o **Leitor de Capítulos em `<canvas>` (`/ler/[capituloId]`)** consumindo as URLs Pré-Assinadas do MinIO.
