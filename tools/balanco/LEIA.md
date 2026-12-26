# Ferramentas do balanço final

Tudo aqui mede; nada mexe no jogo. Lote pesado só por `tools/vez.sh`, um por vez.

1. `bash tools/balanco/congela.sh . /tmp/balanco/nome`: copia `js/sim` e `tests` para uma pasta, para o lote não mudar no meio quando outra frente edita.
2. `tools/vez.sh node tools/balanco/painel.mjs /tmp/balanco/nome 24 12 "dedicado,básico,parado,apelão" '{}' b transplante,queda,md > out/balanco/nome.txt`: o painel. Por perfil e por divisão: temporadas por acesso, vitórias, bate-volta, posição e força no 1º ano, recuperação depois de queda, caixa, folha sobre receita, elenco e aperto (humor, confiança, moral).
   - `'{…}'` troca números de `constants.js` sem editar arquivo, como em `tools/calibra` (`{"BALANCE":{"rivalEdge":[…]}}`).
   - `transplante`: a cada acesso do primeiro perfil, o mesmo clube joga o 1º ano com cada um dos outros perfis (mede o bate-volta e o valor de reforçar com elenco e liga iguais).
   - `queda`: teste da espiral (uma temporada perdendo quase tudo, queda, três temporadas para voltar).
   - `trilha`: temporada a temporada (use com 30 temporadas: `… 8 30 "dedicado,gastador,básico" '{}' L trilha,templo,md`).
   - `templo`: liga a chave do estádio de 100 mil só no lote, para medir quando ele sai.
   - Sempre imprime a duração da campanha (temporadas e rodadas até a Série A, até o 1º título e até o Templo).
3. `tools/vez.sh node tools/balanco/curva.mjs 300 '5.5,-5,3,3' 1`: liga abstrata (só placares): chance de subir e de cair conforme a diferença de força, para escolher a forma da liga antes de gastar um lote.
4. Alavancas do dedicado (tática, conversa, rodízio, entrosamento): o laboratório da calibragem, `tools/calibra/` (`sync.sh` e `lab.mjs`).

Perfis em `tests/managers.mjs`. Quem joga como: parado, básico e apelão fecham a rodada por `quickSim` (o auxiliar troca sozinho, regra `AUTO`); dedicado, gastador e os "ded. sem …" jogam lance a lance com a chave das trocas automáticas desligada e fazem as próprias trocas.

Resultados em `out/balanco/`: `antes.md` (retrato de 25/12, 20:35) e `depois.md`.
