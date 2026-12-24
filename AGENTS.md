# AGENTS.md

Guia de contexto e convenções deste repositório para agentes de IA.

## Visão Geral

Implementação do [TabNews](https://tabnews.com.br) desenvolvida no [curso.dev/ia](https://curso.dev/ia) utilizando agentes de IA.

## Stack Tecnológica

- **Runtime e Gerenciador de Pacotes**: [Bun](https://bun.sh) (`bun.lock`)
- **Framework**: [Next.js](https://nextjs.org) (App Router em `app/`)
- **UI**: React
- **Linguagem**: TypeScript (`.ts` / `.tsx`)

## Comandos Principais

Consulte o `package.json` para a lista completa de scripts disponíveis. Os principais são executados via Bun:

- **Instalar dependências**: `bun install`
- **Ambiente de desenvolvimento**: `bun run dev`
- **Build de produção**: `bun run build`
- **Servidor de produção**: `bun run start`

## Diretrizes e Convenções

1. **Use sempre Bun**: Gerencie dependências (`bun add`, `bun add -d`, `bun install`) e execute scripts exclusivamente com `bun`. Não utilize `npm`, `yarn` ou `pnpm`, e não gere `package-lock.json` ou `yarn.lock`.
2. **Next.js App Router**: Organize páginas, layouts e rotas de API dentro de `app/`, seguindo as convenções do App Router (Server Components por padrão; utilize `"use client"` apenas quando houver necessidade de interatividade no cliente).
3. **Idioma**: A interface e o conteúdo voltado ao usuário utilizam português (`pt-BR`), mas **todo o código deve ser escrito sempre em inglês** (nomes de variáveis, funções, componentes, arquivos, rotas e comentários técnicos).
4. **TypeScript estrito em todo o projeto**: Escreva todos os arquivos de código, testes e configuração em TypeScript (`.ts` / `.tsx`), mantendo `allowJs: false` e `strict: true` no `tsconfig.json`.
5. **Testes E2E obrigatórios por rota**: Toda rota (página ou Route Handler em `app/`) deve possuir testes E2E executando contra o servidor HTTP real e o banco de dados real.
6. **Priorize APIs nativas do Bun**: Utilize sempre as APIs e bibliotecas nativas do Bun (como `Bun.SQL`, `bun:test`, `Bun.file`, `Bun.password`, entre outras); adicione dependências externas somente quando forem estritamente necessárias.
7. **GitFlow a partir da `main` atualizada**: Para cada alteração (quando autorizado a trabalhar com git), atualize a `main` (`git fetch origin && git checkout main && git pull`), crie uma branch descritiva a partir dela (ex.: `feat/...`, `fix/...`, `chore/...`, `docs/...`) e abra um Pull Request para a `main`. Após o merge, atualize a `main` local e apague tanto a branch local (`git branch -d <branch>`) quanto a remota (`git push origin --delete <branch>` ou `gh pr merge --delete-branch`).

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
