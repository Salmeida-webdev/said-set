# Said & Set

Workspace visual para transformar reuniões de projeto em decisões rastreáveis e ações acompanháveis. A interface usa a identidade aprovada e inclui dados fictícios para avaliação do fluxo.

## Arquitetura

- **Aplicação web:** Next.js 16, React 19 e Netlify.
- **Dados:** Cloudflare D1 (`said-set-prod`). O schema e a migração estão em `db/schema.ts` e `drizzle/0000_harsh_scorpion.sql`.
- **API:** Worker Cloudflare em `worker/api.mjs`, com binding D1 `DB`. O Netlify encaminha `/api/*` ao Worker para manter as chamadas no mesmo domínio do app.
- **Sessões:** cookie `HttpOnly`, `SameSite=Lax`, `Secure` e validade de 12 horas. Os perfis são fictícios e separados por sessão.
- **Sugestões:** regras locais de organização de texto. A pessoa revisa e confirma cada item antes de gravar decisões ou ações.
- **Segurança visual:** plugin CSP nonce do Netlify com política aplicada em produção e sem `unsafe-inline`, o que bloqueia o selo injetado pela plataforma.

## Executar localmente

Requisitos: Node.js 22 ou superior e acesso a uma conta Cloudflare com Wrangler.

```bash
npm install
npm run dev
```

Para desenvolvimento com o D1 remoto, configure `CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_D1_DATABASE_ID` e `CLOUDFLARE_API_TOKEN` em `.env.local`. Esse token é usado apenas pelos handlers Next locais; nunca o coloque no Git. A aplicação publicada usa o binding do Worker e não expõe credenciais Cloudflare ao navegador.

## Banco e dados iniciais

O banco de produção já usa o schema do arquivo `drizzle/0000_harsh_scorpion.sql`. A primeira sessão do workspace cria os dados fictícios de exemplo de forma idempotente. O armazenamento contém reuniões, pauta, participantes, decisões, tarefas, auditoria e sessões.

## Verificações

```bash
npm run lint
npm run build
```

## Publicação

1. Conectar a branch `main` do repositório `Salmeida-webdev/said-set` ao projeto Netlify `saidset`.
2. Publicar o Worker `said-set-api` com o binding D1 `DB` definido em `wrangler.toml`.
3. Confirmar no Netlify o acesso público de produção e a configuração CSP nonce.
4. Enviar o commit revisado para iniciar o único deploy de produção do Netlify.

O projeto usa a paleta aprovada: Deep Ink `#171D27`, Warm Paper `#F4F1E9`, Soft White `#FCFBF7`, Signal Cobalt `#425CF5`, Acid Note `#D8EE70`, Brick `#B95149` e Soft Line `#DCDDD5`.

---

Ambiente demonstrativo · conteúdo fictício  
Desenvolvido por **LMX Soluções Digitais/Segundo Almeida**
