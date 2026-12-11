# Registro Vivo de Progresso — Yomira (`LEARNING_PROGRESS.md`)

> **Arquivo enxuto para economia de tokens.** Todo o histórico detalhado das Fases `0` a `11.6` está preservado integralmente em `docs/historico/LEARNING_ARCHIVE.md`.

---

## 📌 Status Atual do Projeto
- **Backend (`yomira-backend/`):** Migrações `V1`–`V13` ativas; **9 módulos base + Garage S3 (`v1.1.0`, `compression_level = "none"`) + Redis (Cache & Rate Limit) + Substituição Moderada de Páginas + Desativação/Reativação Auditada e Exclusão Definitiva de Obras (`V13`)** implementados e validados (`.\mvnw.cmd test` 37/37 verde + Stress Test k6 `1.000 VUs` com `0,00%` erro).
- **Frontend (`yomira-frontend/`):** Fundação BFF (`HttpOnly`), `/entrar`, Home (`/`), Catálogo completo (`/catalogo` com busca `>= 3` chars, filtro `#generos`, paginação `<= 20`, interruptor liga/desliga e atalho `✦ Gerenciar obra`), Menu Suspenso por Autoridade (`MenuUsuario.tsx` na `BarraNavegacao`), Detalhes por `UUID` (`/obras/[id]`), Leitor Anti-Scraping em `<canvas>` (`/ler/[capituloId]`) e Área de Publicação/Moderação unificada (`/uploader`, `/uploader/capitulos`, `/uploader/obras` e `/uploader/paginas`) concluídos (`tsc --noEmit` zerado).

## 🎯 Próxima Tarefa Definida pelo Noedson (Em Ordem de Execução)
0. **Retomar amanhã — Medição do Upload em Massa:** Resultado atual: ~14s por requisição com 3 capítulos simultâneos (~4,7s efetivos por capítulo, ~6x mais rápido que antes). Instrumentar tempos no `route.ts` (`POST` criação vs `PUT` páginas) e em `CapituloServico.enviarLotePaginasParalelo` (preparação em memória vs envio S3) para descobrir se o gargalo é o disco do MinIO/WSL2 ou o salto extra pelo Next.js. Verificar também `docker stats` durante um lote (suspeita de falta de RAM ter derrubado o Docker).
1. **Passo 2 — Testes de Desativação/Reativação + Exclusão Definitiva (`DELETE /obras/{id}` — exclusivo `ADMINISTRADOR`):**
   - Adicionar testes de integração para `PATCH /desativar` e `PATCH /reativar`; implementar exclusão definitiva exclusiva para `ADMINISTRADOR` (trilha `EXCLUSAO_OBRA` em `logs_auditoria_admin` + remoção de mídias no MinIO) e controles correspondentes em `/uploader/obras` (com pré-seleção via `?obraId=` já pronta).
2. **Demais Frentes Futuras:** Minha Biblioteca (`/biblioteca`), Comentários na obra, Painéis `/moderacao` e `/administracao`, e Fase de Scans (`docs/specs/SPEC_SCANS_V13.md`).

---

## 📅 Últimas Sessões Registradas

### 2026-12-06 — Portal `/moderacao` + Exclusão Definitiva de Obra (`DELETE /obras/{id}` exclusivo `ADMINISTRADOR`)
- **Backend (`ConfiguracaoDeSeguranca`, `ArmazenamentoObjeto`, `EventoObraExcluida`, `ObraServico`, `ObraController`, `CapituloServico`, `ObraControllerTests`):** Implementado `DELETE /api/v1/catalogo/obras/{id}` restrito a `ADMINISTRADOR` (`204 No Content`), com trilha forense `EXCLUSAO_OBRA` em `logs_auditoria_admin`, cascata PostgreSQL (`ON DELETE CASCADE`) e limpeza de capa + páginas no MinIO desacoplada via `EventoObraExcluida` + `TransactionSynchronization.afterCommit()` (preservando o DAG acíclico). Validado em `ObraControllerTests` (`36/36` verde).
- **Frontend (`CatalogoVitrine.tsx`, `/catalogo`, `/moderacao/*`, `/uploader/*`):** Extraído componente compartilhado `CatalogoVitrine` deixando `/catalogo` como vitrine pública limpa e criando o portal `/moderacao` (`/moderacao/gerenciar-catalogo` com botões de ação nos cantos da capa, `/moderacao/obras` e `/moderacao/paginas` com `?obraId=`).

