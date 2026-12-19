import { useLiveQuery } from 'dexie-react-hooks'
import { db, type Produto, type Variacao } from './db'

export interface Item extends Variacao { produto: Produto }

/** Catálogo completo (sem excluídos) com variações agrupadas. */
export function useCatalogo() {
  return useLiveQuery(async () => {
    const [ps, vs] = await Promise.all([db.produtos.toArray(), db.variacoes.toArray()])
    const produtos = ps.filter((p) => !p.excluidoEm)
    const porProduto = new Map<number, Variacao[]>()
    for (const v of vs) {
      if (v.excluidoEm) continue
      const l = porProduto.get(v.produtoId) ?? []
      l.push(v)
      porProduto.set(v.produtoId, l)
    }
    for (const l of porProduto.values()) l.sort((a, b) => ordemTipo(a) - ordemTipo(b) || b.ml - a.ml)
    const mapa = new Map(produtos.map((p) => [p.id!, p]))
    const itens: Item[] = vs.filter((v) => !v.excluidoEm && mapa.has(v.produtoId)).map((v) => ({ ...v, produto: mapa.get(v.produtoId)! }))
    return { produtos, porProduto, mapa, itens }
  })
}

const ordemTipo = (v: Variacao) => ({ lacrado: 0, tester: 1, decant: 2, amostra: 3 })[v.tipo]

export const useClientes = () => useLiveQuery(async () => (await db.clientes.orderBy('nome').toArray()).filter((c) => !c.excluidoEm))
export const useVendas = () => useLiveQuery(() => db.vendas.orderBy('data').reverse().toArray())
export const useDespesas = () => useLiveQuery(async () => (await db.despesas.orderBy('data').reverse().toArray()).filter((d) => !d.excluidoEm))
export const useFornecedores = () => useLiveQuery(async () => (await db.fornecedores.orderBy('nome').toArray()).filter((f) => !f.excluidoEm))

export const descVar = (v: Variacao) => `${v.tipo === 'lacrado' ? '' : v.tipo === 'decant' ? 'Decant ' : v.tipo === 'tester' ? 'Tester ' : 'Amostra '}${v.ml} ml`
