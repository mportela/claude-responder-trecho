import { expect, test } from 'claude-code/testing'

import { dividir, lerPedido, montar, rotulo } from '../hooks/trechos'

const PANE = {
  plugin: 'responder-trecho',
  component: 'Pane',
  requestId: 'responder-trecho',
  props: {
    title: 'Responder trecho',
    isFocused: false,
    bodyColumns: 40,
    placement: 'inline',
    scroll: { offset: 0, bodyRows: 40 },
    view: {},
  },
} as const

const BANDA = {
  plugin: 'responder-trecho',
  component: 'AbovePrompt',
  requestId: 'responder-trecho',
} as const

const MSGS = [
  { role: 'assistant', text: 'Resposta antiga', toolUses: [], uuid: 'a' },
  { role: 'user', text: 'oi', toolUses: [], uuid: 'b' },
  { role: 'assistant', text: 'Vou conferir.', toolUses: [], uuid: 'c' },
  { role: 'assistant', text: '', toolUses: [{ tool: 'Bash' }], uuid: 'd' },
  { role: 'user', text: '', toolUses: [], toolResults: [{}], uuid: 'e' },
  { role: 'assistant', text: 'Escolha:\n\n- **A)** tema claro\n- B) tema escuro', toolUses: [], uuid: 'f' },
]

function motor(on: any, enviados: any[], abertos: any[] = []) {
  on('command.register', () => ({ value: { command: 'responder' } }))
  on('session.start', (_: any, e: any) => ({ cwd: e.cwd }))
  on('session.messages', () => ({ value: MSGS }))
  on('ui.open', (_: any, e: any) => {
    abertos.push(e)

    return { value: { isPlaced: true } }
  })
  on('ui.toast', () => ({ value: undefined }))
  on('ui.selection', () => ({ value: { text: 'seleção do Mac' } }))
  on('prompt.submit', (_: any, e: any) => {
    enviados.push({ text: e.text, origin: e.origin })

    return { text: e.text }
  })
}

const props = (surface: string) =>
  ({ ...BANDA, surface, props: { hasSurvey: false, bodyColumns: 40, isFocused: false, scroll: { offset: 0, bodyRows: 5 }, view: {} } }) as any

test('divide listas, tabelas, títulos e código', () => {
  expect(
    dividir('# T\np1\np1b\n\n- a\n  cont\n1. b\n|x|y|\n|---|---|\n|1|2|\n```\nc\n\nd\n```\nfim'),
  ).toEqual(['# T', 'p1\np1b', '- a\n  cont', '1. b', '|x|y|', '|1|2|', '```\nc\n\nd\n```', 'fim'])
  expect(rotulo('- **A)** [doc](https://x.y) `z`')).toBe('- A) doc z')
  expect(montar('um\ndois', ' Aceito ')).toBe('> um\n> dois\n\nAceito')
})

test('escolhe e envia uma vez só, em cada tela', async ($, on) => {
  const enviados: any[] = []
  motor(on, enviados)
  for (const surface of ['desktop', 'vscode', 'mobile'] as const) {
    enviados.length = 0
    const banda = await $.ui.mount(props(surface))
    await banda.press({ key: 'abrir' })
    const ui = await $.ui.mount({ ...PANE, surface } as any)
    expect(await ui.find({ key: 't-c-0' })).toBeUndefined()
    expect(await ui.find({ key: 'aceito' })).toBeUndefined()
    await ui.press({ key: 't-f-1' })
    expect((await ui.find({ key: 't-f-1' }))?.text).toMatch(/☑ - A\) tema claro/)
    expect(enviados.length).toBe(0)
    await ui.press({ key: 'aceito' })
    expect(enviados.length).toBe(1)
    expect(enviados[0].text).toBe('> - **A)** tema claro\n\nAceito')
    expect(enviados[0].origin.asUser).toBe(true)
    expect(await ui.find({ key: 'aceito' })).toBeUndefined()

    await ui.press({ key: 't-f-1' })
    await ui.press({ key: 't-f-2' })
    await (ui as any).input({ key: 'texto', text: '' })
    expect(enviados.length).toBe(1)
    await (ui as any).input({ key: 'texto', text: 'pode seguir' })
    expect(enviados.length).toBe(2)
    expect(enviados[1].text).toBe(
      '> - **A)** tema claro\n> \n> - B) tema escuro\n\npode seguir',
    )
    await ui.press({ key: 'antiga' })
    expect((await ui.find({ key: 't-a-0' }))?.text).toMatch(/Resposta antiga/)
    await ui.unmount()
    await banda.unmount()
  }
})

test('dois toques ao mesmo tempo enviam uma vez', async ($, on) => {
  const enviados: any[] = []
  motor(on, enviados)
  const banda = await $.ui.mount(props('mobile'))
  await banda.press({ key: 'abrir' })
  const ui = await $.ui.mount({ ...PANE, surface: 'mobile' } as any)
  await ui.press({ key: 't-f-0' })
  await Promise.allSettled([ui.press({ key: 'aceito' }), ui.press({ key: 'aceito' })])
  expect(enviados.length).toBe(1)
  await ui.unmount()
  await banda.unmount()
})

