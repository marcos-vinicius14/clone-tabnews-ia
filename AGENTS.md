# AGENTS.md

Guia de contexto e convenções deste repositório para agentes de IA.

## Visão Geral

Implementação do [TabNews](https://tabnews.com.br) desenvolvida no [curso.dev/ia](https://curso.dev/ia) utilizando agentes de IA.

## Stack Tecnológica

- **Runtime e Gerenciador de Pacotes**: [Bun](https://bun.sh) (`bun.lock`)
- **Framework**: [Next.js](https://nextjs.org) (App Router em `app/`)
- **UI**: React
- **Linguagem**: JavaScript (`.js` / JSX)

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
