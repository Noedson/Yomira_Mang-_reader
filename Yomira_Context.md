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
- **`UPLOADER` *(oficial da plataforma)*:** Tudo do `LEITOR` + cadastra obras novas, define gêneros existentes, envia capas e publica capítulos/páginas em nome oficial da Yomira. **Não** altera metadados de obras já existentes nem cria gêneros novos.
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

---

## 4. O que Já Está Implementado e Testado (Fases 0 a 11 — 33 Testes Verdes)

### 4.1. Histórico de Migrações Flyway (`V1` a `V10`)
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
5. **Parcerias entre Scans (*Joints*):**
   - Duas ou mais Scans podem atuar em **parceria (*Joint*)** na tradução de uma mesma Obra (modelado via tabela associativa `obras_scans`, evitando duplicar a mesma obra no catálogo).
6. **Proteção Anti-Sabotagem (*Anti-Nuke*) e Tag de Obra Desativada:**
   - **Somente a Moderação Global da Yomira** (`MODERADOR` e `ADMINISTRADOR` globais) pode **remover definitivamente** capítulos ou obras.
   - A liderança/moderação da Scan pode apenas **desativar a obra** (`ativa = false`):
     - Para visitantes e leitores comuns, a obra desativada fica oculta no catálogo público.
     - Para a **Moderação Global**, a obra desativada continua visível e traz uma **tag explícita de status (`OBRA_DESATIVADA`)** no DTO para o Frontend exibir o aviso visual na interface.
7. **Destino das Obras de Scans Banidas (Guarda do Yomira + Adoção Moderada):**
   - Quando uma Scan é **banida** pela Moderação Global, as obras sob responsabilidade exclusiva dela são **transferidas automaticamente para a guarda do Yomira**, ficando disponíveis para serem assumidas/adotadas por qualquer outra Scan ativa **mediante autorização da Moderação Global**.
8. **Isolamento nos Modos de Proteção da Plataforma:**
   - Os modos `SUPER_RESTRITO` e `HIPER_RESTRITO` destinam-se exclusivamente à proteção operacional da plataforma pela equipe global; portanto, **lideranças e membros de Scans comunitárias não entram** nesses modos.

### 5.2. Micro-definições Restantes antes de Escrever a Migração `V11`
1. **Quórum da Anuência entre Co-Líderes:** Exigir **unanimidade** (todos os `LIDER`es ativos da Scan concordarem) ou **maioria** para aprovar transferência de obra / encerramento da Scan?
2. **Papel nas Parcerias (*Joints*):** Nas obras em parceria (`obras_scans`), diferenciar **Scan `TITULAR`** (dona principal que convida parceiras) + **Scan(s) `PARCEIRA`(s)**, ou tratar todas as Scans vinculadas à obra como co-titulares iguais?
3. *(Qualquer outra regra de negócio adicional que o Noedson queira incluir no escopo de Scans).*

---

## 6. Roadmap Futuro (Pós-Scans)

1. **Redis em Produção (`yomira-redis`):**
   - Cache auxiliar de leitura rápida para o `ModoOperacaoPlataforma` (invalidado imediatamente no `PUT /modo-plataforma`) e vitrines mais acessadas do catálogo.
   - Sistema de **Refresh Token** rotativo com revogação imediata no Redis.
2. **Object Storage Real (S3 / Cloudflare R2 / MinIO):**
   - Substituição dos adaptadores simulados de armazenamento de capas e páginas por integração S3-compatible real, servindo capas via CDN pública e páginas de capítulos via **URLs pré-assinadas de curta duração**.
3. **Frontend Web do Yomira:**
   - Construção da aplicação web moderna consumindo todos os contratos REST, tags de moderação, estante, leitor de páginas, notificações e painéis de Scan/Administração.
