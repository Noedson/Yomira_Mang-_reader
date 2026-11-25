# Registro de Progresso e Aprendizado — Yomira

---

## 📌 Status Atual do Projeto
- **Fase Atual:** Fase 5 — Módulo `catalogo` (Implementado! Ajuste final de 1 asserção Unicode `NFD` vs `NFKD` no `gerarSlug` / `ObraControllerTests` para o próximo computador).
- **Última Tarefa Concluída:** Implementação completa do núcleo do módulo `catalogo` (`TipoObra`, `StatusObra`, migração Flyway `V3__criar_tabela_de_obras.sql`, entidade `Obra` desacoplando upload de capa dos metadados, `ObraRepositorio` package-private com paginação `Pageable`, `DadosCadastroObra`, `DadoObraResposta`, `ObraServico` com sanitização de slug e `@Transactional(readOnly = true)`, `ObraController`, regras RBAC na `ConfiguracaoDeSeguranca`, proteção `max-page-size=50` e `ObraControllerTests`).
- **Próxima Tarefa:** No outro computador, ajustar o `Normalizer.Form.NFKD` (ou o slug esperado `"solo-leveling-arise-2-temporada"`) no teste `devePermitirQueUploaderCadastreNovaObraEGereSlugSanitizado` em `ObraControllerTests` (4 dos 5 testes já passaram!) e prosseguir com o módulo `catalogo` / upload seguro de capa.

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
- **Fase 5 (Em andamento — Módulo `catalogo`):**
  - `TipoObra.java` (`MANGA`, `MANHWA`, `MANHUA`, `WEBTOON`) e `StatusObra.java` (`EM_LANCAMENTO`, `HIATO`, `FINALIZADA`, `CANCELADA`).
  - `V3__criar_tabela_de_obras.sql` (tabela `obras` com `uk_obras_slug`, constraints `CHECK` e índice B-Tree `idx_obras_titulo`).
  - `Obra.java` herdando de `EntidadeBase`, com `atualizarMetadados(...)` e `atualizarCapa(...)` desacoplado da entrada de texto JSON.
  - `ObraRepositorio.java` (*package-private*) com paginação (`Page<Obra>`, `Pageable`) e buscas por `slug` e `titulo`.
  - `DadosCadastroObra.java` (sem `urlCapa`, evitando hotlinking/SSRF) e `DadoObraResposta.java`.
  - `ObraServico.java` com geração/sanitização automática de `slug` e `@Transactional(readOnly = true)` para economia de memória RAM.
  - `ObraController.java` (`POST`, `PUT /{id}`, `GET` paginado e `GET /{slug}`) + proteção RBAC (`hasAnyRole`) em `ConfiguracaoDeSeguranca.java` e proteção contra *Pagination DoS* (`spring.data.web.pageable.max-page-size=50`).
  - `ObraControllerTests.java` testando RBAC com `@WithMockUser` (`UPLOADER`, `LEITOR`, `MODERADOR` e Visitante).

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
- Inspeção direta no container PostgreSQL confirmando as migrações `V1__init_schemas.sql` e `V2__criar_tabela_do_usuario.sql` na tabela `flyway_schema_history` com `success = t`.
- Execução da suíte de testes (`.\mvnw.cmd test`) passando com sucesso (`YomiraBackendApplicationTests`, `UsuarioRepositorioTests`, `UsuarioServicoTests`, `TokenServicoTests` e `UsuarioControllerTests` validando cadastro `201 Created`, erros RFC 9457 `400`/`401`/`422`, emissão e verificação de JWT `HMAC-SHA256`, rejeição de tokens adulterados e acesso autenticado à rota protegida `/api/v1/identidade/usuario/meuPerfil`).

---

## 💬 Discussão e Planejamento Salvo — Módulo `identidade`

### 1. Modelagem de Papéis, Scans e Segurança (Decisões Fechadas)
- **Visitante (não autenticado):**
  - Pode visualizar apenas o catálogo das obras registradas (`catalogo`).
  - **NUNCA** acessa capítulos nem páginas (`capitulo`). *(Consequência arquitetural: capas públicas via CDN; páginas em Object Storage privado servidas apenas via URLs pré-assinadas de curta duração para usuários autenticados e ativos).*
- **Papéis Globais (`PapelUsuario` — escopo da plataforma):**
  - `LEITOR` *(padrão de todo novo cadastro)*: lê capítulos e páginas, gerencia próprio perfil, histórico/progresso (`leitura`), biblioteca/favoritos (`biblioteca`), comentários/avaliações próprios (`comentarios`) e notificações (`notificacoes`). Pode criar e participar de **Scans**.
  - `UPLOADER` *(oficial da plataforma)*: tudo do `LEITOR` + cadastra novas obras e envia capítulos/páginas **em nome da plataforma Yomira**. **Segregação de Funções:** não pode alterar metadados de obras já existentes (solicita edição ao `MODERADOR` da plataforma).
  - `MODERADOR` *(global)*: modera comentários/denúncias, edita metadados mediante revisão, remove conteúdo infrator e suspende contas/Scans que violem regras (não gerencia outros `MODERADOR`es/`ADMINISTRADOR`es nem configurações críticas).
  - `ADMINISTRADOR` *(global)*: papel de maior autoridade da plataforma *(detalhamento dos poderes e de uma possível trilha de auditoria exclusiva para o `ADMINISTRADOR` será feito em momento oportuno, ao aprofundar o módulo `administracao`)*.
