import { useState } from 'react'
import { Plus, Truck, MessageCircle, Trash2 } from 'lucide-react'
import { db, agora, auditar, type Fornecedor } from '../lib/db'
import { useFornecedores } from '../lib/hooks'
import { linkWhats, telefone } from '../lib/fmt'
import { Cabecalho, Campo, Modal, Vazio, useUI } from '../components/ui'

type F = Omit<Fornecedor, 'criadoEm' | 'atualizadoEm'>

export default function Fornecedores() {
  const lista = useFornecedores()
  const { toast, confirmar } = useUI()
  const [form, setForm] = useState<F | null>(null)

  async function salvar() {
    if (!form?.nome.trim()) return toast('Informe o nome', 'erro')
    if (form.id) await db.fornecedores.update(form.id, { ...form, atualizadoEm: agora() })
    else await db.fornecedores.add({ ...form, criadoEm: agora(), atualizadoEm: agora() })
    setForm(null); toast('Fornecedor salvo')
  }

  if (!lista) return null
  return (
    <div>
      <Cabecalho titulo="Fornecedores" acoes={<button className="btn-ouro" onClick={() => setForm({ nome: '', contato: '', telefone: '', obs: '' })}><Plus size={16} /> Novo</button>} />
      {!lista.length ? <Vazio icone={<Truck size={36} />} texto="Cadastre importadoras e revendedores de onde você compra." /> : (
        <div className="card divide-y divide-creme-300/60 dark:divide-cafe-700/60">
          {lista.map((f) => (
            <div key={f.id} className="flex items-center gap-3 p-3">
              <button className="min-w-0 flex-1 text-left" onClick={() => setForm(f)}>
                <div className="font-medium">{f.nome}</div>
                <div className="truncate text-xs text-cafe-700/60 dark:text-creme-300/50">{[f.contato, f.telefone && telefone(f.telefone), f.obs].filter(Boolean).join(' · ')}</div>
              </button>
              {f.telefone && <a className="btn-claro p-2" target="_blank" rel="noreferrer" href={linkWhats(f.telefone)}><MessageCircle size={16} /></a>}
              <button className="btn-claro p-2 text-red-600" onClick={async () => {
                if (!(await confirmar({ titulo: `Excluir ${f.nome}?`, ok: 'Excluir', perigo: true }))) return
                await db.fornecedores.update(f.id!, { excluidoEm: agora() }); await auditar('fornecedores', f.id!, 'excluir'); toast('Fornecedor excluído')
              }}><Trash2 size={16} /></button>
            </div>
          ))}
        </div>
      )}
      <Modal aberto={!!form} fechar={() => setForm(null)} titulo={form?.id ? 'Editar fornecedor' : 'Novo fornecedor'}>
        {form && (
          <div className="space-y-3">
            <Campo rotulo="Nome *"><input autoFocus className="campo" value={form.nome} onChange={(e) => setForm({ ...form, nome: e.target.value })} /></Campo>
            <div className="grid grid-cols-2 gap-3">
              <Campo rotulo="Contato"><input className="campo" value={form.contato} onChange={(e) => setForm({ ...form, contato: e.target.value })} /></Campo>
              <Campo rotulo="WhatsApp"><input inputMode="tel" className="campo" value={form.telefone} onChange={(e) => setForm({ ...form, telefone: e.target.value })} /></Campo>
            </div>
            <Campo rotulo="Observações (prazo, frete, condições)"><textarea rows={2} className="campo" value={form.obs} onChange={(e) => setForm({ ...form, obs: e.target.value })} /></Campo>
            <button className="btn-ouro w-full py-3" onClick={salvar}>Salvar</button>
          </div>
        )}
      </Modal>
    </div>
  )
}
