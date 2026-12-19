import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { Camera, Plus, Trash2, X } from 'lucide-react'
import { db, agora, auditar, gerarSku, movimentar, type Produto, type Variacao, type TipoVariacao, type Concentracao, type Genero, type StatusProduto } from '../lib/db'
import { numero, rotuloTipo } from '../lib/fmt'
import { useFornecedores } from '../lib/hooks'
import { Campo, Chips, Foto, Nota, useUI } from '../components/ui'

const CONC = ['Extrait', 'Parfum', 'EDP', 'EDT', 'EDC'] as const
const GEN = ['feminino', 'masculino', 'unissex'] as const
const FAMILIAS = ['Floral', 'Floral frutada', 'Cítrica', 'Amadeirada', 'Oriental', 'Ambarada', 'Fougère', 'Gourmand', 'Chipre', 'Aromática', 'Aquática', 'Couro']
const OCASIOES = ['Dia', 'Noite', 'Trabalho', 'Encontro', 'Ocasiões especiais', 'Verão', 'Inverno', 'Primavera', 'Ano todo'] as const
const STATUS = ['ativo', 'inativo', 'esgotado', 'sob encomenda'] as const
const TIPOS = ['lacrado', 'tester', 'decant', 'amostra'] as const

type VarForm = { id?: number; tipo: TipoVariacao; ml: string; preco: string; custo: string; estoque: string; minimo: string; remover?: boolean }

const vazio: Omit<Produto, 'criadoEm' | 'atualizadoEm'> = {
  sku: '', marca: '', nome: '', linha: '', concentracao: 'EDP', genero: 'unissex', familia: '', notasTopo: '', notasCoracao: '', notasFundo: '',
  projecao: 0, fixacao: 0, ocasioes: [], origem: '', ean: '', fotos: [], descricao: '', tags: [], status: 'ativo',
}

async function redimensionar(f: File): Promise<string> {
  const img = await createImageBitmap(f)
  const max = 900
  const s = Math.min(1, max / Math.max(img.width, img.height))
  const c = document.createElement('canvas')
  c.width = Math.round(img.width * s); c.height = Math.round(img.height * s)
  c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height)
  return c.toDataURL('image/jpeg', 0.82)
}

