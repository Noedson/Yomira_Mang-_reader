# Yomira — Documento Mestre de Contexto, Arquitetura e Decisões (`Yomira_Context.md`)

> *"Mil histórias. Infinitos mundos."*

Este documento consolida **todas as decisões arquiteturais, técnicas, de segurança e de regras de negócio** tomadas no projeto **Yomira**, cobrindo desde a infraestrutura e os **9 módulos já implementados e testados** até o **planejamento detalhado do Sistema de Scans (Fase 12)** e evoluções futuras.

---

## 1. Governança e Filosofia de Engenharia

- **Desenvolvedor Principal & Product Owner:** Noedson.
- **Papel da IA (`AGENTS.md`):** Mentora técnica, arquiteta e professora de engenharia de software — nunca desenvolve sozinha sem explicação; guia passo a passo explicando o *"porquê"* de cada decisão.
- **Segurança Inegociável (`SECURITY.md`):** *Security by Design*, menor privilégio, defesa em profundidade (validação na borda + regras de serviço + constraints físicas no PostgreSQL), zero segredos no Git.

---

## 2. Stack Tecnológica e Decisões Estruturais

| Camada / Aspecto | Decisão Adotada | Motivação Arquitetural |
| :--- | :--- | :--- |
| **Linguagem & Runtime** | **Java 21 LTS** (Temurin) | Suporte de longo prazo, `record` nativo para DTOs imutáveis e *Pattern Matching* (`switch` expressivo). |
| **Framework Backend** | **Spring Boot `4.1.3`** | Base moderna com suporte nativo a RFC 9457 (`ProblemDetail`), Spring Security 6/7 e Jakarta EE. |
| **Sem Lombok** | Código Java 21 explícito | Evita armadilhas de bytecode em entidades JPA (`equals/hashCode` quebrando coleções Hibernate e `LazyInitializationException` em `toString()`). |
| **Estilo Arquitetural** | **Monólito Modular** (`com.yomira.*`) | Isolamento forte de domínios sem a complexidade operacional prematura de microsserviços; preparado em `yomira-backend/` para coexistir com o futuro frontend. |
| **Linguagem Ubíqua** | Pacotes e classes em **Português** | Alinhamento direto entre código e regras de negócio (`identidade`, `catalogo`, `capitulo`, `leitura`, `biblioteca`, `comentarios`, `notificacoes`, `administracao`, `compartilhado`, e futuro `scan`). |
| **Encapsulamento de Módulo** | Pacote plano + Repositórios *package-private* | Interfaces `*Repositorio` **não possuem `public`**, impedindo em tempo de compilação que um módulo acesse a tabela de outro diretamente. Comunicação ocorre exclusivamente via `@Service` público em grafo acíclico (*DAG*). |
| **Banco de Dados & Migrações** | **PostgreSQL 16** + **Flyway** (`ddl-auto=validate`) | Proibido `ddl-auto=update`. Toda alteração nasce primeiro em script SQL versionado (`V1`..`V10`), validado pelo Hibernate na subida; `open-in-view=false` para não reter conexões HTTP. |
| **Configuração Local** | **Twelve-Factor App** (`.env` + `.env.example`) | Portas (`POSTGRES_PORT`, `REDIS_PORT`), senhas e `JWT_SEGREDO` vivem apenas no `.env` local de cada máquina (resolvendo conflitos locais como *Port Shadowing* sem tocar em código versionado). |
| **Mídia, Capas e Páginas** | Validação por *Magic Bytes* + Caminhos Relativos | Proibido aceitar URLs arbitrárias em JSON (*anti-SSRF/Hotlinking*). Arquivos passam por inspeção dos primeiros 12 bytes reais (PNG, JPEG, WebP), limite de 5 MB, nomes gerados com `UUID` (*anti-Path Traversal*) e páginas salvas com caminho relativo (`/capitulos/...`) para *failover* imediato entre CDNs. |

---

## 3. Segurança Transversal, Papéis Globais e Modos da Plataforma

