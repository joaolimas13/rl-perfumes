import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Minus, Plus, ShoppingBag, Trash2, UserPlus, Send } from 'lucide-react'
import { useLiveQuery } from 'dexie-react-hooks'
import { useCatalogo, useClientes, descVar, type Item } from '../lib/hooks'
import { db, registrarVenda, agora, setConfig, getConfig, type FormaPagamento, type Canal } from '../lib/db'
import { real, numero, linkWhats, deInputDate, paraInputDate, chaveDia } from '../lib/fmt'
import { Busca, Chips, Foto, Modal, Campo, Vazio, useUI, norm } from '../components/ui'

const PAGAMENTOS = ['Pix', 'Dinheiro', 'Crédito', 'Débito', 'Fiado'] as const
const CANAIS = ['WhatsApp', 'Instagram', 'Presencial', 'Outro'] as const
type Linha = { item: Item; qtd: number; preco: number; precoTxt: string }

export default function Vender() {
  const cat = useCatalogo()
  const clientes = useClientes()
  const { toast } = useUI()
  const [busca, setBusca] = useState('')
  const [filtro, setFiltro] = useState<'Todos' | 'Frascos' | 'Decants'>('Todos')
  const [carrinho, setCarrinho] = useState<Linha[]>([])
  const [aberto, setAberto] = useState(false)
  const [clienteId, setClienteId] = useState<number | undefined>()
  const [buscaCli, setBuscaCli] = useState('')
  const [pagamento, setPagamento] = useState<FormaPagamento>('Pix')
  const ultimoCanal = useLiveQuery(() => getConfig<Canal>('ultimoCanal', 'WhatsApp'))
  const [canal, setCanal] = useState<Canal | null>(null)
  const [desconto, setDesconto] = useState('')
  const [frete, setFrete] = useState('')
  const [dia, setDia] = useState(paraInputDate(agora()))
  const [concluida, setConcluida] = useState<{ numero: number; total: number; tel?: string; texto: string } | null>(null)
  const canalAtual = canal ?? ultimoCanal ?? 'WhatsApp'

  const lista = useMemo(() => {
    if (!cat) return []
    const q = norm(busca)
    return cat.produtos
      .filter((p) => p.status !== 'inativo')
      .filter((p) => !q || norm(`${p.marca} ${p.nome} ${p.linha ?? ''} ${p.familia} ${p.tags.join(' ')} ${p.ean ?? ''} ${p.sku}`).includes(q))
      .map((p) => ({ p, vs: (cat.porProduto.get(p.id!) ?? []).filter((v) => filtro === 'Todos' || (filtro === 'Decants' ? v.tipo === 'decant' || v.tipo === 'amostra' : v.tipo === 'lacrado' || v.tipo === 'tester')) }))
      .filter((x) => x.vs.length)
      .sort((a, b) => a.p.nome.localeCompare(b.p.nome))
  }, [cat, busca, filtro])

  const noCarrinho = (id: number) => carrinho.find((l) => l.item.id === id)?.qtd ?? 0
  const adicionar = (item: Item) => {
    if (noCarrinho(item.id!) + 1 > item.estoque) { toast(`Sem estoque de ${item.produto.nome} ${descVar(item)}`, 'erro'); return }
    setCarrinho((c) => {
      const l = c.find((x) => x.item.id === item.id)
      return l ? c.map((x) => (x === l ? { ...x, qtd: x.qtd + 1 } : x)) : [...c, { item, qtd: 1, preco: item.preco, precoTxt: item.preco.toFixed(2).replace('.', ',') }]
    })
    navigator.vibrate?.(12)
  }
  const mudarQtd = (id: number, d: number) =>
    setCarrinho((c) => c.flatMap((l) => (l.item.id !== id ? [l] : l.qtd + d <= 0 ? [] : l.qtd + d > l.item.estoque ? (toast('Estoque insuficiente', 'erro'), [l]) : [{ ...l, qtd: l.qtd + d }])))

  const subtotal = carrinho.reduce((s, l) => s + l.qtd * l.preco, 0)
  const total = Math.max(subtotal - numero(desconto) + numero(frete), 0)
  const qtdItens = carrinho.reduce((s, l) => s + l.qtd, 0)
  const cliente = clientes?.find((c) => c.id === clienteId)

  async function confirmar() {
    const hoje = chaveDia(agora()) === dia
    const id = await registrarVenda({
      data: hoje ? agora() : deInputDate(dia),
      clienteId,
      itens: carrinho.map((l) => ({ variacaoId: l.item.id!, produtoId: l.item.produtoId, descricao: `${l.item.produto.nome} ${descVar(l.item)}`, qtd: l.qtd, precoUnit: l.preco, custoUnit: l.item.custo })),
      desconto: numero(desconto), frete: numero(frete), pagamento, canal: canalAtual, pago: pagamento !== 'Fiado',
    })
    await setConfig('ultimoCanal', canalAtual)
    const v = await db.vendas.get(id)
    const texto = `Olá${cliente ? `, ${cliente.nome.split(' ')[0]}` : ''}! Obrigado pela compra na *RL Perfumes* ✨\n\n${carrinho.map((l) => `• ${l.qtd}x ${l.item.produto.nome} ${descVar(l.item)} — ${real(l.preco * l.qtd)}`).join('\n')}${numero(desconto) ? `\nDesconto: -${real(numero(desconto))}` : ''}${numero(frete) ? `\nFrete: ${real(numero(frete))}` : ''}\n*Total: ${real(total)}* (${pagamento})\n\nPedido nº ${v?.numero}`
    setConcluida({ numero: v!.numero, total, tel: cliente?.telefone, texto })
    setCarrinho([]); setDesconto(''); setFrete(''); setClienteId(undefined); setPagamento('Pix'); setCanal(null); setDia(paraInputDate(agora()))
    setAberto(false)
    toast(`Venda nº ${v!.numero} registrada`)
  }

  async function novoCliente() {
    const nome = buscaCli.trim()
    if (!nome) return
    const tel = /^\+?[\d\s()-]{8,}$/.test(nome)
    const id = await db.clientes.add({ nome: tel ? 'Cliente' : nome, telefone: tel ? nome : '', preferencias: '', criadoEm: agora(), atualizadoEm: agora() })
    setClienteId(id); setBuscaCli('')
    toast('Cliente cadastrado')
  }

  if (cat && !cat.produtos.length)
    return <Vazio icone={<ShoppingBag size={40} />} texto="Cadastre perfumes no catálogo (ou carregue a demonstração no Painel) para começar a vender." acao={<Link to="/produto/novo" className="btn-ouro">Cadastrar perfume</Link>} />

  const cliFiltrados = (clientes ?? []).filter((c) => !buscaCli || norm(`${c.nome} ${c.telefone} ${c.instagram ?? ''}`).includes(norm(buscaCli))).slice(0, 6)

  return (
    <div>
      <div className="mb-4 flex items-end justify-between">
        <h1 className="titulo text-3xl sm:text-4xl">Nova venda</h1>
        {qtdItens > 0 && <button className="text-sm text-cafe-700/70 underline dark:text-creme-300/60" onClick={() => setCarrinho([])}>limpar</button>}
      </div>
      <div className="sticky top-[53px] z-20 -mx-4 bg-creme-100/90 px-4 pb-3 pt-1 backdrop-blur dark:bg-cafe-950/90 sm:-mx-6 sm:px-6 lg:top-0">
        <Busca valor={busca} onChange={setBusca} placeholder="Buscar perfume, marca, nota, EAN…" />
        <div className="mt-2"><Chips opcoes={['Todos', 'Frascos', 'Decants'] as const} valor={filtro} onChange={setFiltro} /></div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {lista.map(({ p, vs }) => (
          <div key={p.id} className="card flex gap-3 p-3">
            <Foto src={p.fotos[0]} className="h-24 w-[72px] shrink-0 rounded-xl" />
            <div className="min-w-0 flex-1">
              <div className="truncate text-[11px] uppercase tracking-wider text-ouro-600 dark:text-ouro-400">{p.marca}</div>
              <div className="titulo truncate text-xl leading-tight">{p.nome}</div>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {vs.map((v) => {
                  const q = noCarrinho(v.id!)
                  const esgotado = v.estoque <= 0
                  return (
                    <button key={v.id} disabled={esgotado} onClick={() => adicionar({ ...v, produto: p })}
                      className={`relative rounded-xl border px-2.5 py-1.5 text-left transition active:scale-95 disabled:opacity-40 ${q ? 'border-ouro-500 bg-ouro-50 dark:bg-ouro-700/25' : 'border-creme-300 bg-white dark:border-cafe-700 dark:bg-cafe-800'}`}>
                      <div className="text-xs font-semibold">{descVar(v)}</div>
                      <div className="text-[13px] font-bold text-ouro-700 dark:text-ouro-300">{real(v.preco)}</div>
                      <div className={`text-[10px] ${v.estoque <= v.estoqueMinimo ? 'text-amber-600' : 'text-cafe-700/60 dark:text-creme-300/50'}`}>{esgotado ? 'esgotado' : `${v.estoque} em estoque`}</div>
                      {q > 0 && <span className="absolute -right-1.5 -top-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-ouro-600 px-1 text-[11px] font-bold text-white">{q}</span>}
                    </button>
                  )
                })}
              </div>
            </div>
          </div>
        ))}
        {cat && !lista.length && <p className="py-10 text-center text-sm text-cafe-700/70 sm:col-span-2">Nada encontrado.</p>}
      </div>

      {qtdItens > 0 && (
        <div className="anim-surge fixed inset-x-3 bottom-[84px] z-30 mx-auto max-w-md lg:bottom-6 lg:left-64">
          <button onClick={() => setAberto(true)} className="flex w-full items-center justify-between rounded-2xl bg-cafe-900 px-5 py-3.5 text-creme-100 shadow-2xl shadow-cafe-950/40 dark:bg-creme-100 dark:text-cafe-900">
            <span className="text-sm">{qtdItens} {qtdItens > 1 ? 'itens' : 'item'} · <b>{real(subtotal)}</b></span>
            <span className="flex items-center gap-1 font-semibold text-ouro-400 dark:text-ouro-600">Finalizar →</span>
          </button>
        </div>
      )}

      <Modal aberto={aberto} fechar={() => setAberto(false)} titulo="Finalizar venda">
        <div className="space-y-2">
          {carrinho.map((l) => (
            <div key={l.item.id} className="flex items-center gap-2 rounded-xl bg-creme-200/60 p-2 dark:bg-cafe-800">
              <div className="min-w-0 flex-1">
                <div className="truncate text-sm font-semibold">{l.item.produto.nome}</div>
                <div className="flex items-center gap-1 text-xs text-cafe-700/70 dark:text-creme-300/60">{descVar(l.item)} ·
                  <input inputMode="decimal" className="w-20 rounded-md bg-transparent px-1 font-semibold text-ouro-700 outline-none ring-1 ring-transparent focus:ring-ouro-400 dark:text-ouro-300"
                    value={l.precoTxt} onChange={(e) => setCarrinho((c) => c.map((x) => (x === l ? { ...x, preco: numero(e.target.value), precoTxt: e.target.value } : x)))} />
                </div>
              </div>
              <button className="rounded-lg p-1.5 hover:bg-creme-300 dark:hover:bg-cafe-700" onClick={() => mudarQtd(l.item.id!, -1)}>{l.qtd === 1 ? <Trash2 size={16} /> : <Minus size={16} />}</button>
              <span className="w-5 text-center font-semibold">{l.qtd}</span>
              <button className="rounded-lg p-1.5 hover:bg-creme-300 dark:hover:bg-cafe-700" onClick={() => mudarQtd(l.item.id!, 1)}><Plus size={16} /></button>
            </div>
          ))}
        </div>

        <div className="mt-4 space-y-4">
          <Campo rotulo="Pagamento"><Chips opcoes={PAGAMENTOS} valor={pagamento} onChange={setPagamento} /></Campo>
          <Campo rotulo="Canal"><Chips opcoes={CANAIS} valor={canalAtual} onChange={setCanal} /></Campo>
          <Campo rotulo="Cliente (opcional)">
            {cliente ? (
              <div className="flex items-center justify-between rounded-xl border border-ouro-400 bg-ouro-50 px-3 py-2 dark:bg-ouro-700/20">
                <span className="font-medium">{cliente.nome}</span>
                <button className="text-xs underline" onClick={() => setClienteId(undefined)}>trocar</button>
              </div>
            ) : (
              <>
                <input className="campo" placeholder="Buscar ou digitar nome/telefone" value={buscaCli} onChange={(e) => setBuscaCli(e.target.value)} />
                {buscaCli && (
                  <div className="mt-1 flex flex-wrap gap-1.5">
                    {cliFiltrados.map((c) => <button key={c.id} className="chip" onClick={() => { setClienteId(c.id); setBuscaCli('') }}>{c.nome}</button>)}
                    <button className="chip text-ouro-700 dark:text-ouro-300" onClick={novoCliente}><UserPlus size={14} /> cadastrar “{buscaCli}”</button>
                  </div>
                )}
              </>
            )}
          </Campo>
          <div className="grid grid-cols-3 gap-2">
            <Campo rotulo="Desconto R$"><input inputMode="decimal" className="campo" value={desconto} onChange={(e) => setDesconto(e.target.value)} placeholder="0,00" /></Campo>
            <Campo rotulo="Frete R$"><input inputMode="decimal" className="campo" value={frete} onChange={(e) => setFrete(e.target.value)} placeholder="0,00" /></Campo>
            <Campo rotulo="Data"><input type="date" className="campo px-2" value={dia} onChange={(e) => setDia(e.target.value)} /></Campo>
          </div>
          {pagamento === 'Fiado' && <p className="rounded-xl bg-amber-500/10 px-3 py-2 text-xs text-amber-800 dark:text-amber-300">Venda fiado fica marcada como “a receber” até você dar baixa em Vendas.</p>}
        </div>

        <button className="btn-ouro mt-5 w-full py-3.5 text-base" disabled={!carrinho.length} onClick={confirmar}>
          Confirmar venda · {real(total)}
        </button>
      </Modal>

      <Modal aberto={!!concluida} fechar={() => setConcluida(null)} titulo="Venda registrada ✨">
        <p className="text-sm">Pedido nº <b>{concluida?.numero}</b> · <b>{real(concluida?.total ?? 0)}</b>. O estoque já foi atualizado.</p>
        <div className="mt-4 flex flex-col gap-2">
          <a className="btn-ouro" target="_blank" rel="noreferrer" href={concluida?.tel ? linkWhats(concluida.tel, concluida.texto) : `https://wa.me/?text=${encodeURIComponent(concluida?.texto ?? '')}`}>
            <Send size={16} /> Enviar comprovante no WhatsApp
          </a>
          <button className="btn-claro" onClick={() => setConcluida(null)}>Nova venda</button>
        </div>
      </Modal>
    </div>
  )
}