- **Conceitos Desacoplados de `PapelUsuario` (Decisões Arquiteturais):**
  - **Apoiador / Assinante (*Entitlement*):** não é um `PapelUsuario`, pois tem ciclo de vida temporal (expiração/renovação) e pode coexistir com qualquer papel. Os privilégios do apoiador serão discutidos em momento oportuno.
  - **Scans (Escopo Local):** um `LEITOR` pode criar uma Scan (continuando `LEITOR` globalmente) e torna-se `LIDER` dela, podendo convidar membros (participação por convite) e transferir a liderança para outro membro. Papéis internos da Scan (`PapelNaScan` — futuro): `UPLOADER` (cadastra/sobe capítulos pela Scan; solicita edição de metadados ao `MODERADOR` da Scan), `MODERADOR` (da Scan) e `LIDER`.

### 2. Resumo da Sessão de Hoje (Autenticação JWT & Endpoint `/meuPerfil`) e Ponto de Retomada para Amanhã
- **O que construímos e discutimos hoje:**
  - **Contratos de Entrada Distintos (`DadosCadastroUsuario` vs `DadosLoginUsuario`):** por que não reaproveitar o DTO de cadastro no login (`nomeExibicao` não existe no login, e o Bean Validation do login não deve vazar a política de tamanho mínimo de senha via `400 Bad Request`, mantendo o limite de `max = 72` contra *DoS* de CPU no BCrypt).
  - **Configuração Externa Segura (`JWT_SEGREDO` e `JWT_EXPIRACAO_SEGUNDOS`):** mapeamento sem acentos/cedilha em `application.properties` (`yomira.seguranca.jwt.*`), documentação em `.env.example` e verificação *Fail-Fast* no construtor do `TokenJwtServico` exigindo ao menos 32 bytes (256 bits) para o algoritmo `HMAC-SHA256`.
  - **Anti-Enumeração e Anti-Timing Attack (`UsuarioServico.autenticar`):** resposta única HTTP `401 Unauthorized` (`CredenciaisInvalidasExcecao`) e cálculo de `passwordEncoder.matches` contra um hash BCrypt fictício de custo 12 quando o e-mail não é encontrado.
  - **Filtro Stateless e Prevenção de IDOR (`FiltroAutenticacaoJwt` & `GET /api/v1/identidade/usuario/meuPerfil`):** interceptação do cabeçalho `Authorization: Bearer <token>`, checagem em banco se o usuário permanece `ativo`, injeção no `SecurityContextHolder` com `ROLE_<PAPEL>` e resolução segura via `@AuthenticationPrincipal Usuario` sem expor `{id}` na URL.
- **Como retomar amanhã (Fase 5 — Módulo `catalogo`):**
  1. Garantir que os containers estão rodando (`docker compose up -d`).
  2. Habilitar autorização por método (`@EnableMethodSecurity`) em `ConfiguracaoDeSeguranca` para permitir regras baseadas nos papéis (`@PreAuthorize("hasAnyRole('UPLOADER', 'MODERADOR', 'ADMINISTRADOR')")`).
  3. Modelar o domínio do `catalogo` ("Banco Primeiro → Java Depois"):
     - Enums de catálogo (ex.: `StatusObra`: `EM_ANDAMENTO`, `CONCLUIDA`, `HIATO`, `CANCELADA`; `TipoObra`: `MANGA`, `MANHWA`, `MANHUA`).
     - Migração Flyway `V3__criar_tabela_obras.sql` (lembrando da regra do `AGENTS.md`: o banco armazena apenas metadados e a URL da capa em CDN/Object Storage, nunca arquivos binários; e respeitando a Segregação de Funções onde `UPLOADER` cadastra novas obras, mas edições posteriores exigem `MODERADOR`/`ADMINISTRADOR`).
     - Entidade `Obra` herdando de `EntidadeBase`, `ObraRepositorio` (*package-private*), `ObraServico` e `ObraController` (com `GET /api/v1/catalogo/obras` público para visitantes e `POST /api/v1/catalogo/obras` restrito aos papéis autorizados).

---

## ⚠️ Problemas ou Pendências
- **Ajuste rápido no outro computador (`ObraControllerTests` / `ObraServico.gerarSlug`):** 4 dos 5 testes em `ObraControllerTests` já passaram de primeira (`403` para `LEITOR`, `403` para `UPLOADER` em `PUT` por Segregação de Funções, `200` para `MODERADOR` em `PUT` e `200` para Visitante em `GET`). O único teste que falhou (`devePermitirQueUploaderCadastreNovaObraEGereSlugSanitizado`) gerou `"solo-leveling-arise-2-temporada"` em vez de `"solo-leveling-arise-2a-temporada"` porque o símbolo ordinal `'ª'` só se decompõe em `'a'` com `Normalizer.Form.NFKD` (Decomposição de Compatibilidade) em vez de `NFD`! Basta trocar `Form.NFD` por `Form.NFKD` na linha 92 do `ObraServico.java`.
- *(Futuro)* Implementar Refresh Token com Redis, discutir privilégios de apoiadores/assinantes e modelagem das entidades de Scans.