### 2026-12-04 — Publicação em Massa de Capítulos (`/uploader/massa` + Notificação Consolidada + Hotfix & Tuning Paralelo)
- **Backend (`NotificacoesServico`, `DadosNotificacaoLoteCapitulos`, `CapituloServico`, `CapituloController`, `Capitulo`, `CapituloRepositorio`, `ArmazenamentoObjeto`, `application.properties`):** Adicionado `?notificar=true|false` em `PUT /api/v1/capitulos/{id}/paginas` e `POST /api/v1/capitulos/obras/{obraId}/notificar-lotes` (`UPLOADER+`) disparando **1 única notificação consolidada** por seguidor (`Cap. X ao Y`). Corrigida persistência em `enviarPaginas(..., false)` e implementada retomada idempotente em `cadastrar(...)` para capítulos vazios (`0` páginas). Aplicado tuning de alta performance: cache `ConcurrentHashMap` de `HeadBucket` no S3, `spring.servlet.multipart.file-size-threshold=5MB` em RAM, validação *fail-fast* em memória com leitura única de bytes e upload paralelo ao S3 via Java 21 Virtual Threads (`Semaphore(10)` + compensação de objetos órfãos). Validado em `NotificacoesControllerTests` (`35/35` verde).
- **Frontend (`/uploader/massa` + `/api/uploader/route.ts` + `acoesUploader.ts` + `.env.local`):** Nova aba **Publicação em Massa** com entrada híbrida (`webkitdirectory` + manual), validação de pós-condição (`paginas.length > 0`), Route Handler BFF dedicado (`POST /api/uploader`) eliminando serialização sequencial de Server Actions, *worker pool* de `3` capítulos simultâneos no cliente e loopback IPv4 (`127.0.0.1`) eliminando fallback IPv6 no Windows (`tsc --noEmit` zerado).

### 2026-12-03 (Noite) — Página do Catálogo (`/catalogo`), Interruptor Liga/Desliga e Menu Suspenso de Autoridade
- **BFF & Visibilidade (`catalogoApi.ts`, `/obras/[id]`, `/uploader/obras`):** Adicionado `ativa: boolean` em `ObraResumo`, repasse opcional de `tokenJwt` para `MODERADOR+` enxergar obras desativadas e pré-seleção via `?obraId=` no `FormularioAlterarObra.tsx`.
- **Menu Suspenso por Papel (`MenuUsuario.tsx` + `BarraNavegacao.tsx`):** Dropdown acessível no avatar (`Escape` + clique fora) exibindo identidade, badge de papel (`Leitor`/`Publicador`/`Moderador`/`Administrador`), acessos progressivos de autoridade (`/uploader`, `/uploader/obras`, `/administracao`) e logout seguro.
- **Catálogo Editorial (`/catalogo/page.tsx` + `InterruptorVisibilidadeDeObra.tsx`):** Busca textual (`>= 3` chars), pílulas `#generos`, teto de paginação (`0 <= page <= 20`), botão liga/desliga no canto superior esquerdo (direto para `ADMINISTRADOR` e com popover de motivo obrigatório para `MODERADOR` via `acaoAlternarVisibilidadeDeObra`) e atalho `✦ Gerenciar obra`.

### 2026-12-03 — Desativação/Reativação Auditada de Obras (`V13`) e Eventos Transacionais
- **Backend (`V13__adicionar_desativacao_obra.sql`):** Adicionada coluna `ativa BOOLEAN NOT NULL DEFAULT TRUE` + índice em `obras` e ações `DESATIVACAO_OBRA`, `REATIVACAO_OBRA` e `EXCLUSAO_OBRA` na constraint de `logs_auditoria_admin`.
- **Arquitetura DAG (`EventoAuditoriaModeracao`):** Quebrada dependência circular indireta (`administracao -> notificacoes -> biblioteca -> catalogo -> administracao`) usando `ApplicationEventPublisher` + `@EventListener` síncrono transacional em `AdministracaoServico`.
- **Segurança & Visibilidade:** Rotas `PATCH /api/v1/catalogo/obras/{id}/desativar` e `/reativar` (`MODERADOR` motivo obrigatório, `ADMINISTRADOR` opcional); obras desativadas ocultas (`404`) em catálogo, capítulos e progresso de leitura para visitante/`LEITOR`/`UPLOADER` e visíveis com `ativa: false` para `MODERADOR+`; chave do cache Redis `obras-por-slug` segmentada por visibilidade.
- **Engenharia de Contexto:** Histórico Fases 0–11 movido para `docs/historico/LEARNING_ARCHIVE.md` e specs extraídas para `docs/specs/SPEC_SCANS_V13.md` e `docs/specs/SPEC_FRONTEND_DESIGN.md` (-91% de peso inicial) + `SHOW_SQL:false` por padrão.
- **Backend Test:** Ajustado `AdministracaoControllerTests` para validar as 3 ações mais recentes (`content[0..2]`) sem depender de banco zerado.
- **Frontend (`/uploader/obras`):** Criada tela exclusiva para `MODERADOR` e `ADMINISTRADOR` (`FormularioAlterarObra.tsx` + `acaoAlterarObra` + `listarGenerosPublicos`) editando metadados (`PUT /obras/{id}`) e gêneros (`PUT /obras/{id}/generos`).

