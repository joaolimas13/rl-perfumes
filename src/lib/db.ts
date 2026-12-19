import Dexie, { type Table } from 'dexie'

export type Genero = 'masculino' | 'feminino' | 'unissex'
export type Concentracao = 'Extrait' | 'Parfum' | 'EDP' | 'EDT' | 'EDC'
export type StatusProduto = 'ativo' | 'inativo' | 'esgotado' | 'sob encomenda'
export type TipoVariacao = 'lacrado' | 'tester' | 'amostra' | 'decant'
export type TipoMov = 'entrada' | 'venda' | 'ajuste' | 'fracionamento' | 'perda' | 'devolucao' | 'cancelamento'
export type FormaPagamento = 'Pix' | 'Dinheiro' | 'Crédito' | 'Débito' | 'Fiado'
export type Canal = 'WhatsApp' | 'Instagram' | 'Presencial' | 'Outro'

interface Base {
  id?: number
  criadoEm: number
  atualizadoEm: number
  excluidoEm?: number | null
}

export interface Produto extends Base {
  sku: string
  marca: string
  nome: string
  linha?: string
  ano?: number
  concentracao: Concentracao
  genero: Genero
  familia: string
  notasTopo: string
  notasCoracao: string
  notasFundo: string
  projecao?: number // 1-5
  fixacao?: number // 1-5
  ocasioes: string[]
  origem?: string
  fornecedorId?: number
  ean?: string
  fotos: string[] // URL ou dataURL
  descricao: string
  tags: string[]
  status: StatusProduto
}

export interface Variacao extends Base {
  produtoId: number
  tipo: TipoVariacao
  ml: number
  sku: string
  preco: number
  custo: number // custo médio unitário
  estoque: number
  estoqueMinimo: number
}

export interface Movimento {
  id?: number
  variacaoId: number
  produtoId: number
  tipo: TipoMov
  qtd: number // + entra, - sai
  custoUnit: number
  data: number
  obs?: string
  vendaId?: number
}

export interface ItemVenda {
  variacaoId: number
  produtoId: number
  descricao: string
  qtd: number
  precoUnit: number
  custoUnit: number
}

export interface Venda extends Base {
  numero: number
  data: number
  clienteId?: number
  itens: ItemVenda[]
  desconto: number
  frete: number
  pagamento: FormaPagamento
  canal: Canal
  status: 'concluida' | 'cancelada'
  total: number
  custoTotal: number
  obs?: string
  pago: boolean
}

export interface Cliente extends Base {
  nome: string
  telefone: string
  instagram?: string
  aniversario?: string // dd/mm
  cidade?: string
  preferencias: string
  obs?: string
}

export interface Fornecedor extends Base {
  nome: string
  contato?: string
  telefone?: string
  obs?: string
}

export interface Despesa extends Base {
  data: number
  categoria: string
  descricao: string
  valor: number
}

export interface Auditoria {
  id?: number
  tabela: string
  registroId: number
  acao: 'criar' | 'editar' | 'excluir' | 'restaurar' | 'cancelar'
  antes?: unknown
  depois?: unknown
  data: number
}

export interface Config {
  chave: string
  valor: unknown
}

class RLDB extends Dexie {
  produtos!: Table<Produto, number>
  variacoes!: Table<Variacao, number>
  movimentos!: Table<Movimento, number>
  vendas!: Table<Venda, number>
  clientes!: Table<Cliente, number>
  fornecedores!: Table<Fornecedor, number>
  despesas!: Table<Despesa, number>
  auditoria!: Table<Auditoria, number>
  config!: Table<Config, string>

  constructor() {
    super('rl-perfumes')
    this.version(1).stores({
      produtos: '++id, sku, marca, nome, status, genero, familia, excluidoEm',
      variacoes: '++id, produtoId, sku, tipo, excluidoEm',
      movimentos: '++id, variacaoId, produtoId, tipo, data, vendaId',
      vendas: '++id, numero, data, clienteId, status, excluidoEm',
      clientes: '++id, nome, telefone, excluidoEm',
      fornecedores: '++id, nome, excluidoEm',
      despesas: '++id, data, categoria, excluidoEm',
      auditoria: '++id, tabela, registroId, data',
      config: 'chave',
    })
  }
}

export const db = new RLDB()

export const agora = () => Date.now()

export async function auditar(tabela: string, registroId: number, acao: Auditoria['acao'], antes?: unknown, depois?: unknown) {
  await db.auditoria.add({ tabela, registroId, acao, antes, depois, data: agora() })
}

export const ativos = <T extends { excluidoEm?: number | null }>(l: T[]) => l.filter((x) => !x.excluidoEm)

export function gerarSku(marca: string, nome: string, ml?: number, tipo?: TipoVariacao) {
  const limpa = (s: string, n: number) =>
    s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(0, n)
  const base = `${limpa(marca, 3)}-${limpa(nome, 5)}`
  if (!tipo) return base
  const t = { lacrado: 'L', tester: 'T', amostra: 'A', decant: 'D' }[tipo]
  return `${base}-${t}${ml ?? ''}`
}

