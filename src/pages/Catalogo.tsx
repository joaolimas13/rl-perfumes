import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Plus, Sparkles, Download } from 'lucide-react'
import { useCatalogo, descVar } from '../lib/hooks'
import { real, csv, baixarArquivo, rotuloTipo } from '../lib/fmt'
import { Busca, Cabecalho, Chips, Foto, Vazio, norm } from '../components/ui'

const GEN = ['Todos', 'feminino', 'masculino', 'unissex'] as const
const STATUS = ['Ativos', 'esgotado', 'sob encomenda', 'inativo', 'Todos'] as const

export default function Catalogo() {
  const cat = useCatalogo()
  const [busca, setBusca] = useState('')
  const [gen, setGen] = useState<(typeof GEN)[number]>('Todos')
  const [st, setSt] = useState<(typeof STATUS)[number]>('Ativos')
  const [familia, setFamilia] = useState('')
  const familias = useMemo(() => [...new Set((cat?.produtos ?? []).map((p) => p.familia).filter(Boolean))].sort(), [cat])

  const lista = useMemo(() => {
    const q = norm(busca)
    return (cat?.produtos ?? [])
      .filter((p) => gen === 'Todos' || p.genero === gen)
      .filter((p) => (st === 'Todos' ? true : st === 'Ativos' ? p.status === 'ativo' : p.status === st))
      .filter((p) => !familia || p.familia === familia)
      .filter((p) => !q || norm(`${p.marca} ${p.nome} ${p.linha} ${p.familia} ${p.notasTopo} ${p.notasCoracao} ${p.notasFundo} ${p.tags.join(' ')} ${p.sku} ${p.ean}`).includes(q))
      .sort((a, b) => a.marca.localeCompare(b.marca) || a.nome.localeCompare(b.nome))
  }, [cat, busca, gen, st, familia])

  function exportar() {
    if (!cat) return
    const linhas: (string | number)[][] = [['SKU', 'Marca', 'Perfume', 'Concentração', 'Gênero', 'Família', 'Variação', 'ml', 'Preço', 'Custo médio', 'Estoque', 'Mínimo', 'Status', 'EAN']]
    for (const i of cat.itens) linhas.push([i.sku, i.produto.marca, i.produto.nome, i.produto.concentracao, i.produto.genero, i.produto.familia, rotuloTipo[i.tipo], i.ml, i.preco, Number(i.custo.toFixed(2)), i.estoque, i.estoqueMinimo, i.produto.status, i.produto.ean ?? ''])
    baixarArquivo('rl-perfumes-catalogo.csv', csv(linhas), 'text/csv')
  }

  if (!cat) return null
  return (
    <div>
      <Cabecalho titulo="Catálogo" sub={`${cat.produtos.length} perfumes · ${cat.itens.length} variações`}
        acoes={<>
          <button className="btn-claro hidden sm:inline-flex" onClick={exportar}><Download size={16} /> CSV</button>
          <Link to="/produto/novo" className="btn-ouro"><Plus size={16} /> Novo</Link>
        </>} />
      {!cat.produtos.length ? (
        <Vazio icone={<Sparkles size={40} />} texto="Nenhum perfume cadastrado ainda." acao={<Link to="/produto/novo" className="btn-ouro">Cadastrar perfume</Link>} />
      ) : (
        <>
          <div className="space-y-2">
            <Busca valor={busca} onChange={setBusca} placeholder="Marca, nome, nota olfativa, tag, SKU…" />
            <div className="sem-scroll -mx-4 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:flex-wrap sm:px-0">
              <Chips opcoes={GEN} valor={gen} onChange={setGen} />
            </div>
            <div className="sem-scroll -mx-4 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:px-0">
              <select className="campo w-auto py-1.5 text-sm" value={familia} onChange={(e) => setFamilia(e.target.value)}>
                <option value="">Todas as famílias</option>
                {familias.map((f) => <option key={f}>{f}</option>)}
              </select>
              <select className="campo w-auto py-1.5 text-sm" value={st} onChange={(e) => setSt(e.target.value as never)}>
                {STATUS.map((s) => <option key={s} value={s}>{s === 'Ativos' ? 'Ativos' : s === 'Todos' ? 'Todos os status' : s[0].toUpperCase() + s.slice(1)}</option>)}
              </select>
            </div>
          </div>
          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {lista.map((p) => {
              const vs = cat.porProduto.get(p.id!) ?? []
              const est = vs.reduce((s, v) => s + v.estoque, 0)
              const precos = vs.map((v) => v.preco)
              const baixo = vs.some((v) => v.estoque <= v.estoqueMinimo)
              return (
                <Link key={p.id} to={`/produto/${p.id}`} className="card group overflow-hidden">
                  <div className="relative">
                    <Foto src={p.fotos[0]} className="aspect-[3/4] w-full transition duration-500 group-hover:scale-[1.03]" alt={p.nome} />
                    {p.status !== 'ativo' && <span className="absolute left-2 top-2 rounded-full bg-cafe-900/80 px-2 py-0.5 text-[10px] font-semibold uppercase text-creme-100">{p.status}</span>}
                    {baixo && p.status === 'ativo' && <span className="absolute right-2 top-2 rounded-full bg-amber-500 px-2 py-0.5 text-[10px] font-bold text-white">repor</span>}
                  </div>
                  <div className="p-3">
                    <div className="truncate text-[10px] uppercase tracking-wider text-ouro-600 dark:text-ouro-400">{p.marca} · {p.concentracao}</div>
                    <div className="titulo truncate text-lg leading-tight">{p.nome}</div>
                    <div className="mt-1 flex items-center justify-between text-xs">
                      <span className="font-semibold">{precos.length ? (Math.min(...precos) === Math.max(...precos) ? real(precos[0]) : `${real(Math.min(...precos))}+`) : '—'}</span>
                      <span className="text-cafe-700/60 dark:text-creme-300/50">{est} un.</span>
                    </div>
                    <div className="mt-1 truncate text-[11px] text-cafe-700/60 dark:text-creme-300/50">{vs.map(descVar).join(' · ')}</div>
                  </div>
                </Link>
              )
            })}
          </div>
          {!lista.length && <p className="py-10 text-center text-sm text-cafe-700/70">Nada encontrado com esses filtros.</p>}
        </>
      )}
    </div>
  )
}
