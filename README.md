# Said & Set

Workspace de reuniões de projeto, decisões e plano de ação. A interface reúne a preparação da pauta, registro de notas, revisão de sugestões locais, confirmação de decisões, histórico e exportação de ações.

## Arquitetura

- Next.js e React no Netlify.
- API em Cloudflare Workers, com binding D1 `DB` para `said-set-prod`.
- O Netlify encaminha `/api/*` ao Worker. As sessões usam cookies HttpOnly, Secure e SameSite=Lax.
- Os perfis disponíveis são fictícios e selecionáveis para avaliação do fluxo. Não use este acesso por perfil para dados reais ou autenticação de produção.
- O participante recebe apenas reuniões vinculadas ao seu perfil, suas ações e notas compartilháveis. Alterações são verificadas na API.
- A organização das anotações usa regras locais. As sugestões são editáveis e exigem confirmação.

## Desenvolvimento e testes

Requer Node.js 22.13 ou superior.

```bash
npm ci
npm test
npm run lint
npm run build
```

Para uma prévia local com banco SQLite em memória, sem credenciais remotas, execute em dois terminais:

```bash
npm run dev -- --hostname 127.0.0.1 --port 3001
npm run preview:local
```

Abra http://localhost:3000. O segundo processo encaminha a interface ao Next e executa o Worker com um adaptador D1 local. Os dados são descartados ao encerrar a prévia. Para usar outra porta, configure `PORT` e `NEXT_PORT` no segundo processo.

## Publicação

O Worker está definido em `wrangler.toml` e usa o banco existente. A migração inicial está em `drizzle/0000_harsh_scorpion.sql`. A aplicação inicializa exemplos de forma idempotente quando o banco não tem reuniões. Não execute migrações destrutivas em produção.

O frontend usa `netlify.toml` e o plugin CSP nonce. Após validar o build, publique o Worker quando houver mudanças na API e faça uma única publicação do site. Não inclua tokens ou arquivos de ambiente no repositório.

## Identidade visual

A paleta usa Deep Ink `#171D27`, Warm Paper `#F4F1E9`, Soft White `#FCFBF7`, Signal Cobalt `#425CF5`, Acid Note `#D8EE70`, Brick `#B95149` e Soft Line `#DCDDD5`. As versões PNG transparentes da marca estão em `public/media`.

---

Conteúdo fictício para demonstração. Desenvolvido por **LMX Soluções Digitais/Segundo Almeida**.