/** Aplica um movimento de estoque, recalculando custo médio nas entradas. */
export async function movimentar(m: Omit<Movimento, 'id' | 'data'> & { data?: number }) {
  return db.transaction('rw', db.variacoes, db.movimentos, async () => {
    const v = await db.variacoes.get(m.variacaoId)
    if (!v) throw new Error('Variação não encontrada')
    let custo = v.custo
    if (m.qtd > 0 && (m.tipo === 'entrada' || m.tipo === 'fracionamento') && m.custoUnit > 0) {
      const saldo = Math.max(v.estoque, 0)
      custo = saldo + m.qtd > 0 ? (saldo * v.custo + m.qtd * m.custoUnit) / (saldo + m.qtd) : m.custoUnit
    }
    await db.variacoes.update(m.variacaoId, { estoque: v.estoque + m.qtd, custo, atualizadoEm: agora() })
    await db.movimentos.add({ ...m, data: m.data ?? agora() })
  })
}

export async function proximoNumeroVenda() {
  const ultima = await db.vendas.orderBy('numero').last()
  return (ultima?.numero ?? 0) + 1
}

export async function registrarVenda(v: Omit<Venda, 'id' | 'numero' | 'criadoEm' | 'atualizadoEm' | 'status' | 'total' | 'custoTotal'>) {
  return db.transaction('rw', [db.vendas, db.variacoes, db.movimentos, db.auditoria], async () => {
    const subtotal = v.itens.reduce((s, i) => s + i.qtd * i.precoUnit, 0)
    const custoTotal = v.itens.reduce((s, i) => s + i.qtd * i.custoUnit, 0)
    const total = Math.max(subtotal - v.desconto + v.frete, 0)
    const numero = await proximoNumeroVenda()
    const id = await db.vendas.add({ ...v, numero, status: 'concluida', total, custoTotal, criadoEm: agora(), atualizadoEm: agora() })
    for (const i of v.itens) {
      await movimentar({ variacaoId: i.variacaoId, produtoId: i.produtoId, tipo: 'venda', qtd: -i.qtd, custoUnit: i.custoUnit, vendaId: id, data: v.data })
    }
    await auditar('vendas', id, 'criar', undefined, { numero, total })
    return id
  })
}

export async function cancelarVenda(id: number, motivo: string) {
  return db.transaction('rw', [db.vendas, db.variacoes, db.movimentos, db.auditoria], async () => {
    const v = await db.vendas.get(id)
    if (!v || v.status === 'cancelada') return
    await db.vendas.update(id, { status: 'cancelada', obs: [v.obs, `Cancelada: ${motivo}`].filter(Boolean).join(' | '), atualizadoEm: agora() })
    for (const i of v.itens) {
      await movimentar({ variacaoId: i.variacaoId, produtoId: i.produtoId, tipo: 'cancelamento', qtd: i.qtd, custoUnit: i.custoUnit, vendaId: id, obs: motivo })
    }
    await auditar('vendas', id, 'cancelar', { status: v.status }, { status: 'cancelada', motivo })
  })
}

/** Abre um frasco (lacrado/tester) e gera decants, distribuindo o custo pelo volume. */
export async function fracionar(origemId: number, destinos: { variacaoId: number; qtd: number }[], obs?: string) {
  return db.transaction('rw', db.variacoes, db.movimentos, async () => {
    const origem = await db.variacoes.get(origemId)
    if (!origem) throw new Error('Frasco não encontrado')
    if (origem.estoque < 1) throw new Error('Sem estoque do frasco de origem')
    const custoMl = origem.custo / origem.ml
    let usado = 0
    for (const d of destinos) {
      const dv = await db.variacoes.get(d.variacaoId)
      if (!dv || d.qtd <= 0) continue
      usado += dv.ml * d.qtd
    }
    if (usado > origem.ml) throw new Error(`Volume excede o frasco (${usado} ml de ${origem.ml} ml)`)
    await movimentar({ variacaoId: origemId, produtoId: origem.produtoId, tipo: 'fracionamento', qtd: -1, custoUnit: origem.custo, obs: obs ?? `Fracionado em decants (${usado} ml)` })
    for (const d of destinos) {
      const dv = await db.variacoes.get(d.variacaoId)
      if (!dv || d.qtd <= 0) continue
      await movimentar({ variacaoId: d.variacaoId, produtoId: dv.produtoId, tipo: 'fracionamento', qtd: d.qtd, custoUnit: custoMl * dv.ml + 2.5, obs: 'Gerado por fracionamento (inclui R$ 2,50 de frasco/borrifador)' })
    }
  })
}

export async function getConfig<T>(chave: string, padrao: T): Promise<T> {
  const c = await db.config.get(chave)
  return (c?.valor as T) ?? padrao
}
export const setConfig = (chave: string, valor: unknown) => db.config.put({ chave, valor })
