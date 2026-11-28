# Yomira: auditoria técnica do estado atual

> Auditoria **somente leitura**. Nenhum arquivo do projeto, nenhuma migration e nenhum dado foi alterado. A única ação com efeito colateral foi rodar `mvnw test`, que gera artefatos em `target/` (ignorado pelo Git). Os testes usam `@Transactional` e fazem rollback no banco local de desenvolvimento.

---

## Etapa 1: reconhecimento do ambiente

| Item | Estado real |
|---|---|
| Branch | `main`, sincronizada com `origin/main` |
| Alterações não commitadas | `AGENTS.md` e `Yomira_Context.md` (documentação, +92/−46 linhas) |
| Último commit | `b531d76 docs: adiciona Yomira_Context.md…`; antes dele, `e3c3616 feat(administracao)… V10` |
| Stack | Java 21, Spring Boot **4.1.3**, Spring Security, JPA, Flyway, PostgreSQL, `com.auth0:java-jwt 4.5.0`. Sem Lombok ✅ |
| Dependências ausentes | Redis client, Testcontainers, springdoc/OpenAPI, JaCoCo, Bucket4j/rate limiting, ImageIO/thumbnailator |
| Infraestrutura | `docker-compose.yml` com `postgres:16-alpine` e `redis:7-alpine`, ambos *healthy*. O Redis **não é usado pelo código** |
| `.env` | Existe localmente e **não é versionado** (`.gitignore` correto). `.env.example` só tem valores fictícios ✅ |
| Migrations | `V1`–`V10` presentes |
| Testes | 12 classes e **33 testes**, todos `@SpringBootTest` contra o Postgres local. Nenhum teste unitário puro e nenhum uso de Testcontainers |
| Lixo no código-fonte | `src/main/java/com/yomira/leitura/Yomira_Mang-_reader.code-workspace` (arquivo de IDE dentro do pacote Java) |

**`README.md`** está desatualizado: cita "Spring Boot 3.x", "Fase 0" e "Testcontainers". **`SECURITY.md`** é genérico, mas coerente.

---

## A. Resumo executivo

O backend é um **monólito modular bem encaminhado**. O estilo é consistente, as entidades são explícitas, os DTOs são `record`, a autorização é *deny-by-default* e a suíte de testes HTTP é verde (**33/33**, verificada nesta auditoria). As decisões de segurança mais visíveis existem de fato: BCrypt 12, anti-timing no login, JWT revalidando `isAtivo` a cada requisição, 404 anti-IDOR em notificações, os 4 modos da plataforma e a auditoria administrativa.

Porém, o documento de contexto **superestima** o estado real em pontos importantes:

1. **Nenhum upload é persistido.** Capas e páginas são validadas por *magic bytes* e depois **descartadas**. Só uma URL fictícia é gravada. Não existe armazenamento nem rota que sirva imagens.
2. **O módulo está selado só em parte.** `LogAuditoriaAdminRepositorio` é `public` e `BibliotecaController` injeta um repositório diretamente.
3. **O grafo de dependências já está no limite:** `capitulo → notificacoes → biblioteca → catalogo` e `administracao → notificacoes`. Encaixar `scan` sem criar ciclos exigirá eventos.
4. **Faltam pré-requisitos de Scans no banco:** `obras.ativa`, `enviado_por_usuario_id`, autoria/titularidade de obras e capítulos.
5. **Robustez de erros:** violações de unicidade concorrentes, JSON malformado, tipo errado na URL e upload grande demais caem no handler genérico e viram **HTTP 500**.
6. **Não há teste de concorrência**, nenhuma cobertura medida e nada do anti-scraping descrito (§3.4) está implementado, salvo UUID e `max-page-size=50`.

---

## B. Matriz de implementação

