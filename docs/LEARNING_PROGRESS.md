# Registro de Progresso e Aprendizado — Yomira

---

## 📌 Status Atual do Projeto
- **Fase Atual:** Fase 1 — Fundamentos do Backend & Infraestrutura Local (Concluída com Sucesso!)
- **Última Tarefa Concluída:** Configuração do Docker Compose (PostgreSQL 16 + Redis 7), variáveis de ambiente (`.env` / `.env.example`), esqueleto Spring Boot 4.1.3 em Java 21, estrutura de pacotes do Monólito Modular em português e primeira migração Flyway (`V1__init_schemas.sql`) validada via teste de integração.
- **Próxima Tarefa:** Commit e push da Fase 1 para o GitHub; início da Fase 2 (Arquitetura Compartilhada `compartilhado` & Módulo `identidade`).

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

---

## ⚖️ Decisões Técnicas Importantes
- **Java 21 LTS** e **Spring Boot 4.1.3** definidos como base do backend.
- **Monólito Modular** com nomes de pacotes de domínio em **português** (Linguagem Ubíqua).
- **Subprojeto `yomira-backend/`** mantido em diretório próprio na raiz para permitir futura separação limpa com o frontend.
- **Flyway + `ddl-auto=validate`** como única forma de criação e alteração de tabelas no PostgreSQL.

---

## 🧪 Testes e Validações Realizadas
- Validação de sintaxe e injeção de variáveis com `docker compose config` e `docker compose up -d`.
- Execução do teste de integração `YomiraBackendApplicationTests` via Maven (`.\mvnw.cmd test`) com sucesso (`Failures: 0, Errors: 0`).
- Inspeção direta no container PostgreSQL confirmando o registro da migração `V1__init_schemas.sql` na tabela `flyway_schema_history` com `success = t`.

---

## ⚠️ Problemas ou Pendências
- Nenhuma pendência técnica. Pronto para commit da Fase 1 e início da Fase 2.