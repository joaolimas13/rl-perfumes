import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { ArrowLeft, Pencil, Share2, PackagePlus, SlidersHorizontal, Scissors, Trash2 } from 'lucide-react'
import { db, agora, auditar } from '../lib/db'
import { useCatalogo, descVar, type Item } from '../lib/hooks'
import { real, dataHora, rotuloTipo } from '../lib/fmt'
import { Foto, Nota, useUI } from '../components/ui'
import { ModaisEstoque, type AcaoEstoque } from '../components/EstoqueModais'

const nomeMov: Record<string, string> = { entrada: 'Entrada', venda: 'Venda', ajuste: 'Ajuste', fracionamento: 'Fracionamento', perda: 'Perda', devolucao: 'Devolução', cancelamento: 'Venda cancelada' }

export default function ProdutoDetalhe() {
  const { id } = useParams()
  const pid = Number(id)
  const nav = useNavigate()
  const { toast, confirmar } = useUI()
  const cat = useCatalogo()
  const movs = useLiveQuery(() => db.movimentos.where('produtoId').equals(pid).reverse().sortBy('data'), [pid])
  const [foto, setFoto] = useState(0)
  const [acao, setAcao] = useState<AcaoEstoque>(null)

  if (!cat) return null
  const p = cat.mapa.get(pid)
  if (!p) return <p className="py-10 text-center">Perfume não encontrado. <Link className="underline" to="/catalogo">Voltar</Link></p>
  const vs = cat.porProduto.get(pid) ?? []
  const it = (v: (typeof vs)[number]): Item => ({ ...v, produto: p })

  async function compartilhar() {
    const texto = `✨ *${p!.nome}* — ${p!.marca}\n${p!.concentracao} · ${p!.genero}${p!.familia ? ` · ${p!.familia}` : ''}\n\n${p!.descricao}${p!.notasTopo ? `\n\n🔝 Topo: ${p!.notasTopo}\n💗 Coração: ${p!.notasCoracao}\n🌳 Fundo: ${p!.notasFundo}` : ''}\n\n${vs.filter((v) => v.estoque > 0).map((v) => `• ${descVar(v)}: *${real(v.preco)}*`).join('\n')}\n\n_RL Perfumes_`
    if (navigator.share) { try { await navigator.share({ text: texto }) } catch { /* cancelado */ } }
    else { await navigator.clipboard.writeText(texto); toast('Texto copiado para colar no WhatsApp/Instagram') }
  }

  async function excluir() {
    if (!(await confirmar({ titulo: 'Excluir perfume?', texto: 'Ele sai do catálogo e da tela de vendas. O histórico de vendas é mantido e você pode restaurar em Ajustes › Lixeira.', ok: 'Excluir', perigo: true }))) return
    await db.produtos.update(pid, { excluidoEm: agora() })
    await auditar('produtos', pid, 'excluir')
    toast('Perfume movido para a lixeira'); nav('/catalogo')
  }

  const lacrados = vs.filter((v) => v.tipo === 'lacrado' || v.tipo === 'tester')
  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <button className="btn-claro px-3" onClick={() => nav(-1)}><ArrowLeft size={18} /></button>
        <div className="flex gap-2">
          <button className="btn-claro" onClick={compartilhar}><Share2 size={16} /> <span className="hidden sm:inline">Divulgar</span></button>
          <Link to={`/produto/${pid}/editar`} className="btn-ouro"><Pencil size={16} /> Editar</Link>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 md:grid-cols-[minmax(0,320px)_minmax(0,1fr)]">
        <div>
          <Foto src={p.fotos[foto]} className="aspect-[3/4] w-full rounded-2xl" alt={p.nome} />
          {p.fotos.length > 1 && (
            <div className="mt-2 flex gap-2">{p.fotos.map((f, i) => <button key={i} onClick={() => setFoto(i)}><Foto src={f} className={`h-16 w-12 rounded-lg ${i === foto ? 'ring-2 ring-ouro-500' : 'opacity-70'}`} /></button>)}</div>
          )}
        </div>
        <div className="min-w-0 space-y-4">
          <div>
            <div className="rotulo">{p.marca}{p.linha ? ` · ${p.linha}` : ''}</div>
            <h1 className="titulo text-4xl leading-tight">{p.nome}</h1>
            <div className="mt-2 flex flex-wrap gap-1.5 text-xs">
              {[p.concentracao, p.genero, p.familia, p.ano && String(p.ano), p.origem, p.status !== 'ativo' && p.status].filter(Boolean).map((t) => (
                <span key={String(t)} className="rounded-full bg-creme-200 px-2.5 py-1 dark:bg-cafe-800">{t}</span>
              ))}
            </div>
            {p.descricao && <p className="mt-3 text-sm leading-relaxed text-cafe-700 dark:text-creme-300">{p.descricao}</p>}
          </div>

          {(p.notasTopo || p.notasCoracao || p.notasFundo) && (
            <div className="card grid gap-3 p-4 sm:grid-cols-3">
              {[['Topo', p.notasTopo], ['Coração', p.notasCoracao], ['Fundo', p.notasFundo]].map(([r, n]) => (
                <div key={r}><div className="rotulo">{r}</div><div className="text-sm">{n || '—'}</div></div>
              ))}
              <div><div className="rotulo mb-1">Projeção</div><Nota valor={p.projecao} /></div>
              <div><div className="rotulo mb-1">Fixação</div><Nota valor={p.fixacao} /></div>
              {!!p.ocasioes.length && <div><div className="rotulo">Ocasião</div><div className="text-sm">{p.ocasioes.join(', ')}</div></div>}
            </div>
          )}

          <div className="card overflow-hidden">
            <div className="flex items-center justify-between p-4 pb-2"><h2 className="titulo text-xl">Variações e estoque</h2><span className="text-xs text-cafe-700/60">SKU {p.sku}</span></div>
            <div className="divide-y divide-creme-300/60 dark:divide-cafe-700/60">
              {vs.map((v) => (
                <div key={v.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3">
                  <div className="min-w-[120px] flex-1">
                    <div className="font-semibold">{rotuloTipo[v.tipo]} {v.ml} ml</div>
                    <div className="text-xs text-cafe-700/60 dark:text-creme-300/50">{v.sku}</div>
                  </div>
                  <div className="text-right text-sm">
                    <div className="font-bold text-ouro-700 dark:text-ouro-300">{real(v.preco)}</div>
                    <div className="text-xs text-cafe-700/60 dark:text-creme-300/50">custo {real(v.custo)} · {v.preco ? Math.round(((v.preco - v.custo) / v.preco) * 100) : 0}%</div>
                  </div>
                  <div className={`w-14 rounded-xl py-1 text-center ${v.estoque <= 0 ? 'bg-red-600/10 text-red-700 dark:text-red-400' : v.estoque <= v.estoqueMinimo ? 'bg-amber-500/15 text-amber-700 dark:text-amber-400' : 'bg-creme-200 dark:bg-cafe-800'}`}>
                    <div className="text-lg font-bold leading-none">{v.estoque}</div><div className="text-[10px]">mín {v.estoqueMinimo}</div>
                  </div>
                  <div className="flex gap-1">
                    <button title="Entrada" className="btn-claro p-2" onClick={() => setAcao({ tipo: 'entrada', item: it(v) })}><PackagePlus size={16} /></button>
                    <button title="Ajustar" className="btn-claro p-2" onClick={() => setAcao({ tipo: 'ajuste', item: it(v) })}><SlidersHorizontal size={16} /></button>
                    {lacrados.includes(v) && <button title="Fracionar em decants" className="btn-claro p-2" onClick={() => setAcao({ tipo: 'fracionar', item: it(v), irmaos: vs })}><Scissors size={16} /></button>}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="card p-4">
            <h2 className="titulo mb-2 text-xl">Histórico de estoque</h2>
            {movs?.length ? (
              <ul className="max-h-72 space-y-1.5 overflow-y-auto text-sm">
                {movs.map((m) => {
                  const v = vs.find((x) => x.id === m.variacaoId)
                  return (
                    <li key={m.id} className="flex items-center gap-2">
                      <span className="w-28 shrink-0 text-xs text-cafe-700/60 dark:text-creme-300/50">{dataHora(m.data)}</span>
                      <span className="flex-1 truncate">{nomeMov[m.tipo]} · {v ? descVar(v) : 'variação removida'}{m.obs ? <span className="text-cafe-700/60 dark:text-creme-300/50"> — {m.obs}</span> : null}</span>
                      <b className={m.qtd > 0 ? 'text-emerald-700 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'}>{m.qtd > 0 ? '+' : ''}{m.qtd}</b>
                    </li>
                  )
                })}
              </ul>
            ) : <p className="text-sm text-cafe-700/60">Sem movimentações.</p>}
          </div>

          <button className="btn-perigo" onClick={excluir}><Trash2 size={16} /> Excluir perfume</button>
        </div>
      </div>
      <ModaisEstoque acao={acao} fechar={() => setAcao(null)} />
    </div>
  )
}
