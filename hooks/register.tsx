import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register } from 'claude-code'

import type { Lista, Resposta, Vista } from '../types'
import { dividir, lerPedido, montar, rotulo } from './trechos'

const PAINEL = 'responder-trecho'
const TITULO = 'Responder trecho'
const POR_PAGINA = 10
const PRONTAS = [
  { key: 'aceito', label: 'Aceito' },
  { key: 'quero', label: 'Quero essa' },
  { key: 'recuso', label: 'Recuso' },
] as const

const VAZIA: Vista = { respostas: [], atual: 0, pagina: 0, marcados: [], citado: null }
const vista = atom({ plugin: 'responder-trecho', key: 'vista' } as const, VAZIA, {
  shape: 'vista-1',
})

const SEM_LISTA: Lista = { trechos: [] }
const lista = atom({ plugin: 'responder-trecho', key: 'lista' } as const, SEM_LISTA, {
  shape: 'lista-1',
})

function escolhido(v: Vista): string | null {
  if (v.citado !== null) return v.citado
  const trechos = v.respostas[v.atual]?.trechos ?? []
  const partes = v.marcados.map(i => trechos[i]).filter(t => t !== undefined)

  return partes.length > 0 ? partes.join('\n\n') : null
}

/** As últimas respostas do Claude, da mais nova para a mais antiga. */
async function ultimas($: EngineInterface): Promise<Resposta[]> {
  const linhas = await $.session.messages({ last: 400 })
  const todas = Array.isArray(linhas) ? linhas : []
  // Só o fim de cada resposta: texto seguido de outra linha do assistente ou
  // de resultado de ferramenta é aviso no meio do trabalho.

  return todas
    .filter((m, i) => {
      const prox = todas[i + 1]
      const fim = prox === undefined || (prox.role === 'user' && !prox.toolResults?.length)

      return m.role === 'assistant' && m.toolUses.length === 0 && m.text.trim() !== '' && fim
    })
    .slice(-8)
    .reverse()
    .map((m, i) => ({ id: m.uuid ?? String(i), trechos: dividir(m.text) }))
}

/** Abre o painel com as últimas respostas, ou com um trecho já selecionado. */
async function abrir($: EngineInterface, citado: string | null = null) {
  const respostas = await ultimas($)
  await update($, vista, () => ({ ...VAZIA, respostas, citado }))
  // Com o texto já selecionado, o painel abre pronto para digitar.
  const r = await $.ui.open(
    citado === null
      ? { id: PAINEL, title: TITULO }
      : { id: PAINEL, title: TITULO, focus: true, closeOnEscape: true },
  )
  if (!r.isPlaced) $.ui.toast('O painel abriu, mas este app não mostra painéis de mods.')
}

/** Só é chamada por toque em botão ou por Enter no campo de texto. */
async function enviar($: EngineInterface, trecho: string, resposta: string) {
  if (resposta.trim() === '') return
  $.ui.toast('Enviando: entra quando a sessão ficar livre.')
  try {
    const r = await $.prompt.submit({ text: montar(trecho, resposta), asUser: true })
    if (r.drop !== undefined) $.ui.toast(`Não enviado: ${r.drop}`, { timeoutMs: 10000 })
  } catch {
    $.ui.toast('Não consegui confirmar o envio. Confira o chat antes de repetir.', {
      timeoutMs: 10000,
    })
  }
}