### 3.1. Camadas de Blindagem Ativas
1. **Senhas:** Hashing unidirecional **`BCrypt` com fator de custo 12** ($2^{12}$ rodadas + *Salt* aleatório), limite de 8 a 72 caracteres (respeitando o limite do algoritmo BCrypt e prevenindo *DoS* de CPU) e mascaramento `senha = [PROTEGIDO]` no `toString()` dos DTOs.
2. **Login Anti-Enumeração e Anti-Timing Attack:** Mensagem única `401 Credenciais Inválidas` e execução de `passwordEncoder.matches` contra hash fictício de custo 12 mesmo quando o e-mail não existe.
3. **Autenticação JWT Stateless (`HMAC-SHA256`):** Verificação *Fail-Fast* exigindo `JWT_SEGREDO` com no mínimo 32 bytes na inicialização.
4. **Revogação Instantânea de Conta Suspensa:** O `FiltroAutenticacaoJwt` consulta o usuário e aplica `.filter(Usuario::isAtivo)` em toda requisição — ao suspender uma conta, mesmo tokens JWT ainda não expirados param de funcionar no mesmo milissegundo.
5. **Prevenção de IDOR e Mass Assignment:**
   - Cadastro público força sempre `PapelUsuario.LEITOR`.
   - Rotas pessoais (`/meuPerfil`, `/leitura`, `/bibliotecas`, `/notificacoes`) extraem a identidade exclusivamente de `@AuthenticationPrincipal Usuario`.
   - Notificações alheias retornam `404 Not Found` (em vez de `403`) para não confirmar a existência de `UUID`s de terceiros.
6. **Anti-XSS, Forense e Anti-DoS:**
   - Sanitização `HtmlUtils.htmlEscape` em comentários + histórico imutável de edições + *Soft Delete* (`deletado = true`).
   - Limite global `spring.data.web.pageable.max-page-size=50`.
   - Tratamento global RFC 9457 (`TratadorGlobalDeExcecoes`), ocultando *stack traces* em erros `500`.

### 3.2. Matriz de Papéis Globais (`PapelUsuario`) e Apoiador
- **Visitante (Não autenticado):** Visualiza apenas o catálogo público de obras ativas (`GET /api/v1/catalogo/obras/**`). **Jamais** acessa capítulos ou páginas.
- **`LEITOR` *(padrão no cadastro)*:** Lê capítulos/páginas, gerencia perfil, progresso/histórico (`leitura`), estante/favoritos (`biblioteca`), comentários/notas próprios (`comentarios`), notificações (`notificacoes`) e pode criar/participar de **Scans**.
- **`UPLOADER` *(oficial da plataforma)*:** Tudo do `LEITOR` + cadastra obras novas oficiais da plataforma, define gêneros existentes, envia capas e publica capítulos/páginas **exclusivamente em obras pertencentes à plataforma Yomira** (sem custódia de Scan ativa). **Não** pode publicar capítulos/páginas em obras sob posse de Scans (salvo se for membro convidado daquela Scan), **não** altera metadados de obras já existentes e **não** cria gêneros novos.
- **`MODERADOR` *(global)*:** Modera comentários (vê histórico de edições e itens em *soft delete*), cria gêneros na taxonomia, edita metadados de obras, suspende/reativa contas `LEITOR` e `UPLOADER` (**exigindo motivo obrigatório**). Não gerencia outros `MODERADOR`es/`ADMINISTRADOR`es, não altera papéis globais e não acessa trilha de auditoria administrativa.
- **`ADMINISTRADOR` *(global)*:** Autoridade máxima. Gerencia papéis globais, concede/revoga período de apoio, suspende/reativa contas (**podendo banir sem informar motivo**), consulta a trilha de auditoria imutável e controla os **4 Modos de Operação da Plataforma**.
- **Apoiador / Assinante (*Entitlement Temporal*):** Modelado via coluna `apoiador_ate TIMESTAMPTZ` em `usuarios` (**desacoplado** de `PapelUsuario`), coexistindo com qualquer papel e expirando automaticamente quando `apoiador_ate <= Instant.now()`.

