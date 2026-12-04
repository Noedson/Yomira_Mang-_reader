# Especificação Técnica — Frontend Editorial Cósmico (`yomira-frontend/`)

> **Arquivo carregado sob demanda:** Ler apenas quando a tarefa envolver telas, componentes ou BFF do `yomira-frontend/`.

## 1. Stack, Segurança BFF e Design Tokens
- **Stack:** Next.js `16.4.6` (App Router, `cacheComponents: true`) + React `19.3.0` + TypeScript estrito + Tailwind CSS `4.3.3` + `pnpm`.
- **Arquitetura BFF:** `YOMIRA_API_URL=http://localhost:8080` (sem `NEXT_PUBLIC_`, protegido com `import "server-only"` em `clienteServidor.ts`). Sessão JWT guardada exclusivamente em cookie `HttpOnly` + `SameSite=Lax` (`sessao.ts`, zero `localStorage`). `bodySizeLimit: "150mb"` em `next.config.ts`.
- **Identidade Visual (Editorial Cósmico em `globals.css`):**
  - Fundo `#0b0d12` (`bg-fundo`), superfícies `#121620` (`bg-superficie`) / `#191e2a` (`bg-superficie-elevada`), marca violeta `#8b6cff` (`bg-marca` / `text-marca`), acento ciano `#4fd1c5` (`text-acento-ciano`), fontes `Manrope` (UI) e `Fraunces` (`font-editorial`).
  - Referências visuais em `docs/design-referenceseditorial-cosmico/`.

## 2. Rotas e Módulos Já Implementados
- `/` (`src/app/page.tsx`): Home Editorial Cósmico consumindo catálogo real (`catalogoApi.ts`), apontando cards para `/obras/${obra.id}` (`UUID`).
- `/catalogo` (`src/app/catalogo/page.tsx` + `InterruptorVisibilidadeDeObra.tsx`): Acervo filtrável com busca textual (`>= 3` chars), filtro `#generos`, paginação segura (`0 <= page <= 20`), interruptor liga/desliga de visibilidade (`MODERADOR` com popover de motivo obrigatório / `ADMINISTRADOR` direto) e atalho `✦ Gerenciar obra` (`/uploader/obras?obraId=`).
- `BarraNavegacao.tsx` + `MenuUsuario.tsx`: Dropdown suspenso no avatar com identidade, badge de papel e atalhos progressivos de autoridade (`Área do Uploader`, `Painel do Moderador`, `Painel do Administrador`).
- `/entrar` (`FormularioEntrar.tsx` + `acoesAutenticacao.ts`): Login e Cadastro via Server Actions + cookie `HttpOnly`.
- `/obras/[id]` (`src/app/obras/[id]/page.tsx`): Ficha editorial por `UUID` (`GET /api/v1/catalogo/obras/id/{id}`); lista capítulos apenas para autenticados.
- `/ler/[capituloId]` (`page.tsx`, `LeitorCapitulo.tsx`, `PaginaCanvas.tsx` + Proxy `/api/leitura/capitulos/[capituloId]/paginas/[ordem]/route.ts`): Leitor vertical em `<canvas>` (`IntersectionObserver` + `createImageBitmap`) sem expor URLs assinadas do MinIO no DOM, salvando progresso via `acoesLeitura.ts`.
- `/uploader` (Nested Layout `layout.tsx` + `MenuLateralUploader.tsx` + `acoesUploader.ts`):
  - `/uploader`: Cadastrar nova obra + capa inicial.
  - `/uploader/capitulos`: Upload múltiplo de páginas com ordenação numérica natural e reordenação `↑`/`↓`/`✕`.
  - `/uploader/obras` (`FormularioAlterarObra.tsx`): Unifica gestão de obras e capas! Para `MODERADOR`/`ADMINISTRADOR` aparece sempre como **`✦ Gerenciar obras`** (editando metadados + gêneros + capa `PUT` com preview *Capa atual vs. Nova capa* + resumo ao vivo). Para `UPLOADER` comum, só aparece no menu (como **`✦ Corrigir capa`**) quando existe obra com `urlCapa === null` (`PATCH`).
  - `/uploader/paginas` (`PainelRevisao.tsx`): Exclusivo `MODERADOR` (motivo obrigatório) e `ADMINISTRADOR`; leitura de inspeção (vertical/grade) via Proxy BFF com substituição individual (`PATCH`) ou integral (`PUT`) e cache-busting `?v=`.

## 3. Próximas Telas Planejadas
- Catálogo completo filtrável (`/catalogo` com busca >= 3 chars, filtro de gênero e paginação `page <= 20`).
- Estante pessoal (`/biblioteca`), Histórico de leitura (`/historico`), Comentários/Avaliações na página da obra e Painéis `/moderacao` e `/administracao`.
