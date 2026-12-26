# Medidores da calibragem
1. `bash tools/calibra/sync.sh . /tmp/copia`: congela `js/sim` e `tests` e injeta o medidor de gols esperados (só na cópia; deve imprimir 1).
2. `tools/vez.sh bash tools/calibra/run.sh lab nome.txt /tmp/copia 48 "dedicado,básico,ded. sem rodízio" '{}'`: pontos esperados por jogo (erro bem menor que o do placar real).
3. `tools/vez.sh bash tools/calibra/run.sh camp nome.txt /tmp/copia 16 12 "dedicado,básico" '{"worn":0.16,"BALANCE":{"rivalEdge":[2,5,5,4,4,4]}}'`: campanha.

O JSON troca pesos de `LIFE` (chave solta) ou de outra tabela de `constants.js`, sem editar arquivo. As tabelas vão para `out/calibragem/`.
Perfis montados na hora: `t:estilo.pressão.linha.ritmo`, `papo:opção`, `fala:pré.intervalo`, `care:n`.
