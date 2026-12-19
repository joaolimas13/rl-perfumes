import { useMemo, useState } from 'react'
import { ChevronLeft, ChevronRight, Plus, Trash2 } from 'lucide-react'
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { db, agora, auditar } from '../lib/db'
import { useDespesas, useVendas } from '../lib/hooks'
import { real, pct, chaveMes, nomeMes, mesAnterior, proximoMes, data, numero, paraInputDate, deInputDate } from '../lib/fmt'
import { Cabecalho, Campo, Modal, useUI } from '../components/ui'

const CATS = ['Embalagens', 'Frete', 'Marketing', 'Taxas de cartão', 'Decants (frascos/borrifadores)', 'Transporte', 'Internet/telefone', 'Pró-labore', 'Outros']

export default function Financeiro() {
  const vendas = useVendas()
  const despesas = useDespesas()
  const { toast, confirmar } = useUI()
  const [mes, setMes] = useState(chaveMes(agora()))
  const [nova, setNova] = useState<{ data: string; categoria: string; descricao: string; valor: string } | null>(null)

  const r = useMemo(() => {
    if (!vendas || !despesas) return null
    const ok = vendas.filter((v) => v.status === 'concluida')
    const calc = (m: string) => {
      const vs = ok.filter((v) => chaveMes(v.data) === m)
      const ds = despesas.filter((d) => chaveMes(d.data) === m)
      const receita = vs.reduce((s, v) => s + v.total, 0)
      const cmv = vs.reduce((s, v) => s + v.custoTotal, 0)
      const desp = ds.reduce((s, d) => s + d.valor, 0)
      return { vs, ds, receita, cmv, desp, bruto: receita - cmv, liquido: receita - cmv - desp }
    }
    const atual = calc(mes)
    const hist: { mes: string; Receita: number; Lucro: number }[] = []
    let m = mes
    for (let i = 0; i < 6; i++) { const c = calc(m); hist.unshift({ mes: nomeMes(m).slice(0, 3), Receita: c.receita, Lucro: c.liquido }); m = mesAnterior(m) }
    const agrupar = (f: (v: (typeof ok)[number]) => string) => {
      const g = new Map<string, number>()
      for (const v of atual.vs) g.set(f(v), (g.get(f(v)) ?? 0) + v.total)
      return [...g.entries()].sort((a, b) => b[1] - a[1])
    }
    const porCat = new Map<string, number>()
    for (const d of atual.ds) porCat.set(d.categoria, (porCat.get(d.categoria) ?? 0) + d.valor)
    return { atual, hist, pag: agrupar((v) => v.pagamento), canal: agrupar((v) => v.canal), porCat: [...porCat.entries()].sort((a, b) => b[1] - a[1]) }
  }, [vendas, despesas, mes])

  async function salvarDespesa() {
    if (!nova || numero(nova.valor) <= 0 || !nova.categoria) return toast('Informe categoria e valor', 'erro')
    const id = await db.despesas.add({ data: deInputDate(nova.data), categoria: nova.categoria, descricao: nova.descricao, valor: numero(nova.valor), criadoEm: agora(), atualizadoEm: agora() })
    await auditar('despesas', id, 'criar')
    setNova(null); toast('Despesa lançada')
  }

  if (!r) return null
  const { atual } = r
  const Barra = ({ l, total }: { l: [string, number][]; total: number }) => (
    <div className="space-y-2">
      {l.length ? l.map(([k, v]) => (
        <div key={k}>
          <div className="flex justify-between text-sm"><span>{k}</span><span className="font-semibold">{real(v)}</span></div>
          <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-creme-300 dark:bg-cafe-700"><div className="h-full rounded-full bg-ouro-500" style={{ width: `${total ? (v / total) * 100 : 0}%` }} /></div>
        </div>
      )) : <p className="text-sm text-cafe-700/60">Sem dados.</p>}
    </div>
  )
  const linhaDre = (r2: string, v: number, forte?: boolean, neg?: boolean) => (
    <div className={`flex justify-between py-1.5 ${forte ? 'border-t border-creme-300 font-bold dark:border-cafe-700' : ''}`}>
      <span>{r2}</span><span className={v < 0 ? 'text-red-600 dark:text-red-400' : ''}>{neg ? `− ${real(v)}` : real(v)}</span>
    </div>
  )

  return (
    <div className="space-y-5">
      <Cabecalho titulo="Financeiro" acoes={<button className="btn-ouro" onClick={() => setNova({ data: paraInputDate(agora()), categoria: 'Embalagens', descricao: '', valor: '' })}><Plus size={16} /> Despesa</button>} />
      <div className="flex items-center justify-center gap-1">
        <button className="btn-claro p-2" onClick={() => setMes(mesAnterior(mes))}><ChevronLeft size={16} /></button>
        <span className="w-44 text-center font-semibold">{nomeMes(mes)}</span>
        <button className="btn-claro p-2" disabled={mes >= chaveMes(agora())} onClick={() => setMes(proximoMes(mes))}><ChevronRight size={16} /></button>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <div className="card p-4 text-sm">
          <h2 className="titulo mb-2 text-xl">Resultado do mês</h2>
          {linhaDre('Receita de vendas', atual.receita)}
          {linhaDre('Custo dos perfumes vendidos', atual.cmv, false, true)}
          {linhaDre('Lucro bruto', atual.bruto, true)}
          {linhaDre('Despesas', atual.desp, false, true)}
          {linhaDre('Lucro líquido', atual.liquido, true)}
          <div className="mt-2 grid grid-cols-2 gap-2 text-xs">
            <div className="rounded-xl bg-creme-200/60 p-2 dark:bg-cafe-800">Margem bruta <b className="block text-base">{pct(atual.receita ? atual.bruto / atual.receita : 0)}</b></div>
            <div className="rounded-xl bg-creme-200/60 p-2 dark:bg-cafe-800">Margem líquida <b className="block text-base">{pct(atual.receita ? atual.liquido / atual.receita : 0)}</b></div>
          </div>
        </div>
        <div className="card p-4">
          <h2 className="titulo mb-2 text-xl">Últimos 6 meses</h2>
          <div className="h-56">
            <ResponsiveContainer>
              <BarChart data={r.hist} margin={{ left: -14, right: 4 }}>
                <CartesianGrid vertical={false} stroke="currentColor" strokeOpacity={0.08} />
                <XAxis dataKey="mes" tick={{ fontSize: 11, fill: 'currentColor', opacity: 0.6 }} tickLine={false} axisLine={false} />
                <YAxis tick={{ fontSize: 10, fill: 'currentColor', opacity: 0.6 }} tickLine={false} axisLine={false} tickFormatter={(v) => (Math.abs(v) >= 1000 ? `${v / 1000}k` : v)} />
                <Tooltip formatter={(v) => real(Number(v))} contentStyle={{ borderRadius: 12, border: 'none', color: '#1c1815' }} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="Receita" fill="#dcbd7a" radius={[4, 4, 0, 0]} maxBarSize={26} />
                <Bar dataKey="Lucro" fill="#7a5c2b" radius={[4, 4, 0, 0]} maxBarSize={26} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      <div className="grid gap-5 md:grid-cols-3">
        <div className="card p-4"><h2 className="titulo mb-3 text-xl">Formas de pagamento</h2><Barra l={r.pag} total={atual.receita} /></div>
        <div className="card p-4"><h2 className="titulo mb-3 text-xl">Canais de venda</h2><Barra l={r.canal} total={atual.receita} /></div>
        <div className="card p-4"><h2 className="titulo mb-3 text-xl">Despesas por categoria</h2><Barra l={r.porCat} total={atual.desp} /></div>
      </div>

      <div className="card p-4">
        <h2 className="titulo mb-2 text-xl">Despesas lançadas</h2>
        {atual.ds.length ? (
          <div className="divide-y divide-creme-300/60 dark:divide-cafe-700/60">
            {atual.ds.map((d) => (
              <div key={d.id} className="flex items-center gap-3 py-2 text-sm">
                <span className="w-20 text-xs text-cafe-700/60 dark:text-creme-300/50">{data(d.data)}</span>
                <span className="flex-1 truncate">{d.categoria}{d.descricao ? ` · ${d.descricao}` : ''}</span>
                <b>{real(d.valor)}</b>
                <button className="p-1 text-red-600" onClick={async () => {
                  if (!(await confirmar({ titulo: 'Excluir despesa?', ok: 'Excluir', perigo: true }))) return
                  await db.despesas.update(d.id!, { excluidoEm: agora() }); await auditar('despesas', d.id!, 'excluir'); toast('Despesa excluída')
                }}><Trash2 size={15} /></button>
              </div>
            ))}
          </div>
        ) : <p className="text-sm text-cafe-700/60">Nenhuma despesa neste mês.</p>}
      </div>

      <Modal aberto={!!nova} fechar={() => setNova(null)} titulo="Nova despesa">
        {nova && (
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <Campo rotulo="Valor R$"><input autoFocus inputMode="decimal" className="campo" value={nova.valor} onChange={(e) => setNova({ ...nova, valor: e.target.value })} /></Campo>
              <Campo rotulo="Data"><input type="date" className="campo" value={nova.data} onChange={(e) => setNova({ ...nova, data: e.target.value })} /></Campo>
            </div>
            <Campo rotulo="Categoria">
              <input className="campo" list="cats" value={nova.categoria} onChange={(e) => setNova({ ...nova, categoria: e.target.value })} />
              <datalist id="cats">{CATS.map((c) => <option key={c} value={c} />)}</datalist>
            </Campo>
            <Campo rotulo="Descrição"><input className="campo" value={nova.descricao} onChange={(e) => setNova({ ...nova, descricao: e.target.value })} /></Campo>
            <button className="btn-ouro w-full py-3" onClick={salvarDespesa}>Lançar despesa</button>
          </div>
        )}
      </Modal>
    </div>
  )
}