test('a seleção do terminal não aparece no celular', async ($, on) => {
  const enviados: any[] = []
  motor(on, enviados)
  const cel = await $.ui.mount(props('mobile'))
  await cel.press({ key: 'abrir' })
  let ui = await $.ui.mount({ ...PANE, surface: 'mobile' } as any)
  expect(await ui.find({ type: 'Text', text: /seleção do Mac/ })).toBeUndefined()
  await ui.unmount()
  const term = await $.ui.mount(props('terminal'))
  await term.press({ key: 'abrir' })
  ui = await $.ui.mount({ ...PANE, surface: 'terminal' } as any)
  expect(await ui.find({ type: 'Text', text: /seleção do Mac/ })).toBeDefined()
  expect(enviados.length).toBe(0)
  await ui.unmount()
  await term.unmount()
  await cel.unmount()
})

test('menu do desktop envia o texto selecionado', async ($, on) => {
  const enviados: any[] = []
  motor(on, enviados)
  const ui = await $.ui.mount({
    plugin: 'responder-trecho',
    surface: 'desktop',
    component: 'ContextMenu',
    props: { selection: { text: 'opção A' } },
  } as any)
  await ui.press({ key: 'quero' })
  expect(enviados[0].text).toBe('> opção A\n\nQuero essa')
  await ui.press({ key: 'recuso' })
  expect(enviados[1].text).toBe('> opção A\n\nRecuso')
  await ui.press({ key: 'escrever' })
  expect(enviados.length).toBe(2)
  const painel = await $.ui.mount({ ...PANE, surface: 'desktop' } as any)
  expect(await painel.find({ type: 'Text', text: /▎ opção A/ })).toBeDefined()
  await (painel as any).input({ key: 'texto', text: 'explica melhor' })
  expect(enviados[2].text).toBe('> opção A\n\nexplica melhor')
  await painel.unmount()
  await ui.unmount()
})

test('lê número e texto do comando', () => {
  expect(lerPedido('3')).toEqual({ numeros: [3], texto: '' })
  expect(lerPedido(' 3, 5 pode ser ')).toEqual({ numeros: [3, 5], texto: 'pode ser' })
  expect(lerPedido('1 2 coisas')).toEqual({ numeros: [1], texto: '2 coisas' })
  expect(lerPedido('aceito')).toBeNull()
})

test('celular: lista no chat, pergunta e envia', async ($, on) => {
  const enviados: any[] = []
  const perguntas: any[] = []
  let resposta: string | null = 'mostra um exemplo'
  const abertos: any[] = []
  motor(on, enviados, abertos)
  // `$.ui.ask` passa pela ferramenta AskUserQuestion.
  on('tool.call', { tool: 'AskUserQuestion' }, (_: any, e: any): any => {
    perguntas.push(e)
    if (resposta === null) return { deny: 'dispensada' }
    const { questions } = e

    return { result: { questions, answers: { [questions[0].question]: resposta } } }
  })
  const roda = (args: string) =>
    ($ as any).command.run({
      command: 'responder',
      args,
      origin: { kind: 'bridge' },
      presentation: { isFullscreen: false, columns: 80 },
    })

  // O timer só dispara quando o teste solta, depois que o comando acabou.
  const timers: (() => void)[] = []
  on('clock.after', async (): Promise<any> => {
    await new Promise<void>(r => timers.push(r))

    return { value: undefined }
  })
  const chegou = async (n: number) => {
    await roda('?')
    expect(enviados.length).toBe(n - timers.length)
    timers.splice(0).forEach(solta => solta())
    for (let i = 0; i < 20 && enviados.length < n; i++) await roda('?')
    await roda('?')
    expect(enviados.length).toBe(n)
  }

  expect((await roda('2 oi')).text).toMatch(/fora da lista/)
  const l = await roda('')
  expect(l.text).toMatch(/2\. - A\) tema claro/)
  expect(abertos.length).toBe(0)
  expect(enviados.length).toBe(0)

  await roda('2 pode ser')
  await chegou(1)
  expect(perguntas.length).toBe(0)
  expect(enviados.map(x => x.text)).toEqual(['> - **A)** tema claro\n\npode ser'])

  await roda('3')
  await chegou(2)
  expect(perguntas.length).toBe(1)
  expect(enviados[1].text).toBe('> - B) tema escuro\n\nmostra um exemplo')

  resposta = null
  expect((await roda('3')).text).toMatch(/Cancelado/)
  expect((await roda('9 oi')).text).toMatch(/fora da lista/)
  expect((await roda('lista 2')).text).toMatch(/Resposta antiga/)
  await chegou(2)
})
