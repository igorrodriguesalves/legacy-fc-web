# Legacy FC Web

Jogo indie de gerenciamento de futebol, no navegador. Seu pai foi um craque e deixou um terreno e um dinheiro. Você funda o clube, joga a várzea, constrói o centro de treinamento em volta do estádio e sobe de divisão até o Mundial.

Feito com Three.js e JavaScript puro, sem etapa de build.

## Jogar localmente

```bash
python3 -m http.server 8000
# abra http://localhost:8000
```

Precisa de internet na primeira carga, porque o Three.js e os ícones vêm da CDN.

## Estrutura

| Pasta | O que tem |
| --- | --- |
| `js/sim/` | Regras: liga, partida por lances, finanças, obras, mercado, base |
| `js/scene/` | Maquete 3D: clube, estádio, torcida e lances da partida |
| `js/ui/` | Interface Liquid Glass: abas, telas, folhas e componentes |
| `js/save.js` | Save no aparelho e na nuvem |
| `css/` | Sistema visual |
| `tests/` | Testes da simulação e simulação em lote para balanceamento |
| `tools/` | Teste visual em tela de celular com Chrome headless |
| `docs/CONTRATO.md` | Estado do jogo e APIs entre as partes |

## Testes

```bash
node --test tests/            # regras
node tests/batch.mjs          # balanceamento em lote
cd tools && npm install && cd ..
python3 tools/shot.py         # print em tela de celular + erros de console (pede Python com Playwright e Chrome)
```

## Origem

Sucessor web do protótipo em Unity `legacy-fc`. Daquele projeto vieram os jogadores iniciais, os times da várzea, os níveis do estádio e as probabilidades do motor de partida.
