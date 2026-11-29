/** Divide o markdown de uma resposta em trechos que dá para escolher. */
export function dividir(md: string): string[] {
  const saida: string[] = []
  let atual: string[] = []
  let cerca = ''
  const fecha = () => {
    const t = atual.join('\n').trim()
    if (t !== '') saida.push(t)
    atual = []
  }

  for (const linha of md.split('\n')) {
    const marca = /^\s*(```|~~~)/.exec(linha)?.[1]
    if (cerca !== '') {
      atual.push(linha)
      if (marca === cerca) {
        cerca = ''
        fecha()
      }
    } else if (marca !== undefined) {
      fecha()
      cerca = marca
      atual.push(linha)
    } else if (linha.trim() === '' || /^\s*(-{3,}|\*{3,}|_{3,})\s*$/.test(linha)) {
      fecha()
    } else if (/^\s*\|.*\|\s*$/.test(linha)) {
      fecha()
      if (!/^[\s|:-]+$/.test(linha)) saida.push(linha.trim())
    } else if (/^#{1,6}\s/.test(linha)) {
      fecha()
      saida.push(linha.trim())
    } else {
      if (/^\s*([-*+]|\d+[.)])\s+/.test(linha)) fecha()
      atual.push(linha)
    }
  }
  fecha()

  return saida
}

/** O trecho em uma linha, sem marcação, para o botão da lista. */
export function rotulo(trecho: string, max = 140): string {
  const limpo = trecho
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/\*\*|`+|^#{1,6}\s+/gm, '')
    .replace(/\s+/g, ' ')
    .trim()
  const letras = Array.from(limpo)

  return letras.length > max ? `${letras.slice(0, max - 1).join('')}…` : limpo
}

/** A mensagem enviada: o trecho citado e, embaixo, a resposta. */
export function montar(trecho: string, resposta: string): string {
  return `${trecho.trim().replace(/^/gm, '> ')}\n\n${resposta.trim()}`
}

/** `3`, `3,5`, `3 texto` ou `3,5 texto`: os números (de 1) e o texto. */
export function lerPedido(args: string): { numeros: number[]; texto: string } | null {
  const m = /^(\d+(?:\s*,\s*\d+)*)(?:\s+([\s\S]+))?$/.exec(args.trim())
  if (m?.[1] === undefined) return null

  return { numeros: [...new Set(m[1].split(',').map(Number))], texto: m[2]?.trim() ?? '' }
}
