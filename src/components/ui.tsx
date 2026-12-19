import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { X, Check, AlertTriangle, ImageOff } from 'lucide-react'

/* ---------- Toast + confirmação ---------- */
type Toast = { id: number; texto: string; tipo: 'ok' | 'erro' }
type Confirmacao = { titulo: string; texto?: string; ok?: string; perigo?: boolean; pedirMotivo?: boolean; resolve: (v: string | false) => void }
const Ctx = createContext<{ toast: (t: string, tipo?: Toast['tipo']) => void; confirmar: (o: Omit<Confirmacao, 'resolve'>) => Promise<string | false> }>(null!)
export const useUI = () => useContext(Ctx)

export function UIProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([])
  const [conf, setConf] = useState<Confirmacao | null>(null)
  const [motivo, setMotivo] = useState('')
  const toast = useCallback((texto: string, tipo: Toast['tipo'] = 'ok') => {
    const id = Math.random()
    setToasts((l) => [...l, { id, texto, tipo }])
    setTimeout(() => setToasts((l) => l.filter((x) => x.id !== id)), 2600)
  }, [])
  const confirmar = useCallback((o: Omit<Confirmacao, 'resolve'>) => new Promise<string | false>((resolve) => { setMotivo(''); setConf({ ...o, resolve }) }), [])
  const fechar = (v: string | false) => { conf?.resolve(v); setConf(null) }
  return (
    <Ctx.Provider value={{ toast, confirmar }}>
      {children}
      <div className="pointer-events-none fixed inset-x-0 top-3 z-[80] flex flex-col items-center gap-2 px-4">
        {toasts.map((t) => (
          <div key={t.id} className={`anim-surge pointer-events-auto flex items-center gap-2 rounded-full px-4 py-2 text-sm font-medium shadow-lg ${t.tipo === 'ok' ? 'bg-cafe-900 text-creme-100 dark:bg-creme-100 dark:text-cafe-900' : 'bg-red-600 text-white'}`}>
            {t.tipo === 'ok' ? <Check size={16} className="text-ouro-400" /> : <AlertTriangle size={16} />} {t.texto}
          </div>
        ))}
      </div>
      {conf && (
        <Modal aberto titulo={conf.titulo} fechar={() => fechar(false)}>
          {conf.texto && <p className="text-sm text-cafe-700 dark:text-creme-300">{conf.texto}</p>}
          {conf.pedirMotivo && <input autoFocus className="campo mt-3" placeholder="Motivo" value={motivo} onChange={(e) => setMotivo(e.target.value)} />}
          <div className="mt-5 flex justify-end gap-2">
            <button className="btn-claro" onClick={() => fechar(false)}>Voltar</button>
            <button className={conf.perigo ? 'btn bg-red-600 text-white' : 'btn-ouro'} disabled={conf.pedirMotivo && !motivo.trim()} onClick={() => fechar(motivo || 'ok')}>{conf.ok ?? 'Confirmar'}</button>
          </div>
        </Modal>
      )}
    </Ctx.Provider>
  )
}

/* ---------- Modal / bottom sheet ---------- */
export function Modal({ aberto, fechar, titulo, children, largo }: { aberto: boolean; fechar: () => void; titulo?: ReactNode; children: ReactNode; largo?: boolean }) {
  useEffect(() => {
    if (!aberto) return
    const k = (e: KeyboardEvent) => e.key === 'Escape' && fechar()
    window.addEventListener('keydown', k)
    document.body.style.overflow = 'hidden'
    return () => { window.removeEventListener('keydown', k); document.body.style.overflow = '' }
  }, [aberto, fechar])
  if (!aberto) return null
  return (
    <div className="fixed inset-0 z-[70] flex items-end justify-center bg-cafe-950/50 backdrop-blur-[2px] sm:items-center sm:p-6" onMouseDown={(e) => e.target === e.currentTarget && fechar()}>
      <div className={`anim-sobe sm:anim-surge flex max-h-[92dvh] w-full flex-col rounded-t-3xl bg-creme-50 shadow-2xl dark:bg-cafe-900 sm:rounded-3xl ${largo ? 'sm:max-w-2xl' : 'sm:max-w-md'}`}>
        <div className="flex items-center justify-between gap-3 px-5 pb-2 pt-4">
          <h2 className="titulo text-2xl">{titulo}</h2>
          <button className="rounded-full p-2 hover:bg-creme-200 dark:hover:bg-cafe-800" onClick={fechar} aria-label="Fechar"><X size={20} /></button>
        </div>
        <div className="overflow-y-auto px-5 pb-safe pt-1">{children}<div className="h-4" /></div>
      </div>
    </div>
  )
}

