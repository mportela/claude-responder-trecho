# Responder trecho

Mod para o Claude Code: escolha um trecho da resposta do Claude e responda só a ele, com um
prompt rápido ou com **Aceito**, **Quero essa** ou **Recuso**. O trecho vai citado, e a sua
resposta vai logo abaixo, sem copiar e colar:

```
> - **A)** Usar o tema claro

pode ser, mas mostra um exemplo
```

*English: a Claude Code mod to quote a piece of Claude's reply and answer it with a quick
prompt, or accept or reject it. The interface is in Brazilian Portuguese.*

## Instalar

Instale no computador em que o Claude Code roda. Não é preciso instalar nada no celular.

No prompt do Claude Code, no terminal:

```
/plugin install responder-trecho --marketplace mportela/claude-responder-trecho
```

Responda `y` para adicionar o marketplace e escolha o escopo (o primeiro, *user*, vale para
todas as suas sessões).

Ou no shell:

```
claude plugin install responder-trecho --marketplace mportela/claude-responder-trecho
```

No app de desktop, onde `/plugin` não roda: clique em **+** ao lado do campo de mensagem, depois
em **Plugins**, **Add marketplace** (`mportela/claude-responder-trecho`) e **Add plugin**.

## Usar no celular (Remote Control)

| Envie | O que acontece |
|---|---|
| `/responder` | Lista numerada com os trechos da última resposta |
| `/responder 3 seu texto` | Envia o trecho 3 com o seu texto |
| `/responder 3` | Pergunta: Aceito, Quero essa, Recuso, ou um texto seu em *Outro* |
| `/responder 3,5 seu texto` | Responde a mais de um trecho |
| `/responder lista 2` | Lista os trechos da resposta anterior |

Os números valem para a última lista mostrada. Esses comandos com número ou `lista` também
funcionam no computador.

## Usar no computador

- **App de desktop:** selecione um texto, clique com o botão direito e escolha uma resposta
  pronta ou **Responder com prompt rápido**, que abre um painel com o campo de texto.
- **Terminal:** use o botão **Responder trecho** ou `/responder`. No modo de tela cheia, o botão
  usa o texto selecionado, se houver.

## O que já foi testado

| Onde | Situação |
|---|---|
| Lista numerada e envio do trecho, pelo Remote Control | Funcionou em uso real |
| Pergunta do `/responder 3` no celular | Só em teste automático |
| Painel e botão no app do iPhone | Não apareceram |
| Painel no computador e menu do botão direito no desktop | Só em teste automático |
| Android | Não testado |

**Limite:** no celular, um mod não consegue abrir um menu ou campo sobre o texto que você
seleciona, como no WhatsApp. Por isso, lá a escolha é pelo número.

## Segurança

- O mod só envia algo quando você envia um comando com texto, confirma um texto ou toca em uma
  resposta. Escolher um trecho não envia nada.
- A mensagem entra na conversa **como sua** (`asUser: true`). Confira o trecho antes de aceitar.
- Ele lê as últimas respostas da sessão para montar a lista. Não usa rede nem grava arquivos.

## Desenvolver

```
claude plugin validate .
claude plugin test .
claude --plugin-dir .
```

Feito e testado com o Claude Code 2.1.332. Projeto pessoal, sem vínculo com a Anthropic.
Licença [MIT](LICENSE).