### 3.3. Os 4 Modos Globais de Operação da Plataforma (`ModoOperacaoPlataforma`)
Gerenciados exclusivamente pelo `ADMINISTRADOR` na tabela Singleton `configuracao_plataforma` (`CHECK (id = 1)`) e aplicados em tempo real pelo `FiltroModoPlataforma` (executado determinísticamente **após** o `FiltroAutenticacaoJwt`):

| Modo | Quem Acessa a Plataforma | Observações de Segurança |
| :--- | :--- | :--- |
| **`LIVRE`** | Todos (conforme regras normais de cada rota) | Modo padrão de operação. |
| **`RESTRITO`** | Usuários com **apoio ativo** (`isApoiadorAte()`) + Equipe global (`UPLOADER`, `MODERADOR`, `ADMINISTRADOR`) | Visitantes e leitores comuns sem apoio ativo recebem `403`. |
| **`SUPER_RESTRITO`** | Apenas `UPLOADER`, `MODERADOR` e `ADMINISTRADOR` **globais** | Bloqueia visitantes, leitores, apoiadores comuns **e lideranças de Scans comunitárias**. |
| **`HIPER_RESTRITO`** | Apenas `MODERADOR` e `ADMINISTRADOR` **globais** | Exclui inclusive `UPLOADER` global (*Lockdown crítico*). |

> **Prevenção de *Deadlock Operacional*:** Mesmo em `HIPER_RESTRITO`, as rotas `GET /actuator/health` e `POST /api/v1/identidade/usuario/login` permanecem abertas para que Administradores e Moderadores sempre consigam autenticar e renovar seus tokens JWT para destravar a plataforma.

### 3.4. Proteção Anti-Scraping, Anti-Clonagem de Catálogo e Defesa contra Scripts Diretos
A arquitetura assume que atacantes usarão tanto **extensões de navegador** (rodando no IP residencial e sessão real do usuário) quanto **scripts diretos contra a API** (`curl`/Python/Playwright, que ignoram CORS e falsificam cabeçalhos). Portanto, a proteção nunca confia no cliente — ela impõe travas matemáticas e de rede no servidor:

1. **IDs `UUID` v4 + Rotas Públicas por `slug` *(já implementado)*:** Impede enumeração sequencial (`for id in 1..N`) contra obras, capítulos e usuários.
2. **Teto de Paginação Profunda (*Deep Pagination Cap*) + Busca Mínima de 3 Caracteres *(planejado para Hardening do Catálogo)*:**
   - Bloqueio de `page > 20` nas listagens públicas (impedindo varredura integral da tabela `obras` e protegendo o PostgreSQL contra `OFFSET` pesado).
   - Exigência de **no mínimo 3 caracteres** no filtro textual `titulo` (`termoBusca.trim().length() >= 3`), impedindo que scripts contornem o teto de paginação buscando vogais isoladas (`?titulo=a`, `e`, `i`, `o`, `u`).
3. **Minimização de Dados (*Summary DTO* vs *Detail DTO*):**
   - A grade do catálogo (`GET /obras`) deverá retornar apenas dados essenciais do card (`titulo`, `slug`, `urlCapa`, `tipo`), exigindo chamada individual (`GET /obras/{slug}`) para obter sinopse e ficha completa.
4. **Rate Limiting em Dupla Janela (*Burst + Low-and-Slow*) via Redis:**
   - **Janela Curta (Anti-Rajada):** Limita picos por segundo por IP (rotas públicas) e por `usuarioId` (rotas autenticadas).
   - **Janela Longa (Anti-Clonagem Lenta):** Cota horária estrita de listagens/detalhes, barrando scrapers que aguardam segundos entre chamadas com `429 Too Many Requests` antes de atingir o PostgreSQL.
5. **Detector de Velocidade Sobre-Humana em Capítulos (*Velocity Check*):**
   - Como visitantes são bloqueados em `/api/v1/capitulos/**`, toda leitura de capítulo possui `usuarioId` autenticado. Requisições em velocidade incompatível com leitura humana (ex: abrir dezenas de capítulos em segundos) acionam bloqueio `429` e alerta/suspensão preventiva para moderação.