### 2026-12-02 — Redis/Cache, Bucket Policy S3, Leitor `<canvas>` e Revisão Moderada (`V12`)
- **Backend:** `@EnableCaching` + `@CacheEvict("generos")`, correção de `getRequestURI()` e *fail-open* em `FiltroRatingLimiting`, `PutBucketPolicy` (`s3:GetObject`) automático em `yomira-capas`, segregação `PATCH` (`UPLOADER+` capa vazia) vs `PUT` (`MODERADOR+` substituição) em capas, busca de obra por `UUID` (`GET /obras/id/{id}`) e migração `V12__adicionar_auditoria_substituicao.sql` + rotas `PATCH /{id}/paginas/{ordem}` e `PUT /{id}/paginas/moderacao` auditadas.
- **Frontend:** Nested Layout em `/uploader`, telas `/uploader/capitulos`, `/uploader/capas`, `/obras/[id]`, Leitor `<canvas>` (`/ler/[capituloId]` + Proxy BFF `/api/leitura/...`) e Leitor de Inspeção e Substituição da Moderação (`/uploader/paginas` com `PainelRevisao.tsx`).


---

### ✅ Concluído em 09/12/2026 — Benchmark S3 Real (321 Capítulos) & Migração para Garage S3
- **Benchmark Real (`ArmazenamentoBenchmarkTests.java` + `docs/load-test/executar-benchmark-s3.ps1`):** Executado upload da obra completa real (**321 capítulos, 8.557 páginas `.webp`, 2.944,7 MB**) no mesmo disco (`E:`) via `ArmazenamentoObjeto` (`3` caps simultâneos + Virtual Threads + `Semaphore(12)`):
  - **Garage (`v1.1.0`, Rust):** `184,55 s` (`46,4 pág/s`, `15,96 MB/s`, p95 `4.000 ms`, RAM pico `171,8 MiB`, `0` erros) — **3,1× mais rápido** e **3,4× menos RAM** que o MinIO.
  - **MinIO (Go):** `568,21 s` (`15,1 pág/s`, `5,18 MB/s`, p95 `14.926 ms`, RAM pico `590,5 MiB`, `0` erros).
  - **SeaweedFS (Go all-in-one):** `331,78 s` incompleto com `1.911` erros (`22,3%` falha, RAM pico `758,6 MiB`).
- **Migração & Tuning (`docker-compose.yml`, `infra/garage/garage.toml`, `infra/garage/bootstrap-garage.ps1`, `.env.example`):** Garage adotado como S3 padrão (`yomira-capas` público na `:3902` via `website`, `yomira-capitulos` privado na `:3900`). Com `compression_level = "none"` (evitando recompressão `zstd` em `.webp`), a CPU caiu ~5× (`683%` → `62–144%`), RAM total dos 3 containers caiu para **`~115–131 MB`** e o upload real ponta a ponta no `/uploader/massa` caiu de `~14 s` para **`~4,3 s`** (~`1,4 s` efetivos/capítulo), passando inclusive pelo Cap. 211 (`177` páginas) com `HTTP 200` e `0` erros.
- **Backend (`ConfiguracaoArmazenamento.java`, `ArmazenamentoObjeto.java`, `ObraControllerTests.java`, `NotificacoesControllerTests.java`):** Adicionados `requestChecksumCalculation(WHEN_REQUIRED)` e `responseChecksumValidation(WHEN_REQUIRED)` para compatibilidade AWS SDK v2 com Garage/S3 alternativos; tratamento idempotente de `501` em `PutBucketPolicy`; assertions de `urlCapa` desacoplados do caminho fixo do MinIO (`BUILD SUCCESS`).

---

## 📋 Sessão 07/12/2026 — Concluído & Backlog para Próxima Sessão

### ✅ Concluído em 07/12/2026
- **Backend:**
  - Exposição de `/actuator/metrics` e `/actuator/metrics/**` restrita exclusivamente a `ROLE_ADMINISTRADOR` em `ConfiguracaoDeSeguranca.java` + teste automatizado em `AdministracaoControllerTests.java`.
  - Rate Limit diferenciado por papel em `FiltroRatingLimiting.java` (Visitante por IP `120 req/min`, `LEITOR` por `usuarioId` `120 req/min`, Equipe `UPLOADER`/`MODERADOR`/`ADMINISTRADOR` por `usuarioId` `600 req/min`, executando após `FiltroAutenticacaoJwt`).
  - Backpressure com `Semaphore(12)` em `ArmazenamentoObjeto.salvarPaginaCapitulo` para evitar `Timeout waiting for connection from pool` / `NoHttpResponseException` no S3/MinIO sob Virtual Threads.
