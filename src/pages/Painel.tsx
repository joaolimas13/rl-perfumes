import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis, YAxis, CartesianGrid } from 'recharts'
import { AlertTriangle, Cake, ShoppingBag, Sparkles, TrendingUp, TrendingDown, HandCoins } from 'lucide-react'
import { useCatalogo, useClientes, useVendas, useDespesas, descVar } from '../lib/hooks'
import { real, pct, chaveMes, chaveDia, mesAnterior, nomeMes, partes, linkWhats } from '../lib/fmt'
import { carregarDemo } from '../lib/demo'
import { agora } from '../lib/db'
import { Foto, useUI } from '../components/ui'

export default function Painel() {
  const cat = useCatalogo()
  const vendas = useVendas()
  const clientes = useClientes()
  const despesas = useDespesas()
  const { toast } = useUI()
  const [carregando, setCarregando] = useState(false)

  const r = useMemo(() => {
    if (!vendas || !despesas) return null
    const ok = vendas.filter((v) => v.status === 'concluida')
    const mes = chaveMes(agora())
    const ant = mesAnterior(mes)
    const doMes = (m: string) => ok.filter((v) => chaveMes(v.data) === m)
    const resumo = (m: string) => {
      const l = doMes(m)
      const fat = l.reduce((s, v) => s + v.total, 0)
      const custo = l.reduce((s, v) => s + v.custoTotal, 0)
      const desp = despesas.filter((d) => chaveMes(d.data) === m).reduce((s, d) => s + d.valor, 0)
      return { fat, lucro: fat - custo - desp, bruto: fat - custo, n: l.length, ticket: l.length ? fat / l.length : 0, desp }
    }
    const atual = resumo(mes), anterior = resumo(ant)
    const dias: { dia: string; total: number }[] = []
    for (let i = 29; i >= 0; i--) {
      const k = chaveDia(agora() - i * 86400000)
      dias.push({ dia: k.slice(8) + '/' + k.slice(5, 7), total: ok.filter((v) => chaveDia(v.data) === k).reduce((s, v) => s + v.total, 0) })
    }
    const hoje = ok.filter((v) => chaveDia(v.data) === chaveDia(agora()))
    const top = new Map<string, { nome: string; qtd: number; total: number }>()
    for (const v of doMes(mes)) for (const i of v.itens) {
      const t = top.get(i.descricao) ?? { nome: i.descricao, qtd: 0, total: 0 }
      t.qtd += i.qtd; t.total += i.qtd * i.precoUnit; top.set(i.descricao, t)
    }
    const aReceber = ok.filter((v) => !v.pago)
    return { mes, atual, anterior, dias, hoje: { n: hoje.length, total: hoje.reduce((s, v) => s + v.total, 0) }, top: [...top.values()].sort((a, b) => b.total - a.total).slice(0, 5), aReceber }
  }, [vendas, despesas])

  const baixo = useMemo(() => (cat?.itens ?? []).filter((i) => i.produto.status !== 'inativo' && i.estoque <= i.estoqueMinimo).sort((a, b) => a.estoque - b.estoque), [cat])
  const valorEstoque = useMemo(() => (cat?.itens ?? []).reduce((s, i) => s + Math.max(i.estoque, 0) * i.custo, 0), [cat])

  const aniversarios = useMemo(() => {
    const { ano } = partes(agora())
    return (clientes ?? []).flatMap((c) => {
      if (!c.aniversario) return []
      const [d, m] = c.aniversario.split('/').map(Number)
      if (!d || !m) return []
      let t = new Date(`${ano}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}T12:00:00-03:00`).getTime()
      if (t < agora() - 86400000) t = new Date(`${ano + 1}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}T12:00:00-03:00`).getTime()
      const falta = Math.ceil((t - agora()) / 86400000)
      return falta <= 15 ? [{ c, falta }] : []
    }).sort((a, b) => a.falta - b.falta)
  }, [clientes])

  if (!cat || !r) return null

  if (!cat.produtos.length && !vendas!.length)
    return (
      <div className="mx-auto max-w-lg pt-6 text-center">
        <img src={`${import.meta.env.BASE_URL}logo.png`} className="mx-auto w-56" alt="RL Perfumes" />
        <div className="linha-ouro my-6" />
        <h1 className="titulo text-3xl">Bem-vindo à gestão da RL Perfumes</h1>
        <p className="mt-2 text-sm text-cafe-700 dark:text-creme-300">Seus dados ficam salvos neste aparelho e funcionam mesmo sem internet. Faça backups em Ajustes.</p>
        <div className="mt-8 flex flex-col gap-3">
          <button className="btn-ouro py-3.5" disabled={carregando} onClick={async () => { setCarregando(true); await carregarDemo(); toast('Demonstração carregada'); setCarregando(false) }}>
            <Sparkles size={18} /> Explorar com perfumes de demonstração
          </button>
          <Link to="/produto/novo" className="btn-claro py-3.5">Começar do zero: cadastrar primeiro perfume</Link>
        </div>
      </div>
    )

  const variacao = (a: number, b: number) => (b ? (a - b) / b : 0)
  const Stat = ({ rotulo, valor, comp, ant }: { rotulo: string; valor: string; comp?: number; ant?: number }) => {
    const v = comp != null && ant != null ? variacao(comp, ant) : null
    return (
      <div className="card p-4">
        <div className="rotulo">{rotulo}</div>
        <div className="titulo mt-1 text-[26px] leading-none sm:text-3xl">{valor}</div>
        {v != null && ant! > 0 && (
          <div className={`mt-1.5 flex items-center gap-1 text-xs ${v >= 0 ? 'text-emerald-700 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'}`}>
            {v >= 0 ? <TrendingUp size={13} /> : <TrendingDown size={13} />} {pct(Math.abs(v))} vs mês anterior
          </div>
        )}
      </div>
    )
  }

  return (
    <div className="space-y-5">
      <div className="flex items-end justify-between gap-3">
        <div>
          <div className="rotulo">{nomeMes(r.mes)}</div>
          <h1 className="titulo text-3xl sm:text-4xl">Painel</h1>
        </div>
        <Link to="/vender" className="btn-ouro hidden sm:inline-flex"><ShoppingBag size={16} /> Nova venda</Link>
      </div>

      <Link to="/vendas" className="card flex items-center justify-between bg-gradient-to-r from-cafe-900 to-cafe-800 p-4 text-creme-100 dark:from-cafe-900 dark:to-cafe-800">
        <div><div className="text-[11px] font-semibold uppercase tracking-[.14em] text-ouro-300">Hoje</div><div className="titulo text-3xl">{real(r.hoje.total)}</div></div>
        <div className="text-right text-sm text-creme-200">{r.hoje.n} {r.hoje.n === 1 ? 'venda' : 'vendas'}</div>
      </Link>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat rotulo="Faturamento" valor={real(r.atual.fat)} comp={r.atual.fat} ant={r.anterior.fat} />
        <Stat rotulo="Lucro líquido" valor={real(r.atual.lucro)} comp={r.atual.lucro} ant={r.anterior.lucro} />
        <Stat rotulo="Vendas" valor={String(r.atual.n)} comp={r.atual.n} ant={r.anterior.n} />
        <Stat rotulo="Ticket médio" valor={real(r.atual.ticket)} />
      </div>

      <div className="grid gap-5 lg:grid-cols-3">
        <div className="card p-4 lg:col-span-2">
          <div className="mb-3 flex items-baseline justify-between"><h2 className="titulo text-xl">Últimos 30 dias</h2><span className="text-xs text-cafe-700/70 dark:text-creme-300/60">margem bruta do mês {pct(r.atual.fat ? r.atual.bruto / r.atual.fat : 0)}</span></div>
          <div className="h-52">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={r.dias} margin={{ left: -18, right: 4, top: 4 }}>
                <CartesianGrid vertical={false} stroke="currentColor" strokeOpacity={0.08} />
                <XAxis dataKey="dia" tick={{ fontSize: 10, fill: 'currentColor', opacity: 0.6 }} interval={4} tickLine={false} axisLine={false} />
                <YAxis tick={{ fontSize: 10, fill: 'currentColor', opacity: 0.6 }} tickLine={false} axisLine={false} tickFormatter={(v) => (v >= 1000 ? `${v / 1000}k` : v)} />
                <Tooltip cursor={{ fill: 'rgba(184,145,74,.12)' }} formatter={(v) => [real(Number(v)), 'Vendido']} contentStyle={{ borderRadius: 12, border: 'none', boxShadow: '0 8px 24px rgba(0,0,0,.15)', color: '#1c1815' }} />
                <Bar dataKey="total" fill="#b8914a" radius={[5, 5, 0, 0]} maxBarSize={22} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card p-4">
          <h2 className="titulo mb-2 text-xl">Mais vendidos no mês</h2>
          {r.top.length ? (
            <ol className="space-y-2">
              {r.top.map((t, i) => (
                <li key={t.nome} className="flex items-center gap-3 text-sm">
                  <span className="titulo w-5 text-lg text-ouro-500">{i + 1}</span>
                  <span className="flex-1 truncate">{t.nome}</span>
                  <span className="text-xs text-cafe-700/70 dark:text-creme-300/60">{t.qtd}×</span>
                  <span className="font-semibold">{real(t.total)}</span>
                </li>
              ))}
            </ol>
          ) : <p className="text-sm text-cafe-700/70">Nenhuma venda este mês ainda.</p>}
          <div className="linha-ouro my-4" />
          <div className="flex justify-between text-sm"><span>Estoque a preço de custo</span><b>{real(valorEstoque)}</b></div>
          <div className="mt-1 flex justify-between text-sm"><span>Despesas do mês</span><b>{real(r.atual.desp)}</b></div>
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-3">
        <div className="card p-4">
          <h2 className="titulo mb-2 flex items-center gap-2 text-xl"><AlertTriangle size={18} className="text-amber-600" /> Repor estoque</h2>
          {baixo.length ? (
            <ul className="divide-y divide-creme-300/60 dark:divide-cafe-700/60">
              {baixo.slice(0, 6).map((i) => (
                <li key={i.id}>
                  <Link to={`/produto/${i.produtoId}`} className="flex items-center gap-3 py-2 text-sm">
                    <Foto src={i.produto.fotos[0]} className="h-10 w-8 rounded-md" />
                    <span className="flex-1 truncate">{i.produto.nome} <span className="text-cafe-700/60 dark:text-creme-300/50">{descVar(i)}</span></span>
                    <span className={`rounded-full px-2 py-0.5 text-xs font-bold ${i.estoque <= 0 ? 'bg-red-600/10 text-red-700 dark:text-red-400' : 'bg-amber-500/15 text-amber-700 dark:text-amber-400'}`}>{i.estoque}</span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : <p className="text-sm text-cafe-700/70 dark:text-creme-300/60">Tudo acima do mínimo. 👌</p>}
        </div>

        <div className="card p-4">
          <h2 className="titulo mb-2 flex items-center gap-2 text-xl"><Cake size={18} className="text-ouro-500" /> Aniversariantes</h2>
          {aniversarios.length ? (
            <ul className="space-y-2">
              {aniversarios.map(({ c, falta }) => (
                <li key={c.id} className="flex items-center justify-between text-sm">
                  <span>{c.nome} <span className="text-cafe-700/60 dark:text-creme-300/50">· {c.aniversario}</span></span>
                  {c.telefone ? (
                    <a className="text-xs font-semibold text-ouro-700 underline dark:text-ouro-300" target="_blank" rel="noreferrer"
                      href={linkWhats(c.telefone, `Oi, ${c.nome.split(' ')[0]}! ${falta <= 0 ? 'Feliz aniversário' : 'Seu aniversário está chegando'} 🎉 A RL Perfumes separou uma condição especial pra você. Quer ver as novidades?`)}>
                      {falta <= 0 ? 'hoje 🎉' : `em ${falta}d`} · parabenizar
                    </a>
                  ) : <span className="text-xs">{falta <= 0 ? 'hoje' : `em ${falta}d`}</span>}
                </li>
              ))}
            </ul>
          ) : <p className="text-sm text-cafe-700/70 dark:text-creme-300/60">Ninguém nos próximos 15 dias.</p>}
        </div>

        <div className="card p-4">
          <h2 className="titulo mb-2 flex items-center gap-2 text-xl"><HandCoins size={18} className="text-ouro-500" /> A receber</h2>
          {r.aReceber.length ? (
            <>
              <div className="titulo text-3xl">{real(r.aReceber.reduce((s, v) => s + v.total, 0))}</div>
              <p className="text-xs text-cafe-700/70 dark:text-creme-300/60">{r.aReceber.length} venda(s) fiado</p>
              <Link to="/vendas?filtro=receber" className="mt-2 inline-block text-sm font-semibold text-ouro-700 underline dark:text-ouro-300">ver e dar baixa</Link>
            </>
          ) : <p className="text-sm text-cafe-700/70 dark:text-creme-300/60">Nenhuma venda pendente.</p>}
        </div>
      </div>
    </div>
  )
}