6. **Isolamento de Rede, WAF e Mídia Efêmera (Produção):**
   - A porta `8080` do Spring Boot **jamais** fica exposta diretamente na internet pública; tráfego passa exclusivamente por Proxy Reverso/WAF com *mTLS* (*Authenticated Origin Pulls* + filtragem TLS/JA4) e/ou camada BFF em rede privada interna.
   - Cache Redis nas páginas iniciais da vitrine pública, CORS restrito apenas ao domínio oficial do Yomira e proteção contra *Image/Pixel Bombs* (validação de dimensões máximas na decodificação além dos *Magic Bytes*).
7. **Defesa contra *Scrapers-as-a-Service* de IA (`r.jina.ai`, Firecrawl, Crawl4AI, Headless Cloud):**
   - **Barreira de Autenticação nos Capítulos:** Crawlers em nuvem sem sessão válida batem no *Deny-by-Default* e recebem apenas `403`/tela de login, sem acesso a rotas internas de capítulos.
   - **URLs Pré-Assinadas Vinculadas ao IP (*IP-Bound Signed URLs*) + Expiração de 2–5 min:** Mesmo que um atacante injete seu próprio token/cookie no Jina AI (cujos servidores rodam em IPs de Data Center AWS/GCP), a URL da imagem gerada fica amarrada ao IP/sub-rede do solicitante e expira em minutos — tornando o endereço extraído inútil na máquina do atacante (`403 Invalid Signature`).
   - **Renderização do Leitor em `<canvas>` (Fase H2):** Em vez de expor `<img src="https://...">` no DOM HTML (que conversores HTML→Markdown como Jina AI extraem facilmente), o leitor busca os bytes autenticados via `fetch` e desenha em `<canvas>`, ocultando URLs de mídia da árvore DOM.
   - **Bloqueio de Crawlers de IA e ASNs de Data Center:** `robots.txt` bloqueando explicitamente `JinaBot`, `FirecrawlAgent`, `GPTBot`, `CCBot` e `PerplexityBot` + regra de WAF bloqueando/restringindo severamente requisições vindas de ASNs de nuvem/data centers (AWS, GCP, Hetzner, DigitalOcean).

---

## 4. O que Já Está Implementado e Testado (Fases 0 a 11 — 33 Testes Verdes)

### 4.1. Histórico de Migrações Flyway (`V1` a `V11`)
- **`V1__init_schemas.sql`:** Extensão `pgcrypto` e validação inicial do pipeline Flyway.
- **`V2__criar_tabela_do_usuario.sql`:** Tabela `usuarios` (`uk_usuarios_email`, `chk_usuarios_papel`).
- **`V3__criar_tabela_de_obras.sql`:** Tabela `obras` (`uk_obras_slug`, `chk_obras_tipo`, `chk_obras_status`, `idx_obras_titulo`).
- **`V4__criar_tabelas_generos_e_obras_generos.sql`:** Taxonomia dinâmica curada (`generos` + `obras_generos`).
- **`V5__criar_tabelas_capitulos_e_paginas.sql`:** Tabelas `capitulos` (`NUMERIC(6,2)`) e `paginas_capitulo` (`@ElementCollection` ordenado).
- **`V6__criar_tabela_progresso_leitura.sql`:** Tabela `progresso_leitura` com `UNIQUE (usuario_id, obra_id)` para *Upsert*.
- **`V7__criar_tabela_item_biblioteca.sql`:** Tabela `itens_biblioteca` unificando `status` (`LENDO`, `PLANEJO_LER`, `CONCLUIDO`, `PAUSADO`, `ABANDONADO`) + `favorito`.
- **`V8__criar_tabrla_comentarios.sql`:** Tabelas `comentarios` (nota `1..5`, `deletado`) e `historico_edicoes_comentario`.
- **`V9__criar_tabela_notificacoes.sql`:** Tabela `notificacoes` (`NOVO_CAPITULO`, `MODERACAO`, `SISTEMA`) e índice composto por usuário/leitura/data.
- **`V10__criar_estrutura_administrativa_e_modo_plataforma.sql`:** Coluna `apoiador_ate` em `usuarios`, tabela singleton `configuracao_plataforma` e trilha forense *append-only* `logs_auditoria_admin`.
- **`V11__blindagem_auditoria_e_indices.sql`:** Trigger `trg_logs_auditoria_admin_imutavel` (`BEFORE UPDATE OR DELETE ON logs_auditoria_admin`) e índices em FKs (`idx_biblioteca_obra_id`, `idx_progresso_obra_id`, `idx_comentarios_usuario_id`).