- **Frontend:**
  - Área de Administração (`/administracao`) com `MonitorarSistema.tsx` e Route Handler BFF `/api/administracao/metricas` exibindo CPU da Aplicação, CPU do Servidor e Memória JVM com polling a cada 3s.
  - Uploader em Massa (`/uploader/massa`) redesenhado em grade de cards com progresso real por capítulo (`0% → 100%` via `XMLHttpRequest`), edição inline com ícone de lápis, barra de busca + ordenação (`↑↓`) e scroll interno.
  - Lista de Capítulos em `/obras/[id]` com barra de busca, ordenação (`↓↑`) e scroll interno estilizado nas cores do Yomira (`.scroll-yomira` em `globals.css`).

### 🚀 Backlog Prioritário (Próxima Sessão)
1. **Limite de páginas por capítulo (200 → 500) + Janela deslizante no leitor `<canvas>`:**
   - Aumentar `MAXIMO_PAGINAS_POR_CAPITULO` para `500` em `CapituloServico.java` (usando a constante nas mensagens de erro).
   - Implementar descarte de `<canvas>` fora da viewport (janela deslizante) em `PaginaCanvas.tsx` para economizar RAM em capítulos longos (250+ páginas) e quebrar scripts simples de captura no console.
2. **Minha Biblioteca (`/biblioteca`):** Estante pessoal do leitor com status (`LENDO`, `PLANEJO_LER`, `CONCLUIDO`, `PAUSADO`, `ABANDONADO`), favoritos e integração na página da obra.
2. **Sininho de Notificações:** Contador de não lidas na barra de navegação, dropdown/lista de notificações de novos capítulos para seguidores da obra e ação de marcar como lida (individual e em lote).
3. **Nota Média da Obra (0 a 5 estrelas):** Exibição da nota média e avaliações/comentários dos leitores na página da obra.
4. **Histórico de Leitura do Usuário:** Tela/seção listando as obras e últimos capítulos lidos ordenados por `atualizadoEm DESC`.
5. **Sistema de Títulos (Gamificação — `V14`):**
   - Cadastro e concessão de títulos exclusivamente pelo **Administrador** (nome, cor/estilo, ícone).
   - Conectar a seção **Meus títulos** em `/perfil` com botões **Equipar / Desequipar título atual**, exibindo o título equipado como badge abaixo do nome do usuário.

### ✅ Concluído em 08/12/2026
- **Backend (`DadosUsuarioResposta.java`):** Expostos `ativo` e `apoiadorAte` no endpoint `GET /api/v1/identidade/usuario/meuPerfil`.
- **Frontend (`sessao.ts`, `MenuUsuario.tsx`, `/perfil/page.tsx`):** Criada a página **Meu Perfil (`/perfil`)** no estilo *Editorial Cósmico* com `<Suspense>` (compatível com `cacheComponents: true` do Next.js 16), Hero com separação de autoridades (`PapelUsuario` vs `apoiadorAte`), cards de resumo da jornada, seção **Meus títulos** preparada para o Sistema de Títulos e **Detalhes da conta**, além do link no dropdown do avatar (`MenuUsuario`).
- **Frontend (`/obras/[id]`, `AcoesBibliotecaObra.tsx`, `bibliotecaApi.ts`, `acoesBiblioteca.ts`):** Redesign da página de detalhes da obra com **Hero Banner Full-Width** (fundo atmosférico desfocado da capa), tabela editorial de capítulos em `ListarCapituloObra.tsx`, e botões funcionais **`+ Adicionar à biblioteca`** (popover de status, favorito e remover) e **`🔔 Acompanhar`** (atalho de 1 clique).
- **Backend (`V14__adicionar_capitulo_id_notificacao.sql`, `Notificacoes`, `DadosNotificacaoResposta`, `DadosNotificacaoLoteCapitulos`, `NotificacoesServico`, `CapituloServico`):** Adicionada coluna `capitulo_id UUID NULL` (`ON DELETE SET NULL`) em `notificacoes` para redirecionar o clique da notificação direto para `/ler/{capituloId}` (ou para o primeiro capítulo do lote em publicações em massa); `37/37` testes verdes.
- **Frontend (`SinoNotificacoes.tsx`, `BarraNavegacao.tsx`, `notificacoesApi.ts`, `acoesNotificacoes.ts`, `FormularioPublicacaoEmMassa.tsx`):** Adicionado o **sininho de notificações** na barra de navegação com contador de não lidas, dropdown com capa/mensagem limpa/data, redirecionamento direto para `/ler/{capituloId}` e ações de marcar individual ou todas como lidas; corrigido o registro de `numerosPublicados` no upload em massa para disparar a notificação consolidada.
