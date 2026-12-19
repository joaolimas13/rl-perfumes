import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { PackagePlus, SlidersHorizontal, Scissors, Download } from 'lucide-react'
import { db } from '../lib/db'
import { useCatalogo, descVar } from '../lib/hooks'
import { real, dataHora, csv, baixarArquivo, rotuloTipo } from '../lib/fmt'
import { Busca, Cabecalho, Chips, Foto, norm } from '../components/ui'
import { ModaisEstoque, type AcaoEstoque } from '../components/EstoqueModais'

const FILTROS = ['Todos', 'Repor', 'Zerados', 'Decants'] as const
const nomeMov: Record<string, string> = { entrada: 'Entrada', venda: 'Venda', ajuste: 'Ajuste', fracionamento: 'Fracionamento', perda: 'Perda', devolucao: 'Devolução', cancelamento: 'Cancelamento' }

export default function Estoque() {
  const cat = useCatalogo()
  const [aba, setAba] = useState<'Posição' | 'Movimentações'>('Posição')
  const [filtro, setFiltro] = useState<(typeof FILTROS)[number]>('Todos')
  const [busca, setBusca] = useState('')
  const [acao, setAcao] = useState<AcaoEstoque>(null)
  const movs = useLiveQuery(() => db.movimentos.orderBy('data').reverse().limit(200).toArray())

  const lista = useMemo(() => {
    const q = norm(busca)
    return (cat?.itens ?? [])
      .filter((i) => filtro === 'Todos' || (filtro === 'Repor' ? i.estoque <= i.estoqueMinimo && i.estoque > 0 : filtro === 'Zerados' ? i.estoque <= 0 : i.tipo === 'decant' || i.tipo === 'amostra'))
      .filter((i) => !q || norm(`${i.produto.marca} ${i.produto.nome} ${i.sku}`).includes(q))
      .sort((a, b) => a.produto.nome.localeCompare(b.produto.nome) || b.ml - a.ml)
  }, [cat, filtro, busca])

  if (!cat) return null
  const tot = cat.itens.reduce((s, i) => ({ un: s.un + Math.max(i.estoque, 0), custo: s.custo + Math.max(i.estoque, 0) * i.custo, venda: s.venda + Math.max(i.estoque, 0) * i.preco }), { un: 0, custo: 0, venda: 0 })

  function exportar() {
    const l: (string | number)[][] = [['Data', 'Tipo', 'Perfume', 'Variação', 'Qtd', 'Custo unit.', 'Obs']]
    for (const m of movs ?? []) {
      const i = cat!.itens.find((x) => x.id === m.variacaoId)
      l.push([dataHora(m.data), nomeMov[m.tipo], i?.produto.nome ?? '', i ? descVar(i) : '', m.qtd, Number(m.custoUnit.toFixed(2)), m.obs ?? ''])
    }
    baixarArquivo('rl-perfumes-movimentacoes.csv', csv(l), 'text/csv')
  }

  return (
    <div>
      <Cabecalho titulo="Estoque" sub="Entradas, ajustes, perdas e fracionamento" acoes={<button className="btn-claro" onClick={exportar}><Download size={16} /> CSV</button>} />
      <div className="mb-4 grid grid-cols-3 gap-2 sm:gap-3">
        {[['Unidades', String(tot.un)], ['Valor de custo', real(tot.custo)], ['Valor de venda', real(tot.venda)]].map(([r, v]) => (
          <div key={r} className="card p-3"><div className="rotulo text-[10px]">{r}</div><div className="titulo truncate text-xl sm:text-2xl">{v}</div></div>
        ))}
      </div>
      <div className="mb-3"><Chips opcoes={['Posição', 'Movimentações'] as const} valor={aba} onChange={setAba} /></div>

      {aba === 'Posição' ? (
        <>
          <div className="space-y-2">
            <Busca valor={busca} onChange={setBusca} placeholder="Buscar perfume ou SKU" />
            <Chips opcoes={FILTROS} valor={filtro} onChange={setFiltro} />
          </div>
          <div className="card mt-3 divide-y divide-creme-300/60 dark:divide-cafe-700/60">
            {lista.map((i) => (
              <div key={i.id} className="flex items-center gap-3 p-3">
                <Link to={`/produto/${i.produtoId}`} className="flex min-w-0 flex-1 items-center gap-3">
                  <Foto src={i.produto.fotos[0]} className="h-12 w-9 shrink-0 rounded-md" />
                  <div className="min-w-0">
                    <div className="truncate text-sm font-semibold">{i.produto.nome}</div>
                    <div className="truncate text-xs text-cafe-700/60 dark:text-creme-300/50">{rotuloTipo[i.tipo]} {i.ml} ml · custo {real(i.custo)}</div>
                  </div>
                </Link>
                <div className={`w-12 rounded-lg py-1 text-center text-lg font-bold ${i.estoque <= 0 ? 'bg-red-600/10 text-red-700 dark:text-red-400' : i.estoque <= i.estoqueMinimo ? 'bg-amber-500/15 text-amber-700 dark:text-amber-400' : ''}`}>{i.estoque}</div>
                <div className="flex gap-1">
                  <button className="btn-claro p-2" title="Entrada" onClick={() => setAcao({ tipo: 'entrada', item: i })}><PackagePlus size={16} /></button>
                  <button className="btn-claro p-2" title="Ajustar" onClick={() => setAcao({ tipo: 'ajuste', item: i })}><SlidersHorizontal size={16} /></button>
                  {(i.tipo === 'lacrado' || i.tipo === 'tester') && (
                    <button className="btn-claro hidden p-2 sm:inline-flex" title="Fracionar" onClick={() => setAcao({ tipo: 'fracionar', item: i, irmaos: cat.porProduto.get(i.produtoId) ?? [] })}><Scissors size={16} /></button>
                  )}
                </div>
              </div>
            ))}
            {!lista.length && <p className="p-8 text-center text-sm text-cafe-700/60">Nada aqui.</p>}
          </div>
        </>
      ) : (
        <div className="card divide-y divide-creme-300/60 dark:divide-cafe-700/60">
          {(movs ?? []).map((m) => {
            const i = cat.itens.find((x) => x.id === m.variacaoId)
            return (
              <div key={m.id} className="flex items-center gap-3 px-3 py-2.5 text-sm">
                <div className="min-w-0 flex-1">
                  <div className="truncate font-medium">{i ? `${i.produto.nome} ${descVar(i)}` : 'Item removido'}</div>
                  <div className="truncate text-xs text-cafe-700/60 dark:text-creme-300/50">{dataHora(m.data)} · {nomeMov[m.tipo]}{m.obs ? ` — ${m.obs}` : ''}</div>
                </div>
                <b className={m.qtd > 0 ? 'text-emerald-700 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'}>{m.qtd > 0 ? '+' : ''}{m.qtd}</b>
              </div>
            )
          })}
        </div>
      )}
      <ModaisEstoque acao={acao} fechar={() => setAcao(null)} />
    </div>
  )
}