| Funcionalidade | Classificação | Observação |
|---|---|---|
| Cadastro, login JWT e `/meuPerfil` | IMPLEMENTADO E VERIFICADO | Testes HTTP passam |
| BCrypt 12, limite de senha de 8 a 72, `toString` mascarado | IMPLEMENTADO E VERIFICADO | — |
| Anti-timing no login | IMPLEMENTADO, MAS COM PROBLEMAS | Login ok. O **cadastro** revela que o e-mail existe (422) |
| Revogação instantânea por suspensão | IMPLEMENTADO E VERIFICADO | Teste admin passo 5 |
| RBAC global (`SecurityFilterChain`) | IMPLEMENTADO E VERIFICADO | Matriz parcial testada |
| 4 modos da plataforma | IMPLEMENTADO, MAS COM PROBLEMAS | Corpo do 403 é **JSON inválido** e há 1 consulta ao banco por requisição |
| Auditoria administrativa imutável | PARCIALMENTE IMPLEMENTADO | Só `updatable=false` no JPA. O banco não bloqueia UPDATE/DELETE e o repositório é público |
| CRUD de obras e slug NFKD | IMPLEMENTADO E VERIFICADO | — |
| Gêneros dinâmicos | IMPLEMENTADO E VERIFICADO | — |
| Upload de capa | IMPLEMENTADO, MAS COM PROBLEMAS | Valida e **não armazena**. URL fixa `cdn.yomira.com` |
| Capítulos e páginas | IMPLEMENTADO, MAS COM PROBLEMAS | Páginas **não armazenadas**. Qualquer UPLOADER sobrescreve páginas de qualquer capítulo |
| Notificação de novo capítulo | IMPLEMENTADO, MAS COM PROBLEMAS | Disparada antes de o capítulo ter páginas |
| Progresso de leitura (upsert) | IMPLEMENTADO, MAS COM PROBLEMAS | Corrida de upsert gera 500 |
| Biblioteca e favoritos | IMPLEMENTADO, MAS COM PROBLEMAS | Mesma corrida. Repositório injetado no controller |
| Comentários (XSS, histórico, soft delete) | IMPLEMENTADO E VERIFICADO | Pontos de melhoria na seção C |
| Notificações sem N+1 e anti-IDOR | IMPLEMENTADO E VERIFICADO | Listagem sem paginação |
| Painel administrativo | IMPLEMENTADO, MAS COM PROBLEMAS | Um admin pode rebaixar outro admin. Apoio aceita data passada |
| `obras.ativa` / tag `OBRA_DESATIVADA` | NÃO IMPLEMENTADO | Coluna inexistente |
| `page <= 20`, busca com 3+ caracteres, DTO resumido | NÃO IMPLEMENTADO | Planejado |
| Rate limiting / Redis | NÃO IMPLEMENTADO | — |
| URLs pré-assinadas, canvas, WAF | NÃO IMPLEMENTADO | — |
| CORS | NÃO IMPLEMENTADO | Nenhuma configuração (bloqueia o browser por padrão) |
| OpenAPI | NÃO IMPLEMENTADO | — |
| Módulo `scan` | NÃO IMPLEMENTADO | Esperado |
| Comportamento sob carga e concorrência real | NÃO VERIFICADO | Sem testes |
| Upload grande (limites de multipart do container) | NÃO VERIFICADO | Default do Spring é 1 MB/arquivo e 10 MB/requisição, abaixo do limite documentado de 5 MB. Não testado |

---

## C. Problemas encontrados (por gravidade)

### ALTO