### 4.2. Resumo dos 9 Módulos Concluídos
1. **`compartilhado`:** `EntidadeBase` (`UUID`, auditoria UTC `Instant`, `@Version`), `ConfiguracaoAuditoriaJPA`, `TratadorGlobalDeExcecoes` e `ConfiguracaoDeSeguranca`.
2. **`identidade`:** Cadastro (`POST /api/v1/identidade/usuario`), Login JWT (`POST /login`), Perfil anti-IDOR (`GET /meuPerfil`) e contratos administrativos encapsulados em `UsuarioServico`.
3. **`catalogo`:** CRUD/listagem paginada de Obras (`/api/v1/catalogo/obras`), sanitização Unicode `NFKD` de slugs, gêneros dinâmicos (`/generos`) e upload binário de capa (`PATCH /{id}/capa`).
4. **`capitulo`:** Cadastro de capítulos decimais e upload multiparte ordenado de páginas (`/api/v1/capitulos/**`), bloqueando visitantes e disparando notificações automáticas.
5. **`leitura`:** Marcação de página *Upsert* (`PUT /api/v1/leitura/progresso`), conclusão automática na última página e histórico ordenado (`/historico`).
6. **`biblioteca`:** Gestão da estante pessoal e favoritos (`/api/v1/bibliotecas`), expondo listagem de seguidores ativos (excluindo `ABANDONADO`) para o módulo de notificações.
7. **`comentarios`:** Criação, edição parcial empilhando histórico, *soft delete* e listagem sensível ao papel (pública vs forense para moderação) em `/api/v1/comentarios`.
8. **`notificacoes`:** Disparo em lote `saveAll` para seguidores da obra, enriquecimento dinâmico com `tituloObra`, `slugObra` e `urlCapa` em query única `WHERE id IN (?)` (*Zero N+1* e sem *Data Staleness*), contador de não lidas e leitura individual/em lote (`/api/v1/notificacoes`).
9. **`administracao`:** Painel administrativo (`/api/v1/administracao`) com proteção *anti-lockout*, hierarquia `MODERADOR` vs `ADMINISTRADOR`, motivo contextual, concessão de apoio, controle dos 4 modos da plataforma e auditoria imutável.

---

## 5. Planejamento em Andamento — Fase 12: Sistema de Scans (`com.yomira.scan`)

### 5.1. Decisões de Produto e Arquitetura Já Fechadas
1. **Criação Livre e Publicação Imediata:**
   - Qualquer `LEITOR` ativo pode criar uma Scan e já cadastrar obras e publicar capítulos em nome dela imediatamente (sem fila prévia de aprovação), mantendo seu papel global `PapelUsuario.LEITOR`.
2. **Papéis Internos da Scan (`PapelNaScan`) e Convites:**
   - Papéis locais: **`LIDER`**, **`MODERADOR`** (da Scan) e **`UPLOADER`** (da Scan).
   - Entrada de novos membros ocorre **exclusivamente por convite** enviado à conta do usuário (gerando notificação no sininho) e mediante aceite explícito.
3. **Co-liderança Permitida + Limite de 1 Liderança por Usuário:**
   - Uma mesma Scan **pode ter 2 ou mais `LIDER`es** simultâneos (co-liderança).
   - Porém, cada usuário só pode ser `LIDER` de **no máximo 1 Scan ativa** por vez (`UNIQUE (usuario_id) WHERE papel = 'LIDER'`), podendo participar livremente como `MODERADOR` ou `UPLOADER` em quantas outras Scans desejar.
   - *Invariante de Segurança:* Uma Scan ativa nunca pode ficar com `0` líderes.
