import { useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { ChevronLeft, ChevronRight, Download, Receipt, Send, Ban, CheckCircle2 } from 'lucide-react'
import { db, cancelarVenda, agora, auditar, type Venda } from '../lib/db'
import { useVendas, useClientes } from '../lib/hooks'
import { real, data, hora, chaveMes, chaveDia, nomeMes, mesAnterior, proximoMes, csv, baixarArquivo, linkWhats, dataHora } from '../lib/fmt'
import { Cabecalho, Chips, Modal, Vazio, useUI } from '../components/ui'

export default function Vendas() {
  const vendas = useVendas()
  const clientes = useClientes()
  const { toast, confirmar } = useUI()
  const [sp] = useSearchParams()
  const [mes, setMes] = useState(chaveMes(agora()))
  const [filtro, setFiltro] = useState<'Concluídas' | 'A receber' | 'Canceladas'>(sp.get('filtro') === 'receber' ? 'A receber' : 'Concluídas')
  const [aberta, setAberta] = useState<Venda | null>(null)
  const nomeCli = (id?: number) => clientes?.find((c) => c.id === id)?.nome

  const lista = useMemo(() => (vendas ?? []).filter((v) =>
    filtro === 'A receber' ? v.status === 'concluida' && !v.pago : chaveMes(v.data) === mes && (filtro === 'Canceladas' ? v.status === 'cancelada' : v.status === 'concluida')), [vendas, mes, filtro])
  const dias = useMemo(() => {
    const m = new Map<string, Venda[]>()
    for (const v of lista) { const k = chaveDia(v.data); m.set(k, [...(m.get(k) ?? []), v]) }
    return [...m.entries()]
  }, [lista])
  const total = lista.reduce((s, v) => s + v.total, 0)
  const lucro = lista.reduce((s, v) => s + v.total - v.custoTotal, 0)

  function exportar() {
    const l: (string | number)[][] = [['Nº', 'Data', 'Cliente', 'Itens', 'Pagamento', 'Canal', 'Desconto', 'Frete', 'Total', 'Custo', 'Lucro bruto', 'Status', 'Pago']]
    for (const v of (vendas ?? []).filter((x) => chaveMes(x.data) === mes))
      l.push([v.numero, dataHora(v.data), nomeCli(v.clienteId) ?? '', v.itens.map((i) => `${i.qtd}x ${i.descricao}`).join(' + '), v.pagamento, v.canal, v.desconto, v.frete, v.total, Number(v.custoTotal.toFixed(2)), Number((v.total - v.custoTotal).toFixed(2)), v.status, v.pago ? 'sim' : 'não'])
    baixarArquivo(`rl-perfumes-vendas-${mes}.csv`, csv(l), 'text/csv')
  }

  async function cancelar(v: Venda) {
    const motivo = await confirmar({ titulo: `Cancelar venda nº ${v.numero}?`, texto: 'Os itens voltam para o estoque. A venda continua no histórico como cancelada.', ok: 'Cancelar venda', perigo: true, pedirMotivo: true })
    if (!motivo) return
    await cancelarVenda(v.id!, motivo)
    setAberta(null); toast('Venda cancelada e estoque devolvido')
  }
  async function receber(v: Venda) {
    await db.vendas.update(v.id!, { pago: true, atualizadoEm: agora() })
    await auditar('vendas', v.id!, 'editar', { pago: false }, { pago: true })
    setAberta(null); toast('Pagamento recebido')
  }

  if (!vendas) return null
  return (
    <div>
      <Cabecalho titulo="Vendas" acoes={<button className="btn-claro" onClick={exportar}><Download size={16} /> CSV</button>} />
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <Chips opcoes={['Concluídas', 'A receber', 'Canceladas'] as const} valor={filtro} onChange={setFiltro} />
        {filtro !== 'A receber' && (
          <div className="flex items-center gap-1">
            <button className="btn-claro p-2" onClick={() => setMes(mesAnterior(mes))}><ChevronLeft size={16} /></button>
            <span className="w-36 text-center text-sm font-semibold">{nomeMes(mes)}</span>
            <button className="btn-claro p-2" disabled={mes >= chaveMes(agora())} onClick={() => setMes(proximoMes(mes))}><ChevronRight size={16} /></button>
          </div>
        )}
      </div>
      <div className="mb-4 grid grid-cols-3 gap-2">
        <div className="card p-3"><div className="rotulo text-[10px]">Total</div><div className="titulo text-xl sm:text-2xl">{real(total)}</div></div>
        <div className="card p-3"><div className="rotulo text-[10px]">Lucro bruto</div><div className="titulo text-xl sm:text-2xl">{real(lucro)}</div></div>
        <div className="card p-3"><div className="rotulo text-[10px]">Vendas</div><div className="titulo text-xl sm:text-2xl">{lista.length}</div></div>
      </div>

      {!lista.length ? <Vazio icone={<Receipt size={36} />} texto="Nenhuma venda neste filtro." acao={<Link to="/vender" className="btn-ouro">Nova venda</Link>} /> : (
        <div className="space-y-4">
          {dias.map(([dia, vs]) => (
            <div key={dia}>
              <div className="mb-1.5 flex justify-between px-1 text-xs font-semibold uppercase tracking-wider text-cafe-700/60 dark:text-creme-300/50">
                <span>{data(vs[0].data)}</span><span>{real(vs.reduce((s, v) => s + v.total, 0))}</span>
              </div>
              <div className="card divide-y divide-creme-300/60 dark:divide-cafe-700/60">
                {vs.map((v) => (
                  <button key={v.id} onClick={() => setAberta(v)} className="flex w-full items-center gap-3 px-3 py-3 text-left">
                    <span className="w-10 text-xs text-cafe-700/60 dark:text-creme-300/50">{hora(v.data)}</span>
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm font-medium">{v.itens.map((i) => `${i.qtd > 1 ? i.qtd + 'x ' : ''}${i.descricao}`).join(', ')}</div>
                      <div className="truncate text-xs text-cafe-700/60 dark:text-creme-300/50">nº {v.numero} · {nomeCli(v.clienteId) ?? 'sem cliente'} · {v.pagamento} · {v.canal}</div>
                    </div>
                    <div className="text-right">
                      <div className={`font-semibold ${v.status === 'cancelada' ? 'line-through opacity-50' : ''}`}>{real(v.total)}</div>
                      {!v.pago && v.status === 'concluida' && <div className="text-[10px] font-bold uppercase text-amber-600">a receber</div>}
                    </div>
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal aberto={!!aberta} fechar={() => setAberta(null)} titulo={`Venda nº ${aberta?.numero}`}>
        {aberta && (() => {
          const cli = clientes?.find((c) => c.id === aberta.clienteId)
          const sub = aberta.itens.reduce((s, i) => s + i.qtd * i.precoUnit, 0)
          const texto = `Olá${cli ? `, ${cli.nome.split(' ')[0]}` : ''}! Segue o resumo do seu pedido nº ${aberta.numero} na *RL Perfumes*:\n\n${aberta.itens.map((i) => `• ${i.qtd}x ${i.descricao} — ${real(i.qtd * i.precoUnit)}`).join('\n')}\n*Total: ${real(aberta.total)}* (${aberta.pagamento})${aberta.pago ? '' : '\n\nPagamento pendente. Chave Pix disponível no nosso contato 💛'}`
          return (
            <div className="space-y-3 text-sm">
              <div className="text-cafe-700/70 dark:text-creme-300/60">{dataHora(aberta.data)} · {aberta.canal} · {aberta.pagamento}{cli ? ` · ${cli.nome}` : ''}</div>
              {aberta.status === 'cancelada' && <div className="rounded-xl bg-red-600/10 p-2 text-red-700 dark:text-red-400">Cancelada. {aberta.obs}</div>}
              <div className="space-y-1">
                {aberta.itens.map((i, k) => <div key={k} className="flex justify-between"><span>{i.qtd}x {i.descricao}</span><span>{real(i.qtd * i.precoUnit)}</span></div>)}
              </div>
              <div className="linha-ouro" />
              <div className="flex justify-between"><span>Subtotal</span><span>{real(sub)}</span></div>
              {aberta.desconto > 0 && <div className="flex justify-between"><span>Desconto</span><span>-{real(aberta.desconto)}</span></div>}
              {aberta.frete > 0 && <div className="flex justify-between"><span>Frete</span><span>{real(aberta.frete)}</span></div>}
              <div className="flex justify-between text-base font-bold"><span>Total</span><span>{real(aberta.total)}</span></div>
              <div className="flex justify-between text-xs text-cafe-700/70 dark:text-creme-300/60"><span>Custo dos produtos</span><span>{real(aberta.custoTotal)} · lucro {real(aberta.total - aberta.custoTotal)}</span></div>
              <div className="flex flex-col gap-2 pt-2">
                {!aberta.pago && aberta.status === 'concluida' && <button className="btn-ouro" onClick={() => receber(aberta)}><CheckCircle2 size={16} /> Marcar como pago</button>}
                <a className="btn-claro" target="_blank" rel="noreferrer" href={cli?.telefone ? linkWhats(cli.telefone, texto) : `https://wa.me/?text=${encodeURIComponent(texto)}`}><Send size={16} /> Enviar resumo no WhatsApp</a>
                {aberta.status === 'concluida' && <button className="btn-perigo" onClick={() => cancelar(aberta)}><Ban size={16} /> Cancelar venda</button>}
              </div>
            </div>
          )
        })()}
      </Modal>
    </div>
  )
}
