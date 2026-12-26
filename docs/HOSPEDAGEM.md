# Hospedagem: o Legacy FC no próprio site

O jogo está em **https://legacyfc.rodriguesengsoftware.com** e pode ser instalado no celular como aplicativo. A versão de artefato, dentro do Claude, continua funcionando do mesmo jeito.

## Parte 1. O que você faz no celular

### Trazer o progresso do Claude para o site

O site não enxerga o jogo salvo no Claude. Você leva uma cópia:

1. No jogo dentro do Claude, toque na engrenagem (**Ajustes**) e em **Exportar progresso**. O texto vai para a área de transferência. Se aparecer "Copie o texto abaixo", toque no texto, copie tudo e siga.
2. Abra https://legacyfc.rodriguesengsoftware.com. Na primeira tela, toque em **Importar progresso**. Se você já fundou um clube no site, o mesmo botão está em **Ajustes**.
3. Cole o texto e toque em **Continuar**. O jogo mostra o clube, a divisão e a rodada antes de trocar qualquer coisa. Confirme.

O botão **Exportar progresso** só existe no artefato depois que ele for republicado com esta versão do jogo.

É uma cópia: depois disso, cada lugar segue o seu caminho. Para voltar ao Claude com o progresso do site, faça o contrário. Se preferir arquivo, use **Baixar arquivo** de um lado e **Escolher arquivo** do outro. Texto cortado ou alterado é recusado, e o clube que estava lá não é tocado.

### Instalar no Galaxy Z Fold8

Escolha **um** navegador e fique nele: cada um guarda o seu próprio jogo salvo.

**Chrome**
1. Abra o endereço do jogo.
2. Vá em **Ajustes → Instalar o jogo** e confirme. Se o convite não aparecer, abra o menu de três pontinhos, toque em **Adicionar à tela inicial** e depois em **Instalar**.

**Samsung Internet**
1. Abra o endereço do jogo.
2. Vá em **Ajustes → Instalar o jogo**, ou abra o menu do navegador e toque em **Adicionar página a → Tela inicial**.

Os nomes dos menus podem mudar um pouco conforme a versão do navegador.

Espere **Ajustes** mostrar **Pronto para jogar sem internet** antes de usar o modo avião. Na primeira visita leva alguns segundos, com o jogo aberto.

### Conferir o HTTPS (uma vez só)

1. No GitHub, abra o repositório `legacy-fc-web` e toque em **Settings → Pages**. No celular, Settings pode estar escondido no menu ao lado das abas.
2. Em **Custom domain** deve estar `legacyfc.rodriguesengsoftware.com`. Se estiver vazio, escreva e toque em **Save**.
3. Marque **Enforce HTTPS**. Se a opção estiver cinza, o certificado ainda está sendo emitido: volte mais tarde (pode levar até 24 horas).

Em **Build and deployment**, o certo é **Source: Deploy from a branch**, ramo **gh-pages**, pasta **/ (root)**.

Não apague o registro CNAME do DNS enquanto o jogo estiver no ar. Se um dia desligar o site, apague o registro também: um endereço apontando para o nada pode ser usado por outra pessoa.

### Quando sai uma versão nova

- Ao abrir o jogo com internet, ele já vem na versão mais nova.
- Se ele estava aberto, aparece **Nova versão disponível**. Toque em **Atualizar** quando quiser: o progresso é salvo antes.
- A data da versão fica em **Ajustes**. O que está no ar aparece em https://legacyfc.rodriguesengsoftware.com/versao.json.

### O que muda fora do Claude

| | No Claude | No site |
| --- | --- | --- |
| Progresso salvo | No aparelho e na nuvem. Se os dois divergem, o jogo pergunta qual vale | Só no aparelho, naquele navegador |
| Narração de rádio | Voz do Claude | Voz do aparelho, se houver uma em português |
| Sem internet | Não abre | Abre |

Como no site não há nuvem, **limpar os dados do navegador apaga o clube**. De vez em quando, exporte e guarde o arquivo.

### Como o progresso é protegido