4. **Anuência Obrigatória para Atividades Vitais:**
   - Atividades vitais da Scan — como **transferência de uma Obra para outra Scan** ou **encerramento da Scan** — exigem **anuência** das lideranças da Scan antes de se concretizarem (quando houver apenas 1 líder, a anuência dele próprio já satisfaz a condição; quando houver co-líderes, aguarda a anuência).
   - Na transferência de obra da Scan A para a Scan B, além da anuência da Scan A, exige-se o **aceite da Scan B** (evitando despejo não solicitado de obras).
5. **Parcerias entre Scans (*Joints*) e Isolamento Estrito de Custódia na Publicação:**
   - Duas ou mais Scans podem atuar em **parceria (*Joint*)** na tradução de uma mesma Obra (modelado via tabela associativa `obras_scans`, evitando duplicar a mesma obra no catálogo).
   - **Isolamento Estrito de Publicação (Plataforma vs. Scan):**
     - **Obra em posse de Scan** *(possui Scan `TITULAR` ativa em `obras_scans`)*: Somente membros autorizados (`LIDER`, `MODERADOR`, `UPLOADER` local) da Scan **`TITULAR`** ou de suas Scans **`PARCEIRA`s** podem publicar capítulos e enviar páginas. O `UPLOADER` global da plataforma (e demais papéis globais que não sejam membros da Scan detentora) recebe `403 Forbidden` ao tentar publicar capítulos/páginas nessa obra.
     - **Obra pertencente à Plataforma Yomira** *(sem Scan `TITULAR` em `obras_scans` — criada oficialmente pela plataforma ou recolhida à guarda do Yomira)*: Somente a equipe global da plataforma (`UPLOADER`, `MODERADOR` e `ADMINISTRADOR` globais) pode publicar capítulos e enviar páginas.
6. **Proteção Anti-Sabotagem (*Anti-Nuke*) e Tag de Obra Desativada:**
   - **Somente a Moderação Global da Yomira** (`MODERADOR` e `ADMINISTRADOR` globais) pode **remover definitivamente** capítulos ou obras.
   - A liderança/moderação da Scan pode apenas **desativar a obra** (`ativa = false`):
     - Para visitantes e leitores comuns, a obra desativada fica oculta no catálogo público.
     - Para a **Moderação Global**, a obra desativada continua visível e traz uma **tag explícita de status (`OBRA_DESATIVADA`)** no DTO para o Frontend exibir o aviso visual na interface.
7. **Destino das Obras de Scans Banidas (Guarda do Yomira + Adoção Moderada):**
   - Quando uma Scan é **banida** pela Moderação Global, as obras sob responsabilidade exclusiva dela são **transferidas automaticamente para a guarda do Yomira**, ficando disponíveis para serem assumidas/adotadas por qualquer outra Scan ativa **mediante autorização da Moderação Global**.
8. **Isolamento nos Modos de Proteção da Plataforma:**
   - Os modos `SUPER_RESTRITO` e `HIPER_RESTRITO` destinam-se exclusivamente à proteção operacional da plataforma pela equipe global; portanto, **lideranças e membros de Scans comunitárias não entram** nesses modos.

### 5.2. Diretrizes Técnicas de Engenharia para Scans (`V12` e Serviços)
- **Estruturas Conceituais Previstas:** `scans`, `membros_scans`, `convites_scans`, `obras_scans`, `aprovacoes_scan` (máquina de estados explícita: `PENDENTE`, `APROVADA`, `REJEITADA`, `CANCELADA`, `EXPIRADA`) e `historico_scan` (trilha de auditoria interna da Scan).
- **Prevenção de Dependência Circular (*DAG*):** Grafo unidirecional (`capitulo → catalogo → scan → identidade`) combinado com Eventos de Domínio Transacionais (`ApplicationEventPublisher`) quando uma Scan for banida/encerrada para transferir obras exclusivas à custódia do Yomira sem acoplamento cíclico.
- **Controle de Concorrência na Invariante do Último Líder:** Como um índice parcial não impede cair para `0` líderes sob requisições simultâneas, remoções/saídas de liderança e aprovações vitais usarão **Lock Pessimista (`SELECT ... FOR UPDATE` / `PESSIMISTIC_WRITE`)** na linha da Scan.
- **Proteção contra *Deadlock* de Co-líder Suspenso:** O cálculo de quórum de anuência considera apenas líderes com conta global ativa (`usuario.isAtivo() == true`); caso todos os líderes fiquem pessoalmente suspensos, a Moderação Global pode intervir.
- **Rastreabilidade Forense por Pessoa Física:** Todo capítulo publicado por Scan ou parceria grava obrigatoriamente `enviado_por_usuario_id` (identificando o indivíduo responsável pelo upload).
- **Evolução de Notificações:** Inclusão dos tipos `'CONVITE_SCAN'` e `'GOVERNANCA_SCAN'` na `CHECK constraint` de `notificacoes`.