| # | Problema | Local | Cenário e consequência |
|---|---|---|---|
| A1 | **Uploads não persistidos** | [ArmazenamentoCapaServico.java:21-36](file:///c:/Users/erroso/Yomira/Yomira_Mang-_reader/yomira-backend/src/main/java/com/yomira/catalogo/ArmazenamentoCapaServico.java#L21-L36), `CapituloServico.validarEGerarUrlPagina` (L45-54 do arquivo) | O arquivo é lido para checar 12 bytes e jogado fora. O banco guarda URLs que **não apontam para nada**. O produto não funciona como leitor, e a documentação afirma "upload binário de capa" |
| A2 | **Sobrescrita destrutiva de páginas** | `CapituloController.enviarPaginas` / `CapituloServico.enviarPaginas` | Qualquer `UPLOADER` faz `PUT /capitulos/{id}/paginas` em capítulo alheio e já publicado: `definirPaginas` limpa tudo, sem histórico e sem autor. Contradiz o "anti-nuke" e o "UPLOADER não altera conteúdo existente" |
| A3 | **Sem rastreabilidade de autoria** | V3/V5, `Obra`, `Capitulo` | Não há `criado_por`/`enviado_por_usuario_id`. Uma sabotagem não pode ser atribuída a uma pessoa. É pré-requisito declarado de Scans |
| A4 | **Auditoria "imutável" só por convenção** | [LogAuditoriaAdminRepositorio.java:8](file:///c:/Users/erroso/Yomira/Yomira_Mang-_reader/yomira-backend/src/main/java/com/yomira/administracao/LogAuditoriaAdminRepositorio.java#L8) (`public`), V10 | Qualquer módulo pode chamar `delete()`/`save()`. No banco não há trigger nem `REVOKE UPDATE, DELETE`, e a tabela tem `versao`/`atualizado_em` herdados de `EntidadeBase` |

### MÉDIO

| # | Problema | Local | Cenário e consequência |
|---|---|---|---|
| M1 | Handler genérico transforma erros de cliente em 500 | [TratadorGlobalDeExcecoes.java:62-73](file:///c:/Users/erroso/Yomira/Yomira_Mang-_reader/yomira-backend/src/main/java/com/yomira/compartilhado/tratamentoDeExcecao/TratadorGlobalDeExcecoes.java#L62-L73) | `HttpMessageNotReadableException`, `MethodArgumentTypeMismatchException` (UUID inválido), `MaxUploadSizeExceededException`, `NoResourceFoundException` e `DataIntegrityViolationException` viram 500. Polui logs com `error`, distorce métricas e facilita DoS de log |
| M2 | Corridas *check-then-act* | `UsuarioServico.cadastrar`, `ObraServico.cadastrar`, `CapituloServico.cadastrar`, `LeituraServico.registrarProgresso`, `BibliotecaServico.salvarOuAtualizar` | Duas requisições simultâneas passam no `exists…`. A constraint do banco protege os dados (✅), mas o usuário recebe 500 |
| M3 | Enumeração de e-mail no cadastro | `UsuarioServico.cadastrar` (L37-40) | `POST /usuario` responde 422 "Esse email já existe" e anula o anti-enumeração do login. Sem rate limit, permite varredura |
| M4 | Corpo do 403 do modo restrito é JSON inválido | [FiltroModoPlataforma.java:106-112](file:///c:/Users/erroso/Yomira/Yomira_Mang-_reader/yomira-backend/src/main/java/com/yomira/administracao/FiltroModoPlataforma.java#L106-L112) | `"detail": O acesso…"` não tem a aspa de abertura. O frontend quebra ao interpretar o erro. O teste só checa o status |
| M5 | Uma consulta ao banco por requisição só para ler o modo | `AdministracaoServico.obterModoAtual` | Somada à consulta de usuário do JWT, são 2 consultas extras por requisição, inclusive em rotas públicas. Gargalo sob scraping |
| M6 | Admin rebaixa/promove admin sem salvaguarda | `AdministracaoServico.alterarPapelUsuario` | Um admin comprometido pode rebaixar todos os outros, e nada garante "pelo menos 1 admin ativo". A suspensão protege admins, mas a troca de papel não (inconsistência) |
| M7 | Listagens sem paginação | `NotificacoesServico.listarMinhasNotificacoes`, `BibliotecaServico.listarMinhaBiblioteca`, `LeituraServico.listarMeuHistorico`, `CapituloServico.listarPorObra` | Crescem sem limite e respondem com toda a tabela do usuário. `marcarTodasComoLida` carrega todas as entidades (prefira um UPDATE em lote) |
| M8 | Notificação antes do conteúdo | `CapituloServico.cadastrar` | Seguidores são avisados de um capítulo vazio (0 páginas) |
| M9 | Catálogo expõe o DTO completo e pagina sem teto | `ObraServico.listar` | Facilita clonar o catálogo (planejado no §3.4, ainda ausente) |
| M10 | `baseline-on-migrate=true` e `show-sql=true` globais | `application.properties` | Em produção, o *baseline* pode mascarar um banco errado, e o `show-sql` polui logs. Faltam perfis (`dev`/`prod`) |

### BAIXO

- **B1:** `BibliotecaController` injeta `ItemBibliotecaRepositorio` (sem usar), violando a camada controller → service.
- **B2:** `FiltroAutenticacaoJwt` é `@Component`. O Boot também o registra como filtro de servlet; o `OncePerRequestFilter` evita a dupla execução, mas isso contraria o `AGENTS.md`.
- **B3:** Negação de permissão em comentários retorna **422** em vez de 403/404, o que confirma que o UUID existe.
- **B4:** Sem `AuthenticationEntryPoint`: um usuário não autenticado recebe **403** em vez de 401, e o frontend não distingue token expirado de falta de permissão.
- **B5:** Escape XSS na **entrada** (`HtmlUtils.htmlEscape`). O texto fica gravado codificado (`&lt;`), o que causa dupla codificação em clientes que já escapam a saída e prejudica busca e edição.
- **B6:** `@NotEmpty` em `Set<UUID>` de `definirGeneros` sem `@Validated` na classe não é aplicado.
- **B7:** `definirApoioUsuario` aceita datas passadas e o próprio admin como alvo. `DadosConcessaoApoio` não tem validação.
- **B8:** `@ElementCollection` com `List` (`historico_edicoes_comentario`, sem PK) usa semântica de *bag*: o Hibernate pode apagar e reinserir todo o histórico a cada edição.
- **B9:** Índices ausentes: `itens_biblioteca(obra_id)` (usado na notificação), `progresso_leitura(obra_id)`, `comentarios(usuario_id)`. Também falta índice funcional para `lower(email)`, que os métodos `…IgnoreCase` exigem.
- **B10:** Divergências de tamanho entre SQL e entidade (`obras.slug` 160 vs 150, `obras.tipo` 150 vs 50). O `validate` não acusa diferenças de tamanho.
- **B11:** Nomes com erros de digitação (`ConfiguracaPlataforma`, `ProgressoLeituroRepositorio`, `NotificacoeController`, migration `V8__criar_tabrla_…`). Renomear a migration **não é seguro** (checksum do Flyway); as classes podem ser renomeadas.
- **B12:** `FiltroModoPlataforma` tem imports mortos (`java.net.Authenticator` e `actuate…SecurityContext`, sendo este último o tipo errado).

### INFORMATIVO

- Exclusão de obra faz `ON DELETE CASCADE` sobre capítulos, progresso, biblioteca, comentários e notificações. Hoje não há endpoint de exclusão, mas a futura exclusão "só pela moderação global" apagaria tudo em cascata.
- `comentarios.usuario_id ON DELETE CASCADE` apaga a evidência forense se o usuário for removido. Isso conflita com a trilha forense e precisa de uma política LGPD (pseudonimizar em vez de apagar).
- A claim `papel` do JWT é ignorada na autorização (o papel vem do banco). Isso é correto e mais seguro.

---

## D. Divergências documentais (`Yomira_Context.md` × código)

| Documento diz | Código real |
|---|---|
| "Upload binário de capa" e páginas em caminho relativo para *failover* entre CDNs | Nada é armazenado. A capa usa URL absoluta fixa `https://cdn.yomira.com/capas/`, e só as páginas usam caminho relativo |
| "Repositórios sem `public`" | `LogAuditoriaAdminRepositorio` é `public` |
| "Comunicação exclusivamente via `@Service`" | `BibliotecaController` injeta o repositório |
| "Trilha forense *append-only*" | Não há proteção no banco |
| "Grafo `capitulo → catalogo → scan → identidade`" | Grafo real: `capitulo → {catalogo, notificacoes}`, `notificacoes → {biblioteca, catalogo}`, `biblioteca → catalogo`, `leitura → capitulo`, `administracao → {identidade, notificacoes}`, `compartilhado → {administracao, identidade}` (o pacote compartilhado depende de módulos de domínio) |
| "Visitante visualiza apenas obras **ativas**" | Não existe o conceito de ativa |
| "Filtros não usam `@Component` solto" (`AGENTS.md`) | `FiltroAutenticacaoJwt` é `@Component` |
| "Mensagem única 401" (anti-enumeração) | O cadastro revela e-mails existentes |
| `README`: Spring Boot 3.x, Testcontainers, Fase 0 | Boot 4.1.3, sem Testcontainers, Fase 11 |
| "33 testes verdes" | ✅ Confirmado: 33/33 |
| Redis como cache e rate limit | Container sobe, mas não há nenhuma dependência nem uso |

---

## E. Riscos técnicos

- **Segurança:** sobrescrita de páginas (A2), ausência de rate limit com enumeração de e-mail (M3), auditoria adulterável (A4) e falta de salvaguarda de último admin (M6).
- **Integridade:** cascatas amplas a partir de `obras` e `usuarios`, mais a falta de autoria (A3).
- **Concorrência:** nenhum `@Lock`/`FOR UPDATE` no código e nenhum teste concorrente. A invariante de "último líder", planejada para Scans, depende de uma técnica ainda não exercitada no projeto.
- **Manutenção:** testes só de integração com estado compartilhado do banco local (frágeis entre máquinas), métodos de teste gigantes ("um teste por módulo"), sem cobertura medida e sem CI.
- **Operação:** 2 consultas extras por requisição, sem cache, sem perfis de ambiente e sem logs estruturados.

---

## F. Preparação para Scans: dependências antes da V11

**Decisões de produto pendentes** (o Noedson decide, conforme §5.3): quórum (unanimidade ou maioria), `TITULAR`+`PARCEIRA` ou co-propriedade, regras de saída do último líder, encerramento, publicação em *joints*. Faltam ainda: **expiração de convites e aprovações** (prazo?), **o que acontece com um UPLOADER global** (continua publicando "pela Yomira"?) e **quem cria a guarda Yomira** (Scan-sistema ou `titular = NULL`?).

**Pré-requisitos técnicos** (idealmente uma migration separada e menor *antes* da V11, ou a primeira parte dela):

1. `obras.ativa BOOLEAN NOT NULL DEFAULT TRUE` + filtro no catálogo público + flag `OBRA_DESATIVADA` no DTO de moderação.
2. `capitulos.enviado_por_usuario_id` (FK `ON DELETE RESTRICT`/`SET NULL` conforme LGPD) e `obras.criado_por_usuario_id`.
3. **Armazenamento real de mídia** (ao menos local/MinIO atrás de uma interface `ArmazenamentoMidia`). Sem isso, o fluxo de publicação das Scans não pode ser testado de ponta a ponta.
4. **Autorização contextual** em capítulos e obras: hoje é só por papel global na `SecurityFilterChain`. Scans exigem checar "membro com papel X na Scan titular/parceira desta obra" no serviço. Defina o padrão primeiro, por exemplo um `AutorizacaoPublicacaoServico` consultado por `CapituloServico`.
5. **Eventos de domínio** (`ApplicationEventPublisher` + `@TransactionalEventListener`) para quebrar o acoplamento `capitulo → notificacoes` e preparar `scan → (eventos) → catalogo/notificacoes` sem ciclo. Lembre que `catalogo` não pode depender de `scan` se `scan` depender de `catalogo`; decidam a direção.
6. Ampliar o `CHECK` de `notificacoes.tipo` (`CONVITE_SCAN`, `GOVERNANCA_SCAN`) e de `logs_auditoria_admin.acao` (banimento de Scan, adoção de obra).
7. Handler de `DataIntegrityViolationException` → 409, essencial para os índices únicos parciais (`UNIQUE (usuario_id) WHERE papel='LIDER' AND ativo`).
8. Primeiro **teste de concorrência** do projeto (padrão com `ExecutorService` + `CountDownLatch`, sem `@Transactional` no teste e com limpeza explícita), que servirá de modelo para a invariante do último líder com `PESSIMISTIC_WRITE`.
9. `FiltroModoPlataforma`: confirmar que líderes de Scan caem em `RESTRITO` só se forem apoiadores. Hoje está coerente com o §5.1-8.

---

## G. Preparação para lançamento público

**Indispensáveis para o primeiro lançamento:**

- Armazenamento de objetos real (R2/S3/MinIO) + entrega via URL assinada de curta duração + validação de dimensões (*pixel bomb*) + limites de multipart configurados.
- Frontend mínimo (catálogo, leitor, login, biblioteca) com sessão segura (cookie `HttpOnly`/`Secure`/`SameSite` ou token em memória) e CORS restrito.
- HTTPS + proxy reverso (porta 8080 fechada), perfil `prod` (sem `show-sql` e `baseline-on-migrate`, segredos por variáveis de ambiente).
- Rate limiting básico (login, cadastro, catálogo, capítulos).
- Backups do PostgreSQL com **teste de restauração** documentado.
- Logs estruturados + health/metrics protegidos.
- LGPD: política de privacidade, termos de uso, base legal, canal do titular e política de exclusão/pseudonimização.
- Fluxo de denúncia e direitos autorais (notificação → desativação → registro). Para um leitor de mangá, isso é **risco jurídico existencial**, não opcional.
- Tratamento de erros correto (M1) e correção do JSON do modo (M4).

**Podem vir depois:** detector de velocidade, leitor em `<canvas>`, bloqueio por ASN/JA4, refresh token rotativo, cache Redis de vitrine, *outbox* de notificações, OpenAPI pública completa (a interna deve vir antes do frontend).

---

## H. Plano de ação priorizado

### P0: base confiável antes da V11

| Tarefa | Por quê | Arquivos prováveis | Critério de conclusão | Depende de |
|---|---|---|---|---|
| **P0.1 Tratamento de erros completo** | Evitar 500 falsos e preparar o 409 de concorrência | `TratadorGlobalDeExcecoes`, `ConfiguracaoDeSeguranca` (entry point 401) | Testes provam 400 (JSON malformado, UUID inválido), 409 (duplicidade), 413 (upload), 401 (sem token), 403 (sem papel). JSON do modo restrito validado por `jsonPath` | — |
| **P0.2 Selar fronteiras dos módulos** | Garantir o encapsulamento que a V11 vai pressupor | `LogAuditoriaAdminRepositorio`, `BibliotecaController`, `FiltroAutenticacaoJwt` | Nenhum `*Repositorio` público. Controllers sem repositórios. (Opcional) teste ArchUnit ou Spring Modulith verificando ciclos | — |
| **P0.3 Autoria + `obras.ativa` + bloqueio de sobrescrita** | Pré-requisito de Scans e anti-nuke | nova migration `V11` (só pré-requisitos; Scans iriam para a V12, a decidir), `Obra`, `Capitulo`, serviços e DTOs | Capítulo grava `enviado_por_usuario_id`. Obra inativa some do catálogo público. Reenvio de páginas exige papel de moderação ou fica bloqueado após publicação (decisão do Noedson). Testes cobrindo isso | P0.1 |
| **P0.4 Auditoria imutável no banco** | Valor forense real | migration (trigger `BEFORE UPDATE OR DELETE … RAISE`) | Teste de integração: UPDATE/DELETE em `logs_auditoria_admin` falha | P0.2 |
| **P0.5 Decisões §5.3 + desenho da V11 de Scans** | Regra do `AGENTS.md`: nada de decisão silenciosa | `Yomira_Context.md`, rascunho de DDL **revisado antes** de codar | Documento com decisões fechadas e DDL revisado | P0.3 |

### P1

- **P1.1** Armazenamento de mídia real atrás de uma interface (dev: disco local/MinIO). Critério: upload → GET autenticado devolve os mesmos bytes; limites de multipart configurados.
- **P1.2** Implementação do módulo Scans (V11/V12) com testes de autorização e concorrência (último líder, 1 liderança por usuário).
- **P1.3** Eventos de domínio em notificações (desacoplar `capitulo → notificacoes`, notificar só após as páginas serem enviadas).
- **P1.4** Paginação nas listagens pessoais + `page <= 20` + busca com 3+ caracteres + DTO resumido.
- **P1.5** Perfis `dev`/`prod`, OpenAPI (springdoc), JaCoCo e CI (GitHub Actions + Testcontainers).
- **P1.6** Salvaguarda do último admin e validação de `apoiadorAte`.
- **P1.7** Rate limiting em login e cadastro + resposta neutra no cadastro.

### P2

Cache do modo da plataforma (Caffeine/Redis com invalidação ao alterar), índices B9, `@ElementCollection` → `Set`/entidade com PK, renomear classes com typos, escape na saída em vez da entrada, testes unitários de domínio, *outbox*, detector de velocidade, URLs vinculadas a IP.

---

## I. Próximos três passos

1. **P0.1: tratamento de erros e semântica HTTP.** É pequeno e isolado, cria a base do 409 que Scans exigirá e corrige o JSON quebrado do modo restrito.
2. **P0.2: selar as fronteiras dos módulos**, idealmente com um teste automático de arquitetura que impeça regressões quando `scan` entrar.
3. **P0.3: pré-requisitos de domínio para Scans** (autoria, `obras.ativa`, política de reenvio de páginas), começando por uma conversa de decisões de produto antes de escrever qualquer SQL.
