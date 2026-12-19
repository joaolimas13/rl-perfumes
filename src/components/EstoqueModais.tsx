import { useEffect, useState } from 'react'
import { fracionar, movimentar, type Variacao } from '../lib/db'
import type { Item } from '../lib/hooks'
import { descVar } from '../lib/hooks'
import { numero, real } from '../lib/fmt'
import { Campo, Chips, Modal, useUI } from './ui'

export type AcaoEstoque = { tipo: 'entrada' | 'ajuste'; item: Item } | { tipo: 'fracionar'; item: Item; irmaos: Variacao[] } | null

export function ModaisEstoque({ acao, fechar }: { acao: AcaoEstoque; fechar: () => void }) {
  const { toast } = useUI()
  const [qtd, setQtd] = useState('')
  const [custo, setCusto] = useState('')
  const [motivo, setMotivo] = useState<'Contagem' | 'Perda/quebra' | 'Brinde' | 'Uso próprio' | 'Devolução de cliente'>('Contagem')
  const [obs, setObs] = useState('')
  const [dest, setDest] = useState<Record<number, string>>({})

  useEffect(() => {
    setQtd(''); setObs(''); setDest({}); setMotivo('Contagem')
    setCusto(acao?.item ? acao.item.custo.toFixed(2).replace('.', ',') : '')
  }, [acao])
  if (!acao) return null
  const { item } = acao
  const nome = `${item.produto.nome} ${descVar(item)}`

  if (acao.tipo === 'entrada')
    return (
      <Modal aberto fechar={fechar} titulo="Entrada de estoque">
        <p className="mb-4 text-sm">{nome} · atual: <b>{item.estoque}</b></p>
        <div className="grid grid-cols-2 gap-3">
          <Campo rotulo="Quantidade"><input autoFocus inputMode="numeric" className="campo" value={qtd} onChange={(e) => setQtd(e.target.value)} /></Campo>
          <Campo rotulo="Custo unitário R$" dica="Com frete e taxas rateados"><input inputMode="decimal" className="campo" value={custo} onChange={(e) => setCusto(e.target.value)} /></Campo>
        </div>
        <Campo rotulo="Observação (fornecedor, nota…)" className="mt-3"><input className="campo" value={obs} onChange={(e) => setObs(e.target.value)} /></Campo>
        {numero(qtd) > 0 && <p className="mt-3 text-xs text-cafe-700/70 dark:text-creme-300/60">Total da compra: <b>{real(numero(qtd) * numero(custo))}</b>. O custo médio é recalculado automaticamente.</p>}
        <button className="btn-ouro mt-5 w-full py-3" disabled={!(numero(qtd) > 0)} onClick={async () => {
          await movimentar({ variacaoId: item.id!, produtoId: item.produtoId, tipo: 'entrada', qtd: numero(qtd), custoUnit: numero(custo), obs })
          toast(`+${numero(qtd)} ${nome}`); fechar()
        }}>Registrar entrada</button>
      </Modal>
    )

  if (acao.tipo === 'ajuste') {
    const novo = numero(qtd)
    const contagem = motivo === 'Contagem'
    const delta = contagem ? novo - item.estoque : motivo === 'Devolução de cliente' ? novo : -novo
    return (
      <Modal aberto fechar={fechar} titulo="Ajustar estoque">
        <p className="mb-3 text-sm">{nome} · atual: <b>{item.estoque}</b></p>
        <Chips opcoes={['Contagem', 'Perda/quebra', 'Brinde', 'Uso próprio', 'Devolução de cliente'] as const} valor={motivo} onChange={setMotivo} />
        <Campo rotulo={contagem ? 'Quantidade contada na prateleira' : 'Quantidade'} className="mt-3">
          <input autoFocus inputMode="numeric" className="campo" value={qtd} onChange={(e) => setQtd(e.target.value)} />
        </Campo>
        <Campo rotulo="Observação" className="mt-3"><input className="campo" value={obs} onChange={(e) => setObs(e.target.value)} /></Campo>
        {qtd !== '' && <p className="mt-3 text-sm">Estoque passará de {item.estoque} para <b>{item.estoque + delta}</b> ({delta >= 0 ? '+' : ''}{delta})</p>}
        <button className="btn-ouro mt-5 w-full py-3" disabled={qtd === '' || delta === 0} onClick={async () => {
          await movimentar({ variacaoId: item.id!, produtoId: item.produtoId, tipo: motivo === 'Perda/quebra' ? 'perda' : motivo === 'Devolução de cliente' ? 'devolucao' : 'ajuste', qtd: delta, custoUnit: item.custo, obs: [motivo, obs].filter(Boolean).join(' — ') })
          toast('Estoque ajustado'); fechar()
        }}>Confirmar ajuste</button>
      </Modal>
    )
  }

  const decants = (acao.tipo === 'fracionar' ? acao.irmaos : []).filter((v) => v.tipo === 'decant' || v.tipo === 'amostra')
  const usado = decants.reduce((s, v) => s + numero(dest[v.id!] ?? '') * v.ml, 0)
  return (
    <Modal aberto fechar={fechar} titulo="Fracionar em decants">
      <p className="text-sm">Abre <b>1 frasco</b> de {nome} (estoque {item.estoque}) e gera decants. O custo é dividido pelo volume, mais R$ 2,50 por frasquinho.</p>
      {!decants.length ? (
        <p className="mt-4 rounded-xl bg-amber-500/10 p-3 text-sm text-amber-800 dark:text-amber-300">Este perfume ainda não tem variação “Decant”. Edite o perfume e adicione, por exemplo, decant de 5 ml e 10 ml.</p>
      ) : (
        <>
          <div className="mt-4 space-y-2">
            {decants.map((v) => (
              <div key={v.id} className="flex items-center justify-between gap-3 rounded-xl bg-creme-200/60 p-2.5 dark:bg-cafe-800">
                <span className="text-sm font-medium">{descVar(v)} <span className="text-xs text-cafe-700/60 dark:text-creme-300/50">≈ {real((item.custo / item.ml) * v.ml + 2.5)} cada</span></span>
                <input inputMode="numeric" className="campo w-20 py-1.5 text-center" placeholder="0" value={dest[v.id!] ?? ''} onChange={(e) => setDest((d) => ({ ...d, [v.id!]: e.target.value }))} />
              </div>
            ))}
          </div>
          <div className="mt-3 h-2 overflow-hidden rounded-full bg-creme-300 dark:bg-cafe-700">
            <div className={`h-full ${usado > item.ml ? 'bg-red-500' : 'bg-ouro-500'}`} style={{ width: `${Math.min(100, (usado / item.ml) * 100)}%` }} />
          </div>
          <p className="mt-1 text-xs">{usado} ml de {item.ml} ml {usado > item.ml && <b className="text-red-600">· excede o frasco</b>}</p>
          <button className="btn-ouro mt-5 w-full py-3" disabled={!usado || usado > item.ml || item.estoque < 1} onClick={async () => {
            try {
              await fracionar(item.id!, decants.map((v) => ({ variacaoId: v.id!, qtd: numero(dest[v.id!] ?? '') })))
              toast('Frasco fracionado'); fechar()
            } catch (e) { toast((e as Error).message, 'erro') }
          }}>Fracionar 1 frasco</button>
        </>
      )}
    </Modal>
  )
}
