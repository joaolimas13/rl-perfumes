const TZ = 'America/Sao_Paulo'

const brl = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })
export const real = (v: number) => brl.format(Number.isFinite(v) ? v : 0)
export const pct = (v: number) => `${(Number.isFinite(v) ? v * 100 : 0).toFixed(1).replace('.', ',')}%`

export const data = (t: number) => new Date(t).toLocaleDateString('pt-BR', { timeZone: TZ })
export const dataHora = (t: number) =>
  new Date(t).toLocaleString('pt-BR', { timeZone: TZ, day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })
export const hora = (t: number) => new Date(t).toLocaleTimeString('pt-BR', { timeZone: TZ, hour: '2-digit', minute: '2-digit' })

/** Partes da data no fuso de São Paulo. */
export function partes(t: number) {
  const p = new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date(t))
  const g = (k: string) => Number(p.find((x) => x.type === k)!.value)
  return { ano: g('year'), mes: g('month'), dia: g('day') }
}
export const chaveDia = (t: number) => {
  const { ano, mes, dia } = partes(t)
  return `${ano}-${String(mes).padStart(2, '0')}-${String(dia).padStart(2, '0')}`
}
export const chaveMes = (t: number) => chaveDia(t).slice(0, 7)

/** Início do dia (00:00 em São Paulo, UTC-3) para uma chave aaaa-mm-dd. */
export const inicioDia = (chave: string) => new Date(`${chave}T00:00:00-03:00`).getTime()
export const inicioMes = (chaveM: string) => inicioDia(`${chaveM}-01`)
export function proximoMes(chaveM: string) {
  const [a, m] = chaveM.split('-').map(Number)
  return m === 12 ? `${a + 1}-01` : `${a}-${String(m + 1).padStart(2, '0')}`
}
export function mesAnterior(chaveM: string) {
  const [a, m] = chaveM.split('-').map(Number)
  return m === 1 ? `${a - 1}-12` : `${a}-${String(m - 1).padStart(2, '0')}`
}
export const nomeMes = (chaveM: string) => {
  const [a, m] = chaveM.split('-').map(Number)
  const n = new Date(a, m - 1, 15).toLocaleDateString('pt-BR', { month: 'long' })
  return `${n[0].toUpperCase()}${n.slice(1)} de ${a}`
}

/** Converte "dd/mm/aaaa" ⇄ input date (aaaa-mm-dd). */
export const paraInputDate = (t: number) => chaveDia(t)
export const deInputDate = (s: string) => new Date(`${s}T12:00:00-03:00`).getTime()

export const soDigitos = (s: string) => s.replace(/\D/g, '')
export function linkWhats(tel: string, texto?: string) {
  let d = soDigitos(tel)
  if (d.length <= 11) d = '55' + d
  return `https://wa.me/${d}${texto ? `?text=${encodeURIComponent(texto)}` : ''}`
}
export function telefone(t: string) {
  const d = soDigitos(t)
  if (d.length === 11) return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`
  if (d.length === 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`
  return t
}

export const numero = (s: string) => {
  const n = Number(String(s).replace(/\./g, '').replace(',', '.'))
  return Number.isFinite(n) ? n : 0
}

export function baixarArquivo(nome: string, conteudo: string | Blob, tipo = 'text/plain') {
  const blob = conteudo instanceof Blob ? conteudo : new Blob([conteudo], { type: tipo })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = nome
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export function csv(linhas: (string | number | null | undefined)[][]) {
  const esc = (v: unknown) => {
    const s = v == null ? '' : typeof v === 'number' ? String(v).replace('.', ',') : String(v)
    return /[;"\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
  }
  return '\ufeff' + linhas.map((l) => l.map(esc).join(';')).join('\r\n')
}

export const rotuloTipo: Record<string, string> = { lacrado: 'Frasco lacrado', tester: 'Tester', amostra: 'Amostra', decant: 'Decant' }