### 5.3. Decisões de Produto Confirmadas pelo Noedson para a Migração `V12` (Pronto para Codificar)
1. **Quórum da Anuência entre Co-Líderes (Maioria Qualificada de `2/3`):**
   - Operações vitais da Scan (**transferência de obra** ou **encerramento voluntário da Scan**) exigem aprovação de **pelo menos `2/3` (dois terços) dos líderes ativos** (`usuario.isAtivo() == true`) da Scan, arredondado para cima: `quorumMinimo = ceil((totalLideresAtivos * 2.0) / 3.0)` — ou, em aritmética inteira exata no Java, `(totalLideresAtivos * 2 + 2) / 3`.
   - *Exemplos práticos da fórmula:*
     - `1` líder ativo → precisa de `1` aprovação (a própria criação da operação já a aprova instantaneamente).
     - `2` líderes ativos → precisa de `2` aprovações (`ceil(4/3) = 2`).
     - `3` líderes ativos → precisa de `2` aprovações (`2/3`).
     - `4` líderes ativos → precisa de `3` aprovações (`ceil(8/3) = 3`).
2. **Titularidade em Parcerias (*Joints* — `TITULAR` + `PARCEIRA`):**
   - Na tabela `obras_scans`, toda obra vinculada a Scan possui **no máximo 1 Scan `TITULAR`** (`UNIQUE (obra_id) WHERE tipo_vinculo = 'TITULAR'`) — detentora da custódia, responsável por iniciar transferências, desativar a obra ou convidar/remover Scans **`PARCEIRA`s**.
   - Pode haver **0 ou mais Scans `PARCEIRA`s** na mesma obra, cujos membros autorizados (`LIDER`, `MODERADOR`, `UPLOADER`) também podem publicar capítulos naquela obra em conjunto.
3. **Saída ou Suspensão de Líder e Invariante do Último Líder:**
   - Uma Scan ativa nunca pode cair para `0` líderes ativos (protegida com `SELECT ... FOR UPDATE` / `PESSIMISTIC_WRITE` na linha da `Scan`); o último líder ativo deve promover outro membro antes de sair ou encerrar a Scan.
   - Se um líder sair ou for suspenso globalmente, o quórum de aprovações pendentes é reavaliado apenas sobre os líderes com conta global ativa.
4. **Encerramento Voluntário ou Banimento da Scan:**
   - Cancela convites pendentes, encerra vínculos de parceria (`PARCEIRA`) e transfere obras onde a Scan era `TITULAR` para a guarda do Yomira (`disponivel_adocao = true`), mantendo todos os capítulos existentes intactos e legíveis.
5. **Estratégia de Object Storage (Pós-Scans):**
   - Para desenvolvimento local sem custo de cartão: container **MinIO** (100% compatível com a API AWS S3, rodando no nosso `docker-compose.yml` com custo zero) e, para deploy na nuvem, **Cloudflare R2** (10 GB gratuitos/mês e **zero taxa de tráfego/egress**, ideal para leitor de mangás com alto consumo de banda de imagens).

---

## 6. Roadmap Estratégico por Prioridade (Retomada em 4 Dias → Lançamento Público)