/* ---------- Formulários ---------- */
export function Campo({ rotulo, children, dica, className = '' }: { rotulo: string; children: ReactNode; dica?: string; className?: string }) {
  return (
    <label className={`block ${className}`}>
      <span className="mb-1 block text-xs font-medium text-cafe-700 dark:text-creme-300">{rotulo}</span>
      {children}
      {dica && <span className="mt-1 block text-[11px] text-cafe-700/70 dark:text-creme-300/60">{dica}</span>}
    </label>
  )
}

export function Chips<T extends string>({ opcoes, valor, onChange, multi }: { opcoes: readonly T[]; valor: T | T[]; onChange: (v: any) => void; multi?: boolean }) {
  const sel = (o: T) => (multi ? (valor as T[]).includes(o) : valor === o)
  return (
    <div className="flex flex-wrap gap-2">
      {opcoes.map((o) => (
        <button type="button" key={o} className={`chip ${sel(o) ? 'chip-on' : ''}`}
          onClick={() => (multi ? onChange(sel(o) ? (valor as T[]).filter((x) => x !== o) : [...(valor as T[]), o]) : onChange(o))}>{o}</button>
      ))}
    </div>
  )
}

export function Nota({ valor, onChange }: { valor?: number; onChange?: (n: number) => void }) {
  return (
    <div className="flex gap-1">
      {[1, 2, 3, 4, 5].map((n) => (
        <button type="button" key={n} disabled={!onChange} onClick={() => onChange?.(n === valor ? 0 : n)}
          className={`h-2.5 w-7 rounded-full transition ${n <= (valor ?? 0) ? 'bg-ouro-500' : 'bg-creme-300 dark:bg-cafe-700'}`} aria-label={`${n}`} />
      ))}
    </div>
  )
}

/* ---------- Diversos ---------- */
export function Cabecalho({ titulo, sub, acoes }: { titulo: string; sub?: ReactNode; acoes?: ReactNode }) {
  return (
    <div className="mb-5 flex items-end justify-between gap-3">
      <div>
        <h1 className="titulo text-3xl leading-tight sm:text-4xl">{titulo}</h1>
        {sub && <p className="mt-0.5 text-sm text-cafe-700/80 dark:text-creme-300/70">{sub}</p>}
      </div>
      {acoes && <div className="flex shrink-0 gap-2">{acoes}</div>}
    </div>
  )
}

export function Vazio({ icone, texto, acao }: { icone: ReactNode; texto: string; acao?: ReactNode }) {
  return (
    <div className="card flex flex-col items-center gap-3 px-6 py-12 text-center">
      <div className="text-ouro-500">{icone}</div>
      <p className="max-w-xs text-sm text-cafe-700 dark:text-creme-300">{texto}</p>
      {acao}
    </div>
  )
}

export function resolverFoto(src?: string) {
  if (!src) return ''
  if (/^(data:|blob:|https?:)/.test(src)) return src
  return `${import.meta.env.BASE_URL}${src}`
}

export function Foto({ src, className = '', alt = '' }: { src?: string; className?: string; alt?: string }) {
  const [erro, setErro] = useState(false)
  if (!src || erro)
    return <div className={`flex items-center justify-center bg-creme-200 text-creme-300 dark:bg-cafe-800 dark:text-cafe-700 ${className}`}><ImageOff size={22} /></div>
  return <img src={resolverFoto(src)} alt={alt} loading="lazy" onError={() => setErro(true)} className={`object-cover ${className}`} />
}

export function Busca({ valor, onChange, placeholder }: { valor: string; onChange: (s: string) => void; placeholder: string }) {
  const ref = useRef<HTMLInputElement>(null)
  return (
    <div className="relative">
      <input ref={ref} className="campo pl-10" value={valor} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} type="search" />
      <svg className="pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-ouro-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
    </div>
  )
}

export const norm = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