export default function ProdutoForm() {
  const { id } = useParams()
  const nav = useNavigate()
  const { toast } = useUI()
  const fornecedores = useFornecedores()
  const [p, setP] = useState(vazio)
  const [vars, setVars] = useState<VarForm[]>([{ tipo: 'lacrado', ml: '100', preco: '', custo: '', estoque: '', minimo: '1' }])
  const [tags, setTags] = useState('')
  const [carregado, setCarregado] = useState(!id)

  useEffect(() => {
    if (!id) return
    ;(async () => {
      const prod = await db.produtos.get(Number(id))
      if (!prod) return nav('/catalogo')
      setP(prod)
      setTags(prod.tags.join(', '))
      const vs = (await db.variacoes.where('produtoId').equals(prod.id!).toArray()).filter((v) => !v.excluidoEm)
      setVars(vs.map((v) => ({ id: v.id, tipo: v.tipo, ml: String(v.ml), preco: String(v.preco).replace('.', ','), custo: v.custo.toFixed(2).replace('.', ','), estoque: String(v.estoque), minimo: String(v.estoqueMinimo) })))
      setCarregado(true)
    })()
  }, [id, nav])

  const set = <K extends keyof typeof p>(k: K, v: (typeof p)[K]) => setP((x) => ({ ...x, [k]: v }))
  const setVar = (i: number, k: keyof VarForm, v: string | boolean) => setVars((l) => l.map((x, j) => (j === i ? { ...x, [k]: v } : x)))

  async function salvar(e: React.FormEvent) {
    e.preventDefault()
    if (!p.marca.trim() || !p.nome.trim()) return toast('Informe marca e nome', 'erro')
    const ativas = vars.filter((v) => !v.remover)
    if (!ativas.length) return toast('Adicione pelo menos uma variação', 'erro')
    if (ativas.some((v) => !numero(v.ml) || !numero(v.preco))) return toast('Preencha ml e preço de cada variação', 'erro')
    const t = agora()
    const dados: Produto = { ...p, sku: p.sku || gerarSku(p.marca, p.nome), tags: tags.split(',').map((s) => s.trim()).filter(Boolean), atualizadoEm: t, criadoEm: (p as Produto).criadoEm ?? t }
    let pid: number
    if (id) {
      pid = Number(id)
      const antes = await db.produtos.get(pid)
      await db.produtos.put({ ...dados, id: pid })
      await auditar('produtos', pid, 'editar', antes, dados)
    } else {
      pid = await db.produtos.add(dados)
      await auditar('produtos', pid, 'criar', undefined, { marca: dados.marca, nome: dados.nome })
    }
    for (const v of vars) {
      const base = { tipo: v.tipo, ml: numero(v.ml), preco: numero(v.preco), estoqueMinimo: numero(v.minimo), sku: gerarSku(dados.marca, dados.nome, numero(v.ml), v.tipo) }
      if (v.id) {
        if (v.remover) { await db.variacoes.update(v.id, { excluidoEm: t }); await auditar('variacoes', v.id, 'excluir') }
        else {
          const antes = await db.variacoes.get(v.id)
          await db.variacoes.update(v.id, { ...base, atualizadoEm: t })
          if (antes && antes.preco !== base.preco) await auditar('variacoes', v.id, 'editar', { preco: antes.preco }, { preco: base.preco })
        }
      } else if (!v.remover) {
        const vid = await db.variacoes.add({ ...base, produtoId: pid, custo: numero(v.custo), estoque: 0, criadoEm: t, atualizadoEm: t } as Variacao)
        if (numero(v.estoque) > 0) await movimentar({ variacaoId: vid, produtoId: pid, tipo: 'entrada', qtd: numero(v.estoque), custoUnit: numero(v.custo), obs: 'Estoque inicial' })
      }
    }
    toast(id ? 'Perfume atualizado' : 'Perfume cadastrado')
    nav(`/produto/${pid}`, { replace: true })
  }

  if (!carregado) return null
  const secao = 'card space-y-4 p-4 sm:p-5'
  return (
    <form onSubmit={salvar} className="mx-auto max-w-3xl space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="titulo text-3xl sm:text-4xl">{id ? 'Editar perfume' : 'Novo perfume'}</h1>
        <button type="button" className="btn-claro" onClick={() => nav(-1)}>Cancelar</button>
      </div>

      <section className={secao}>
        <div className="rotulo">Fotos</div>
        <div className="flex flex-wrap gap-3">
          {p.fotos.map((f, i) => (
            <div key={i} className="relative">
              <Foto src={f} className="h-28 w-20 rounded-xl" />
              <button type="button" onClick={() => set('fotos', p.fotos.filter((_, j) => j !== i))} className="absolute -right-2 -top-2 rounded-full bg-cafe-900 p-1 text-white"><X size={12} /></button>
              {i === 0 && <span className="absolute inset-x-0 bottom-0 rounded-b-xl bg-ouro-600/90 text-center text-[10px] font-semibold text-white">capa</span>}
            </div>
          ))}
          <label className="flex h-28 w-20 cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed border-ouro-300 text-xs text-ouro-600">
            <Camera size={22} /> Adicionar
            <input type="file" accept="image/*" multiple hidden onChange={async (e) => {
              const fs = [...(e.target.files ?? [])]
              const urls = await Promise.all(fs.map(redimensionar))
              set('fotos', [...p.fotos, ...urls]); e.target.value = ''
            }} />
          </label>
        </div>
      </section>

      <section className={secao}>
        <div className="rotulo">Identificação</div>
        <div className="grid gap-3 sm:grid-cols-2">
          <Campo rotulo="Marca *"><input className="campo" value={p.marca} onChange={(e) => set('marca', e.target.value)} placeholder="Ex.: Maison Alhambra" /></Campo>
          <Campo rotulo="Nome *"><input className="campo" value={p.nome} onChange={(e) => set('nome', e.target.value)} placeholder="Ex.: Delilah Blanc" /></Campo>
          <Campo rotulo="Linha / coleção"><input className="campo" value={p.linha} onChange={(e) => set('linha', e.target.value)} /></Campo>
          <div className="grid grid-cols-2 gap-3">
            <Campo rotulo="Ano"><input inputMode="numeric" className="campo" value={p.ano ?? ''} onChange={(e) => set('ano', numero(e.target.value) || undefined)} /></Campo>
            <Campo rotulo="País de origem"><input className="campo" value={p.origem} onChange={(e) => set('origem', e.target.value)} /></Campo>
          </div>
          <Campo rotulo="Código de barras (EAN)"><input inputMode="numeric" className="campo" value={p.ean} onChange={(e) => set('ean', e.target.value)} /></Campo>
          <Campo rotulo="Fornecedor padrão">
            <select className="campo" value={p.fornecedorId ?? ''} onChange={(e) => set('fornecedorId', e.target.value ? Number(e.target.value) : undefined)}>
              <option value="">—</option>
              {fornecedores?.map((f) => <option key={f.id} value={f.id}>{f.nome}</option>)}
            </select>
          </Campo>
        </div>
        <Campo rotulo="Concentração"><Chips opcoes={CONC} valor={p.concentracao} onChange={(v: Concentracao) => set('concentracao', v)} /></Campo>
        <Campo rotulo="Gênero"><Chips opcoes={GEN} valor={p.genero} onChange={(v: Genero) => set('genero', v)} /></Campo>
        <Campo rotulo="Status"><Chips opcoes={STATUS} valor={p.status} onChange={(v: StatusProduto) => set('status', v)} /></Campo>
      </section>

      <section className={secao}>
        <div className="rotulo">Perfil olfativo</div>
        <Campo rotulo="Família olfativa">
          <input className="campo" list="familias" value={p.familia} onChange={(e) => set('familia', e.target.value)} placeholder="Escolha ou digite" />
          <datalist id="familias">{FAMILIAS.map((f) => <option key={f} value={f} />)}</datalist>
        </Campo>
        <div className="grid gap-3 sm:grid-cols-3">
          <Campo rotulo="Notas de topo"><input className="campo" value={p.notasTopo} onChange={(e) => set('notasTopo', e.target.value)} /></Campo>
          <Campo rotulo="Notas de coração"><input className="campo" value={p.notasCoracao} onChange={(e) => set('notasCoracao', e.target.value)} /></Campo>
          <Campo rotulo="Notas de fundo"><input className="campo" value={p.notasFundo} onChange={(e) => set('notasFundo', e.target.value)} /></Campo>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Campo rotulo="Projeção"><Nota valor={p.projecao} onChange={(n) => set('projecao', n)} /></Campo>
          <Campo rotulo="Fixação"><Nota valor={p.fixacao} onChange={(n) => set('fixacao', n)} /></Campo>
        </div>
        <Campo rotulo="Ocasião / estação"><Chips multi opcoes={OCASIOES} valor={p.ocasioes as never} onChange={(v: string[]) => set('ocasioes', v)} /></Campo>
        <Campo rotulo="Descrição para venda"><textarea rows={3} className="campo" value={p.descricao} onChange={(e) => set('descricao', e.target.value)} placeholder="Texto que vai na mensagem do WhatsApp/Instagram" /></Campo>
        <Campo rotulo="Tags" dica="Separadas por vírgula. Ex.: árabe, presente, doce"><input className="campo" value={tags} onChange={(e) => setTags(e.target.value)} /></Campo>
      </section>

      <section className={secao}>
        <div className="flex items-center justify-between">
          <div className="rotulo">Variações e preços</div>
          <button type="button" className="btn-claro py-1.5" onClick={() => setVars((l) => [...l, { tipo: 'decant', ml: '5', preco: '', custo: '', estoque: '', minimo: '2' }])}><Plus size={14} /> Variação</button>
        </div>
        {vars.map((v, i) => v.remover ? null : (
          <div key={i} className="rounded-xl bg-creme-200/50 p-3 dark:bg-cafe-800/60">
            <div className="mb-2 flex items-center justify-between gap-2">
              <select className="campo w-auto py-1.5 text-sm font-semibold" value={v.tipo} onChange={(e) => setVar(i, 'tipo', e.target.value)}>
                {TIPOS.map((t) => <option key={t} value={t}>{rotuloTipo[t]}</option>)}
              </select>
              <button type="button" className="p-1.5 text-red-600" onClick={() => (v.id ? setVar(i, 'remover', true) : setVars((l) => l.filter((_, j) => j !== i)))}><Trash2 size={16} /></button>
            </div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
              <Campo rotulo="ml"><input inputMode="decimal" className="campo" value={v.ml} onChange={(e) => setVar(i, 'ml', e.target.value)} /></Campo>
              <Campo rotulo="Preço de venda R$"><input inputMode="decimal" className="campo" value={v.preco} onChange={(e) => setVar(i, 'preco', e.target.value)} /></Campo>
              <Campo rotulo={v.id ? 'Custo médio' : 'Custo unit. R$'}><input inputMode="decimal" className="campo disabled:opacity-60" disabled={!!v.id} value={v.custo} onChange={(e) => setVar(i, 'custo', e.target.value)} /></Campo>
              <Campo rotulo={v.id ? 'Estoque' : 'Estoque inicial'}><input inputMode="numeric" className="campo disabled:opacity-60" disabled={!!v.id} value={v.estoque} onChange={(e) => setVar(i, 'estoque', e.target.value)} /></Campo>
              <Campo rotulo="Mínimo"><input inputMode="numeric" className="campo" value={v.minimo} onChange={(e) => setVar(i, 'minimo', e.target.value)} /></Campo>
            </div>
            {numero(v.preco) > 0 && numero(v.custo) > 0 && (
              <p className="mt-2 text-xs text-cafe-700/70 dark:text-creme-300/60">Margem: <b>{(((numero(v.preco) - numero(v.custo)) / numero(v.preco)) * 100).toFixed(0)}%</b> · lucro de R$ {(numero(v.preco) - numero(v.custo)).toFixed(2).replace('.', ',')} por unidade</p>
            )}
          </div>
        ))}
        {id && <p className="text-xs text-cafe-700/70 dark:text-creme-300/60">Estoque e custo das variações existentes mudam pela tela Estoque (entrada, ajuste, fracionamento), para manter o histórico.</p>}
      </section>

      <div className="pb-safe sticky bottom-[76px] z-20 lg:bottom-4">
        <button className="btn-ouro w-full py-3.5 text-base shadow-xl">{id ? 'Salvar alterações' : 'Cadastrar perfume'}</button>
      </div>
    </form>
  )
}