- **P0.1 — Micro-Etapa de Aquecimento Pré-`V12` (Próxima Sessão — ~30 min):**
  1. Criar `DadosCapituloResumoResposta` em `CapituloServico.listarPorObra` (eliminando N+1 e exposição de todas as páginas na listagem da obra) e ocultar capítulos vazios (`0` páginas) para leitores comuns.
  2. Migrar `@WithMockUser` para `Usuario` real autenticado em `ObraControllerTests` e `CapituloControllerTests` (preparando para `@AuthenticationPrincipal Usuario`).
  3. Corrigir filtros combinados (`titulo` + `genero` em `ObraServico.listar`; `status` + `apenasFavorito` em `BibliotecaServico.listarMinhaBiblioteca`), bloquear progresso em capítulos com `0` páginas (`LeituraServico`), tratar `HandlerMethodValidationException` (`400`) e definir `multipart.max-file-size=5MB` / `max-request-size=250MB` em `application.properties`.
- **P0.2 — Núcleo de Scans e Governança de Catálogo (`V12` — `com.yomira.scan`):** Modelar e validar `V12`, implementar ciclo de vida/membros/convites, co-liderança com `PESSIMISTIC_WRITE`, quórum `2/3` (`(totalLideresAtivos * 2 + 2) / 3`), parcerias `TITULAR` + `PARCEIRA`, autoria física (`criado_por_usuario_id` / `enviado_por_usuario_id`), desativação `OBRA_DESATIVADA`, custódia do Yomira e exclusão definitiva exclusiva da Moderação Global + bateria de testes (incluindo teste de fronteira em 3 atos do **`UPLOADER` global vs. Obra de Scan**: `403` sem vínculo → recebe convite/`CONVITE_SCAN` e continua `403` enquanto `PENDENTE` → `201` somente após aceitar o convite da Scan).
- **P1 — Contratos OpenAPI, Histórico de Capítulos Lidos (Padrão Netflix VHS), Frontend Web e Infraestrutura de Produção:**
  - **Histórico Desduplicado de Capítulos Lidos & Visão Administrativa (*Padrão Netflix Viewing History*):**
    - **Domínio (`leitura` consultado por `administracao`):** Tabela enxuta `historico_capitulos_lidos` com constraint **`UNIQUE (usuario_id, capitulo_id)`** (sem poluir a trilha forense imutável `logs_auditoria_admin` e sem FKs bloqueantes), armazenando `usuario_id`, `obra_id`, `capitulo_id`, `primeira_leitura_em`, `ultima_leitura_em`, `quantidade_leituras` (contador `INT` incrementado via *Upsert*) e `concluido`.
    - **Desacoplamento e Alta Performance (*Fire-and-Forget*):** Registro disparado via Evento de Domínio (`ApplicationEventPublisher`) fora do caminho crítico de entrega das páginas, combinado com *debounce* no Frontend e amortecimento/detecção de velocidade (*Velocity Check*) no Redis (`yomira-redis`).
    - **Duplo Benefício (Leitor + Administração):** Permite ao leitor visualizar quais capítulos de uma obra já foram lidos (marcador de capítulo visitado/concluído) e expõe à Administração (`GET /api/v1/administracao/usuarios/{id}/leituras`) a consulta paginada de quais obras e capítulos cada usuário acessou, quando e quantas vezes, sem explosão de linhas no PostgreSQL e pronta para extração futura caso necessário.
  - Documentação OpenAPI estável e matriz de permissões.
  - **Frontend Web do Yomira** (Área pública → Leitor → Área das Scans → Administração), **proibindo armazenar JWT em `localStorage`** (uso de sessão em memória + cookie `HttpOnly / Secure / SameSite`).
  - **Object Storage Real (S3 / Cloudflare R2 / MinIO)** com CDN, URLs pré-assinadas efêmeras e validação de dimensões contra *Image Bombs*.
  - Backups automatizados do PostgreSQL (com teste real de restauração), logs estruturados, adequação à LGPD e fluxo de denúncia/direitos autorais (DMCA).
- **P2 — Escala e Otimização Contínua (`yomira-redis`):**
  - Rate Limiting distribuído em dupla janela + Detector de Velocidade em capítulos via Redis.
  - Cache auxiliar de vitrines e do `ModoOperacaoPlataforma` + *Refresh Token* rotativo com detecção de reuso.
  - Notificações assíncronas (*Transactional Outbox*) conforme demanda real medida.
