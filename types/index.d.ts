export type Resposta = { id: string; trechos: string[] }

export type Vista = {
  respostas: Resposta[]
  atual: number
  pagina: number
  marcados: number[]
  citado: string | null
}

/** Os trechos numerados que o `/responder` mostrou por último no chat. */
export type Lista = { trechos: string[] }

declare module 'claude-code' {
  interface PluginState {
    'responder-trecho': { vista: Shaped<Vista>; lista: Shaped<Lista> }
  }
}
