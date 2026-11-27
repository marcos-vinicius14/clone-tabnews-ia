# GEMINI.md

Instruções complementares ao `AGENTS.md` específicas para o Antigravity / Gemini neste repositório.

> As convenções gerais do projeto (stack, Bun, Next.js App Router e idioma do código) estão definidas em `AGENTS.md`. Caso seu ambiente não tenha carregado `AGENTS.md` automaticamente, leia-o antes de realizar alterações.

## Comunicação e Postura

- **Idioma de interação**: Converse e explique sempre em **português (`pt-BR`)**, de forma concisa e objetiva, mantendo código, identificadores, rotas, comentários técnicos e mensagens de commit em **inglês**.
- **Simplicidade e foco (`curso.dev/ia`)**: Priorize implementações simples, legíveis e sem abstrações prematuras. Não adicione dependências externas ao `package.json` sem necessidade clara ou alinhamento com o usuário.
- **Alinhamento antes de assumir**: Quando uma tarefa tiver decisões arquiteturais abertas ou requisitos ambíguos, esclareça com o usuário antes de implementar.

## Fluxo de Trabalho e Ferramentas

- **Validação após edições**: Sempre que alterar código de forma relevante, valide o resultado executando os scripts apropriados do `package.json` via `bun` (ex.: `bun run build`, lint ou testes disponíveis) antes de encerrar a entrega.
- **Servidores em background**: Ao precisar subir `bun run dev` ou `bun run start`, execute como processo em background (daemon) e verifique antes se a porta já está em uso para evitar instâncias duplicadas.
- **Controle de versão (Git)**: Não crie commits, branches nem faça `git push` automaticamente a menos que o usuário peça explicitamente.

## Organização de Customizações

- **Arquivos raiz enxutos e perenes**: Mantenha `AGENTS.md` e `GEMINI.md` livres de informações com prazo de validade curto (estado temporário do projeto, listas de arquivos voláteis ou versões exatas já presentes no `package.json`).
- **Expansão modular**: Quando surgirem fluxos complexos ou procedimentos recorrentes específicos do Antigravity, prefira criar skills sob demanda em `.agents/skills/<nome>/SKILL.md` ou regras escopadas em `.agents/rules/` em vez de inflar este arquivo.
