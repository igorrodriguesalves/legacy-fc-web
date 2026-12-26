#!/usr/bin/env bash
# Prepara o ramo gh-pages com o jogo pronto para o ar. Não mexe na pasta de trabalho nem no ramo atual.
#
#   tools/publish-pages.sh            # monta dist/ e grava um commit no ramo local gh-pages; não envia nada
#   tools/publish-pages.sh --enviar   # faz isso e envia: git push origin gh-pages
#
# O GitHub Pages publica esse ramo em https://legacyfc.rodriguesengsoftware.com. Detalhes em docs/HOSPEDAGEM.md.
set -euo pipefail
cd "$(git -C "$(dirname "$0")" rev-parse --show-toplevel)"

node tools/pack.mjs
versao=$(node -p "require('./dist/versao.json').versao")

# o GitHub também grava neste ramo (o arquivo CNAME, quando o domínio é salvo na tela): parte sempre do que está lá
pai=""
if git remote get-url origin >/dev/null 2>&1; then
  # sai com 2 quando o ramo ainda não existe lá; qualquer outra falha é de conexão ou acesso, e seguir perderia o histórico
  if git ls-remote --exit-code --heads origin gh-pages >/dev/null; then
    git fetch --quiet origin gh-pages
    pai=$(git rev-parse FETCH_HEAD)
  elif [ $? -ne 2 ]; then
    echo "Não deu para falar com o GitHub. Nada foi gravado no ramo gh-pages." >&2
    exit 1
  fi
fi
[ -n "$pai" ] || pai=$(git rev-parse --quiet --verify refs/heads/gh-pages || true)

indice=$(mktemp -u)
trap 'rm -f "$indice"' EXIT
GIT_INDEX_FILE="$indice" git --work-tree=dist add --all --force .
arvore=$(GIT_INDEX_FILE="$indice" git write-tree)

if [ -n "$pai" ] && [ "$(git rev-parse "$pai^{tree}")" = "$arvore" ]; then
  echo "O ramo gh-pages já está nesta versão ($versao)."
  git update-ref refs/heads/gh-pages "$pai"
else
  commit=$(git commit-tree "$arvore" ${pai:+-p "$pai"} -m "Legacy FC no ar: versão $versao")
  git update-ref refs/heads/gh-pages "$commit"
  echo "Ramo gh-pages pronto: versão $versao, commit ${commit:0:9}."
fi

if [ "${1:-}" = "--enviar" ]; then
  git push origin gh-pages
else
  echo "Para pôr no ar: git push origin gh-pages"
fi
