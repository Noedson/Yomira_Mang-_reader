# SECURITY.md — Política de Segurança do Yomira

A segurança é tratada como requisito arquitetural inegociável em todas as fases do Yomira.

---

## 1. Princípios de Segurança
- **Menor Privilégio:** Cada componente, serviço ou container opera apenas com as permissões estritamente necessárias.
- **Defesa em Profundidade:** Múltiplas camadas de proteção (validação na borda, filtros de requisição, autorização de método e integridade no banco).
- **Nunca Confie na Entrada do Usuário:** Toda informação recebida por APIs deve ser validada e sanitizada antes do processamento.
- **Parametrização Obrigatória:** Nenhuma consulta a banco de dados pode ser construída por concatenação direta de strings.

---

## 2. Gestão de Segredos e Credenciais
- Chaves de API, senhas de banco de dados, tokens JWT e certificados NUNCA são commitados no repositório.
- Utilizamos variáveis de ambiente para configuração local e de produção.
- O repositório mantém apenas o arquivo `.env.example` com valores fictícios e documentados.

---

## 3. Gestão de Dependências e Atualizações
- Todas as dependências do Maven e imagens Docker devem utilizar versões fixas ou estáveis documentadas.
- Verificações regulares de vulnerabilidades conhecidas (CVEs) em dependências de terceiros.

---

## 4. Reporte Responsável de Vulnerabilidades
Se você identificar qualquer falha ou brecha de segurança no Yomira:
- Não abra uma *issue* pública.
- Comunique o responsável diretamente de forma privada para que a correção seja desenvolvida e aplicada antes da divulgação.