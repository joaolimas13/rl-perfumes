import { useMemo, useState } from 'react'
import { Plus, Users, MessageCircle, Pencil, Trash2, AtSign as Instagram } from 'lucide-react'
import { db, agora, auditar, type Cliente } from '../lib/db'
import { useClientes, useVendas } from '../lib/hooks'
import { real, data, linkWhats, telefone, csv, baixarArquivo } from '../lib/fmt'
import { Busca, Cabecalho, Campo, Modal, Vazio, useUI, norm } from '../components/ui'

const novo = (): Omit<Cliente, 'criadoEm' | 'atualizadoEm'> => ({ nome: '', telefone: '', instagram: '', aniversario: '', cidade: '', preferencias: '', obs: '' })

export default function Clientes() {
  const clientes = useClientes()
  const vendas = useVendas()
  const { toast, confirmar } = useUI()
  const [busca, setBusca] = useState('')
  const [form, setForm] = useState<ReturnType<typeof novo> | null>(null)
  const [ver, setVer] = useState<Cliente | null>(null)

  const stats = useMemo(() => {
    const m = new Map<number, { total: number; n: number; ultima: number }>()
    for (const v of vendas ?? []) {
      if (v.status !== 'concluida' || !v.clienteId) continue
      const s = m.get(v.clienteId) ?? { total: 0, n: 0, ultima: 0 }
      s.total += v.total; s.n++; s.ultima = Math.max(s.ultima, v.data)
      m.set(v.clienteId, s)
    }
    return m
  }, [vendas])

  const lista = (clientes ?? []).filter((c) => !busca || norm(`${c.nome} ${c.telefone} ${c.instagram} ${c.cidade} ${c.preferencias}`).includes(norm(busca)))

  async function salvar() {
    if (!form?.nome.trim()) return toast('Informe o nome', 'erro')
    if (form.aniversario && !/^\d{2}\/\d{2}$/.test(form.aniversario)) return toast('Aniversário no formato dd/mm', 'erro')
    const t = agora()
    if (form.id) {
      const antes = await db.clientes.get(form.id)
      await db.clientes.update(form.id, { ...form, atualizadoEm: t })
      await auditar('clientes', form.id, 'editar', antes, form)
    } else {
      const id = await db.clientes.add({ ...form, criadoEm: t, atualizadoEm: t })
      await auditar('clientes', id, 'criar')
    }
    toast('Cliente salvo'); setForm(null); setVer(null)
  }

  async function excluir(c: Cliente) {
    if (!(await confirmar({ titulo: `Excluir ${c.nome}?`, texto: 'O histórico de compras é mantido. Dá para restaurar em Ajustes › Lixeira.', ok: 'Excluir', perigo: true }))) return
    await db.clientes.update(c.id!, { excluidoEm: agora() })
    await auditar('clientes', c.id!, 'excluir')
    setVer(null); toast('Cliente na lixeira')
  }

  function exportar() {
    const l: (string | number)[][] = [['Nome', 'Telefone', 'Instagram', 'Aniversário', 'Cidade', 'Preferências', 'Compras', 'Total gasto', 'Última compra']]
    for (const c of clientes ?? []) { const s = stats.get(c.id!); l.push([c.nome, c.telefone, c.instagram ?? '', c.aniversario ?? '', c.cidade ?? '', c.preferencias, s?.n ?? 0, s?.total ?? 0, s ? data(s.ultima) : '']) }
    baixarArquivo('rl-perfumes-clientes.csv', csv(l), 'text/csv')
  }

  if (!clientes) return null
  const hist = ver ? (vendas ?? []).filter((v) => v.clienteId === ver.id && v.status === 'concluida') : []
  return (
    <div>
      <Cabecalho titulo="Clientes" sub={`${clientes.length} cadastrados`} acoes={<>
        <button className="btn-claro hidden sm:inline-flex" onClick={exportar}>CSV</button>
        <button className="btn-ouro" onClick={() => setForm(novo())}><Plus size={16} /> Novo</button>
      </>} />
      {!clientes.length ? <Vazio icone={<Users size={36} />} texto="Cadastre clientes para acompanhar preferências, histórico e aniversários." acao={<button className="btn-ouro" onClick={() => setForm(novo())}>Cadastrar cliente</button>} /> : (
        <>
          <Busca valor={busca} onChange={setBusca} placeholder="Nome, telefone, @, cidade, preferência…" />
          <div className="card mt-3 divide-y divide-creme-300/60 dark:divide-cafe-700/60">
            {lista.map((c) => {
              const s = stats.get(c.id!)
              return (
                <button key={c.id} onClick={() => setVer(c)} className="flex w-full items-center gap-3 px-3 py-3 text-left">
                  <span className="titulo flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-ouro-500/15 text-lg text-ouro-700 dark:text-ouro-300">{c.nome.split(' ').map((x) => x[0]).slice(0, 2).join('')}</span>
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-medium">{c.nome}</div>
                    <div className="truncate text-xs text-cafe-700/60 dark:text-creme-300/50">{[c.telefone && telefone(c.telefone), c.cidade, c.preferencias].filter(Boolean).join(' · ')}</div>
                  </div>
                  {s && <div className="text-right text-xs"><div className="font-semibold">{real(s.total)}</div><div className="text-cafe-700/60 dark:text-creme-300/50">{s.n} compra{s.n > 1 ? 's' : ''}</div></div>}
                </button>
              )
            })}
          </div>
        </>
      )}

      <Modal aberto={!!ver} fechar={() => setVer(null)} titulo={ver?.nome}>
        {ver && (
          <div className="space-y-3 text-sm">
            <div className="flex flex-wrap gap-2">
              {ver.telefone && <a className="btn-ouro" target="_blank" rel="noreferrer" href={linkWhats(ver.telefone, `Oi, ${ver.nome.split(' ')[0]}! Tudo bem? Aqui é da RL Perfumes ✨`)}><MessageCircle size={16} /> WhatsApp</a>}
              {ver.instagram && <a className="btn-claro" target="_blank" rel="noreferrer" href={`https://instagram.com/${ver.instagram.replace('@', '')}`}><Instagram size={16} /> {ver.instagram}</a>}
              <button className="btn-claro" onClick={() => setForm({ ...ver })}><Pencil size={16} /> Editar</button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {[['Telefone', ver.telefone ? telefone(ver.telefone) : '—'], ['Aniversário', ver.aniversario || '—'], ['Cidade', ver.cidade || '—'], ['Total gasto', real(stats.get(ver.id!)?.total ?? 0)]].map(([r, v]) => (
                <div key={r} className="rounded-xl bg-creme-200/60 p-2.5 dark:bg-cafe-800"><div className="rotulo text-[10px]">{r}</div>{v}</div>
              ))}
            </div>
            {ver.preferencias && <div><div className="rotulo">Preferências</div>{ver.preferencias}</div>}
            {ver.obs && <div><div className="rotulo">Observações</div>{ver.obs}</div>}
            <div>
              <div className="rotulo mb-1">Histórico de compras</div>
              {hist.length ? hist.map((v) => (
                <div key={v.id} className="flex justify-between border-b border-creme-300/50 py-1.5 last:border-0 dark:border-cafe-700/50">
                  <span className="truncate pr-2">{data(v.data)} · {v.itens.map((i) => i.descricao).join(', ')}</span><b>{real(v.total)}</b>
                </div>
              )) : <p className="text-cafe-700/60">Nenhuma compra ainda.</p>}
            </div>
            <button className="btn-perigo" onClick={() => excluir(ver)}><Trash2 size={16} /> Excluir cliente</button>
          </div>
        )}
      </Modal>

      <Modal aberto={!!form} fechar={() => setForm(null)} titulo={form?.id ? 'Editar cliente' : 'Novo cliente'}>
        {form && (
          <div className="space-y-3">
            <Campo rotulo="Nome *"><input autoFocus className="campo" value={form.nome} onChange={(e) => setForm({ ...form, nome: e.target.value })} /></Campo>
            <div className="grid grid-cols-2 gap-3">
              <Campo rotulo="WhatsApp"><input inputMode="tel" className="campo" value={form.telefone} onChange={(e) => setForm({ ...form, telefone: e.target.value })} placeholder="(34) 99999-9999" /></Campo>
              <Campo rotulo="Instagram"><input className="campo" value={form.instagram} onChange={(e) => setForm({ ...form, instagram: e.target.value })} placeholder="@usuario" /></Campo>
              <Campo rotulo="Aniversário (dd/mm)"><input inputMode="numeric" className="campo" value={form.aniversario} maxLength={5} onChange={(e) => { let v = e.target.value.replace(/\D/g, ''); if (v.length > 2) v = v.slice(0, 2) + '/' + v.slice(2, 4); setForm({ ...form, aniversario: v }) }} placeholder="25/12" /></Campo>
              <Campo rotulo="Cidade"><input className="campo" value={form.cidade} onChange={(e) => setForm({ ...form, cidade: e.target.value })} /></Campo>
            </div>
            <Campo rotulo="Preferências olfativas"><input className="campo" value={form.preferencias} onChange={(e) => setForm({ ...form, preferencias: e.target.value })} placeholder="Ex.: doces, amadeirados, alta fixação" /></Campo>
            <Campo rotulo="Observações"><textarea rows={2} className="campo" value={form.obs} onChange={(e) => setForm({ ...form, obs: e.target.value })} /></Campo>
            <button className="btn-ouro w-full py-3" onClick={salvar}>Salvar</button>
          </div>
        )}
      </Modal>
    </div>
  )
}
