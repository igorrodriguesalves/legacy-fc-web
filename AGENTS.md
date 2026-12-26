# AGENTS.md — regras para agentes de código

Jogo de gerenciamento de futebol no navegador, em JavaScript puro com Three.js. Site: https://legacyfc.rodriguesengsoftware.com

As regras do projeto moram em **`CLAUDE.md`** e valem para qualquer agente. Leia-o inteiro antes de começar, junto com `STATUS.md` (onde o projeto está) e `docs/CONTRATO.md` (o estado do jogo e as APIs entre simulação, cena 3D e interface). Este arquivo só acrescenta o que muda quando mais de um agente trabalha ao mesmo tempo.

## Ramos e publicação
- Trabalhe num ramo seu e abra Pull Request para `main`. Nada de push direto na `main`.
- **Nunca mexa no ramo `gh-pages`**: ele é o site no ar, com o domínio (`CNAME`). Publicar é um passo separado, feito por quem revisa.
- Um Pull Request por tarefa, só com os arquivos da tarefa.

## Divisão do trabalho
- Cada tarefa tem um cartão em `docs/tarefas/`, com os arquivos liberados. Mexa só neles.
- Precisou de outro arquivo? Faça a menor mudança possível e explique no Pull Request.
- Nunca regrave um arquivo inteiro por causa de uma linha: outra pessoa ou outro agente pode estar nele.

## O que não muda sem o Igor aprovar
- As decisões de produto e a arquitetura do `CLAUDE.md`: sem bundler, sem TypeScript, sem framework, sem dependência nova.
- Tudo fictício: nenhum clube, jogador, marca, estádio ou canto de torcida real.
- Texto em português do Brasil (`docs/GLOSSARIO.md`), ícones Lucide, sem emoji.
- Apagar ou reescrever partes grandes.

## Ambiente
- Node 22 e Python 3. Os testes de regra não precisam instalar nada.
- Testes com navegador: `cd tools && npm install`, `pip install playwright` e `python -m playwright install --with-deps chromium`. Outro Chrome? Aponte a variável `CHROME` para ele.
- Para jogar no computador: `python3 -m http.server 8000` na raiz e abra `http://localhost:8000`.

## Antes do Pull Request
```
node tools/check-imports.mjs
node --experimental-vm-modules --no-warnings tools/check-syntax.mjs js sw.js
node --test tests/
```
Mexeu em tela ou cena? Rode também `python3 tools/shot.py` e olhe a imagem.

No Pull Request, diga: o que mudou, os arquivos, o resultado dos comandos acima e **o que você não conseguiu testar**. "Não testei" vale mais que "deve funcionar".