/** Envia o trecho que estava na tela no toque; um 2º toque não repete o envio. */
async function enviarDoPainel($: EngineInterface, naTela: string, resposta: string) {
  if (resposta.trim() === '') return
  const pego = { ok: false }
  await update($, vista, v => {
    pego.ok = escolhido(v) === naTela

    return pego.ok ? { ...v, marcados: [], citado: null } : v
  })
  if (!pego.ok) {
    $.ui.toast('A escolha mudou. Confira o trecho e toque de novo.')

    return
  }
  await enviar($, naTela, resposta)
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    await $.command.register({
      name: 'responder',
      description: 'Responder a um trecho com um prompt rápido, aceitar ou recusar',
      argumentHint: '[número] [texto]',
      immediate: true,
    })

    return next(e)
  })

  // No celular o painel pode não aparecer: lá o comando usa o próprio chat.
  on('command.run', { command: 'responder' }, async ($, e) => {
    const args = e.args.trim()
    if (args === '' && e.origin.kind !== 'bridge') {
      await abrir($)

      return { text: 'Painel "Responder trecho" aberto no computador.' }
    }

    const pagina = /^(?:lista(?:\s+(\d+))?)?$/.exec(args)
    if (pagina !== null) {
      const n = Math.max(1, Number(pagina[1] ?? 1))
      const trechos = (await ultimas($))[n - 1]?.trechos ?? []
      await update($, lista, () => ({ trechos }))
      if (trechos.length === 0) return { text: 'Não encontrei essa resposta.' }

      return {
        text: [
          ...trechos.map((t, i) => `${i + 1}. ${rotulo(t, 110)}`),
          '',
          'Enviar direto: /responder 3 seu texto',
          'Escolher ou escrever: /responder 3',
          `Resposta mais antiga: /responder lista ${n + 1}`,
        ].join('\n'),
        isTextDisplayOnly: true,
      }
    }

    const pedido = lerPedido(args)
    if (pedido === null) {
      return { text: 'Use /responder, /responder 3 ou /responder 3 seu texto.' }
    }
    // Vale a lista que a pessoa viu, mesmo que outra resposta tenha chegado.
    const { trechos } = await read($, lista)
    const partes = pedido.numeros.map(n => trechos[n - 1]).filter(t => t !== undefined)
    if (partes.length !== pedido.numeros.length) {
      return { text: 'Número fora da lista. Mande /responder para ver os trechos.' }
    }
    const alvo = partes.join('\n\n')
    let texto = pedido.texto
    if (texto === '') {
      try {
        texto = await $.ui.ask(
          `O que responder a "${rotulo(alvo, 300)}"? Para escrever, use Outro.`,
          { options: PRONTAS.map(p => p.label), header: 'Responder' },
        )
      } catch {
        return { text: 'Cancelado: nada foi enviado.' }
      }
    }
    if (texto.trim() === '') return { text: 'Resposta vazia: nada foi enviado.' }
    // O engine recusa `prompt.submit` dentro de um comando: envia logo depois dele.
    $.clock.after(300, () => void enviar($, alvo, texto))

    return { text: 'Enviando o trecho com a sua resposta.', isTextDisplayOnly: true }
  })

  on('ui.render', { component: 'AbovePrompt' }, ($, e, next) => {
    if (e.props.hasSurvey) return next(e)
    const { Box, Button } = $.ui.resolve(e)

    return (
      <Box>
        <Button
          key="abrir"
          label="Responder trecho"
          onPress={async press => {
            // Só o terminal tem seleção própria; a dele não vale para outro app.
            const s = press.surface === 'terminal' ? await $.ui.selection() : undefined
            await abrir($, s?.text.trim() ? s.text : null)
          }}
        />
      </Box>
    )
  })

  on('ui.render', { component: 'ContextMenu' }, ($, e, next) => {
    const texto = e.props.selection?.text
    if (texto === undefined || texto.trim() === '') return next(e)
    const { Box, Button } = $.ui.resolve(e)

    return (
      <Box flexDirection="column">
        {PRONTAS.map(p => (
          <Button key={p.key} label={p.label} onPress={() => enviar($, texto, p.label)} />
        ))}
        <Button key="escrever" label="Responder com prompt rápido" onPress={() => abrir($, texto)} />
      </Box>
    )
  })

  on('ui.render', { component: 'Pane', requestId: PAINEL }, async ($, e) => {
    const { Box, Button, Input, Text } = $.ui.resolve(e)
    const v = await read($, vista)
    const resposta = v.respostas[v.atual]
    const trechos = resposta?.trechos ?? []
    const paginas = Math.max(1, Math.ceil(trechos.length / POR_PAGINA))
    const inicio = v.pagina * POR_PAGINA
    const alvo = escolhido(v)
    const mudar = (f: (v: Vista) => Vista) => () => update($, vista, f)
    const irPara = (n: number) =>
      mudar(x => ({ ...x, atual: n, pagina: 0, marcados: [], citado: null }))

    return (
      <Box flexDirection="column">
        {alvo === null && <Text dimColor>Toque em um trecho para responder. Pode marcar mais de um.</Text>}
        {alvo !== null && (
          <Box flexDirection="column">
            <Text bold>Respondendo a:</Text>
            <Text dimColor>{alvo.replace(/^/gm, '▎ ')}</Text>
            <Input
              key="texto"
              label="Sua resposta: "
              placeholder="prompt rápido sobre este trecho"
              autoFocus
              submitLabel="enviar"
              onSubmit={valor => void enviarDoPainel($, alvo, valor)}
            />
            <Box flexWrap="wrap">
              {PRONTAS.map(p => (
                <Button
                  key={p.key}
                  label={p.label}
                  onPress={() => enviarDoPainel($, alvo, p.label)}
                />
              ))}
              <Button
                key="limpar"
                label="Limpar"
                onPress={mudar(x => ({ ...x, marcados: [], citado: null }))}
              />
            </Box>
            <Button
              key="chat"
              label="Escrever no chat"
              onPress={async () => {
                const r = await $.prompt.fill({ text: montar(alvo, ''), mode: 'insert' })
                $.ui.toast(
                  r.isFilled
                    ? 'Trecho no campo do chat. Escreva e envie.'
                    : 'Este app não deixou preencher o campo do chat.',
                )
              }}
            />
          </Box>
        )}
        {v.citado === null && (
          <Box flexDirection="column">
            <Text dimColor>
              {resposta === undefined
                ? 'Nenhuma resposta encontrada.'
                : `Resposta ${v.atual + 1} de ${v.respostas.length} (1 = a mais nova)`}
            </Text>
            {trechos.slice(inicio, inicio + POR_PAGINA).map((t, n) => {
              const i = inicio + n

              return (
                <Button
                  key={`t-${resposta?.id}-${i}`}
                  label={`${v.marcados.includes(i) ? '☑' : '☐'} ${rotulo(t)}`}
                  onPress={mudar(x =>
                    x.respostas[x.atual]?.id !== resposta?.id
                      ? x
                      : {
                          ...x,
                          marcados: x.marcados.includes(i)
                            ? x.marcados.filter(m => m !== i)
                            : [...x.marcados, i].sort((a, b) => a - b),
                        },
                  )}
                />
              )
            })}
          </Box>
        )}
        <Box flexWrap="wrap">
          {v.citado === null && v.pagina > 0 && (
            <Button
              key="menos"
              label="Trechos anteriores"
              onPress={mudar(x => ({ ...x, pagina: Math.max(0, x.pagina - 1) }))}
            />
          )}
          {v.citado === null && v.pagina < paginas - 1 && (
            <Button
              key="mais"
              label="Mais trechos"
              onPress={mudar(x => ({ ...x, pagina: Math.min(paginas - 1, x.pagina + 1) }))}
            />
          )}
          {v.atual < v.respostas.length - 1 && (
            <Button key="antiga" label="Resposta anterior" onPress={irPara(v.atual + 1)} />
          )}
          {v.atual > 0 && (
            <Button key="nova" label="Resposta seguinte" onPress={irPara(v.atual - 1)} />
          )}
          <Button key="atualizar" label="Atualizar" onPress={() => abrir($)} />
          <Button
            key="fechar"
            label="Fechar"
            role="dismiss"
            onPress={() => $.ui.close({ id: PAINEL })}
          />
        </Box>
      </Box>
    )
  })
}