- **Cópias de segurança**: em **Ajustes → Cópias de segurança** ficam as duas últimas rodadas do jogo atual e os três últimos jogos trocados (por jogo novo, importação ou escolha da nuvem). Tocar numa cópia abre aquele jogo, e o atual vira cópia. Elas ficam no mesmo navegador: limpar os dados apaga tudo, então exporte de vez em quando.
- **"Não consegui salvar neste aparelho"**: o navegador está sem espaço ou bloqueia o armazenamento (navegação privada, por exemplo). Toque em **Exportar agora** antes de fechar. O aviso aparece ao abrir o jogo e depois de cada rodada, quando há lugar na tela. Com o X, ou sozinho depois de 8 segundos, ele vira um ponto vermelho na engrenagem, e **Ajustes** mostra **Este navegador não está salvando**, com Exportar. O ponto só some quando uma gravação dá certo.
- **"Qual jogo vale?"** (só no Claude): a nuvem guarda um jogo que este aparelho não conhece. Nada sobe até você escolher, e o outro vira cópia de segurança.
- **"O jogo salvo não abriu"**: o save fica guardado como estava. A tela deixa baixar o arquivo, abrir uma cópia, importar ou começar um jogo novo. O arquivo baixado também é aceito em **Importar progresso**.

O jogo pede para não aparecer no Google (`noindex`), mas o endereço é público: quem tiver o link joga. O repositório também é público.

## Parte 2. Como é publicado

| Peça | Onde |
| --- | --- |
| Código | ramo `main` |
| O que está no ar | ramo `gh-pages`: o conteúdo exato de `dist/` |
| Domínio | CNAME `legacyfc` → `igorrodriguesalves.github.io` no DNS, e o arquivo `CNAME` no ramo |

```bash
node tools/pack.mjs               # monta e confere dist/
tools/publish-pages.sh            # monta dist/ e grava um commit no ramo local gh-pages, sem enviar
tools/publish-pages.sh --enviar   # o mesmo, e envia: o site muda em alguns minutos
```

O empacotador copia inteiras as pastas `css/`, `js/`, `assets/` e `icons/` (menos teste, rascunho e a fonte dos ícones), grava a versão e gera a lista do que abre sem internet. Arquivo novo entra sozinho. Se faltar um arquivo importado, houver erro de sintaxe ou um caminho começando em `/`, ele recusa o pacote e diz o motivo.

**Nunca publique copiando arquivos à mão**: sem o empacotador, o service worker não fica sabendo da versão nova.

### Voltar para uma versão anterior

Peça ao Claude: "volte o site do Legacy FC para a publicação anterior". Os comandos, sem apagar o histórico:

```bash
git fetch origin gh-pages
git log --oneline origin/gh-pages            # escolha o commit
novo=$(git commit-tree 'COMMIT^{tree}' -p origin/gh-pages -m "Volta para COMMIT")
git push origin "$novo:refs/heads/gh-pages"
```

Exporte o progresso antes: um jogo salvo na versão nova pode não abrir direito na antiga. Evite voltar para publicações anteriores ao aplicativo instalável (sem `sw.js`): com internet funciona, mas sem internet abriria a cópia mais nova guardada no aparelho.

### Alternativas

- **GitHub Actions**: `.github/workflows/pages.yml` publica a cada envio para a `main`, mas só se **Source** estiver em **GitHub Actions**. Com o ramo `gh-pages`, ele não faz nada.
- **Pasta no site da empresa** (`rodriguesengsoftware.com/legacyfc/`): rode `node tools/pack.mjs --sem-dominio` e copie o conteúdo de `dist/` para `legacyfc/` no repositório do site. Nesse caso vale o `robots.txt` do site, não o do jogo. O progresso não passa sozinho de um endereço para o outro: exporte e importe.

### Se algo der errado

| Sintoma | O que fazer |
| --- | --- |
| Página "404" do GitHub | Confira ramo e pasta em Settings → Pages |
| Aviso de site não seguro | Certificado ainda não saiu. Espere e confira **Enforce HTTPS** |
| Parece versão velha | Feche o jogo de verdade (tire dos recentes) e abra com internet. Compare com `versao.json` |
| Erro logo depois de uma publicação, em quem tinha acabado de visitar o site antigo | O navegador guarda arquivos por cerca de 10 minutos. Espere e recarregue |
