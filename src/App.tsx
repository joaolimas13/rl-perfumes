import { useEffect, useState } from 'react'
import { NavLink, Route, Routes, useLocation, Navigate } from 'react-router-dom'
import { LayoutDashboard, ShoppingBag, Sparkles, Boxes, Menu, Receipt, Users, Wallet, Settings, Moon, Sun, X, Truck } from 'lucide-react'
import Painel from './pages/Painel'
import Vender from './pages/Vender'
import Catalogo from './pages/Catalogo'
import ProdutoForm from './pages/ProdutoForm'
import ProdutoDetalhe from './pages/ProdutoDetalhe'
import Estoque from './pages/Estoque'
import Vendas from './pages/Vendas'
import Clientes from './pages/Clientes'
import Financeiro from './pages/Financeiro'
import Ajustes from './pages/Ajustes'
import Fornecedores from './pages/Fornecedores'

const itens = [
  { to: '/', rotulo: 'Painel', icone: LayoutDashboard },
  { to: '/vender', rotulo: 'Vender', icone: ShoppingBag },
  { to: '/catalogo', rotulo: 'Catálogo', icone: Sparkles },
  { to: '/estoque', rotulo: 'Estoque', icone: Boxes },
  { to: '/vendas', rotulo: 'Vendas', icone: Receipt },
  { to: '/clientes', rotulo: 'Clientes', icone: Users },
  { to: '/financeiro', rotulo: 'Financeiro', icone: Wallet },
  { to: '/fornecedores', rotulo: 'Fornecedores', icone: Truck },
  { to: '/ajustes', rotulo: 'Ajustes', icone: Settings },
]

export function useTema() {
  const [escuro, setEscuro] = useState(() => document.documentElement.classList.contains('dark'))
  const alternar = () => {
    const n = !escuro
    setEscuro(n)
    document.documentElement.classList.toggle('dark', n)
    localStorage.setItem('rl-tema', n ? 'escuro' : 'claro')
    document.querySelector('meta[name=theme-color]')?.setAttribute('content', n ? '#161311' : '#faf7f2')
  }
  return { escuro, alternar }
}

const logo = `${import.meta.env.BASE_URL}logo.png`

export default function App() {
  const { escuro, alternar } = useTema()
  const [mais, setMais] = useState(false)
  const loc = useLocation()
  const [online, setOnline] = useState(navigator.onLine)
  useEffect(() => { setMais(false); window.scrollTo(0, 0) }, [loc.pathname])
  useEffect(() => {
    const on = () => setOnline(true), off = () => setOnline(false)
    window.addEventListener('online', on); window.addEventListener('offline', off)
    return () => { window.removeEventListener('online', on); window.removeEventListener('offline', off) }
  }, [])

  const inferior = [itens[0], itens[2], itens[1], itens[3]]
  return (
    <div className="min-h-dvh lg:flex">
      {/* lateral desktop */}
      <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 flex-col border-r border-creme-300/70 bg-creme-50/70 px-4 py-6 dark:border-cafe-800 dark:bg-cafe-900/60 lg:flex">
        <img src={logo} alt="RL Perfumes" className="mx-auto mb-2 w-36" />
        <div className="linha-ouro mb-5" />
        <nav className="flex flex-1 flex-col gap-1">
          {itens.map(({ to, rotulo, icone: I }) => (
            <NavLink key={to} to={to} end={to === '/'} className={({ isActive }) => `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${isActive ? 'bg-ouro-500/15 text-ouro-700 dark:text-ouro-300' : 'hover:bg-creme-200 dark:hover:bg-cafe-800'}`}>
              <I size={18} /> {rotulo}
            </NavLink>
          ))}
        </nav>
        <button className="btn-claro mt-4" onClick={alternar}>{escuro ? <Sun size={16} /> : <Moon size={16} />} Modo {escuro ? 'claro' : 'escuro'}</button>
      </aside>

      <div className="min-w-0 flex-1">
        {/* topo mobile */}
        <header className="sticky top-0 z-30 flex items-center justify-between border-b border-creme-300/60 bg-creme-100/85 px-4 py-2 backdrop-blur dark:border-cafe-800 dark:bg-cafe-950/85 lg:hidden">
          <img src={logo} alt="RL Perfumes" className="h-9" />
          <div className="flex items-center gap-1">
            {!online && <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-[11px] font-semibold text-amber-700 dark:text-amber-400">offline</span>}
            <button className="rounded-full p-2" onClick={alternar} aria-label="Alternar tema">{escuro ? <Sun size={20} /> : <Moon size={20} />}</button>
          </div>
        </header>

        <main className="mx-auto max-w-6xl px-4 pb-28 pt-5 sm:px-6 lg:pb-10 lg:pt-8">
          <Routes>
            <Route path="/" element={<Painel />} />
            <Route path="/vender" element={<Vender />} />
            <Route path="/catalogo" element={<Catalogo />} />
            <Route path="/produto/novo" element={<ProdutoForm />} />
            <Route path="/produto/:id" element={<ProdutoDetalhe />} />
            <Route path="/produto/:id/editar" element={<ProdutoForm />} />
            <Route path="/estoque" element={<Estoque />} />
            <Route path="/vendas" element={<Vendas />} />
            <Route path="/clientes" element={<Clientes />} />
            <Route path="/financeiro" element={<Financeiro />} />
            <Route path="/fornecedores" element={<Fornecedores />} />
            <Route path="/ajustes" element={<Ajustes />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </main>
      </div>

      {/* navegação inferior mobile */}
      <nav className="pb-safe fixed inset-x-0 bottom-0 z-40 border-t border-creme-300/70 bg-creme-50/95 backdrop-blur dark:border-cafe-800 dark:bg-cafe-900/95 lg:hidden">
        <div className="mx-auto grid max-w-md grid-cols-5 items-end px-2 pt-1.5">
          {inferior.slice(0, 2).map((i) => <ItemNav key={i.to} {...i} />)}
          <NavLink to="/vender" className="-mt-6 flex flex-col items-center">
            {({ isActive }) => (<>
              <span className={`flex h-14 w-14 items-center justify-center rounded-full bg-gradient-to-b from-ouro-400 to-ouro-600 text-white shadow-lg shadow-ouro-700/40 ring-4 ring-creme-50 dark:ring-cafe-900 ${isActive ? 'scale-105' : ''}`}><ShoppingBag size={24} /></span>
              <span className="mt-0.5 text-[11px] font-semibold text-ouro-600 dark:text-ouro-400">Vender</span>
            </>)}
          </NavLink>
          <ItemNav {...inferior[3]} />
          <button onClick={() => setMais(true)} className="flex flex-col items-center gap-0.5 py-1 text-cafe-700/70 dark:text-creme-300/60">
            <Menu size={22} /><span className="text-[11px] font-medium">Mais</span>
          </button>
        </div>
      </nav>

      {mais && (
        <div className="fixed inset-0 z-50 bg-cafe-950/50 lg:hidden" onClick={() => setMais(false)}>
          <div className="anim-sobe pb-safe absolute inset-x-0 bottom-0 rounded-t-3xl bg-creme-50 p-5 dark:bg-cafe-900" onClick={(e) => e.stopPropagation()}>
            <div className="mb-3 flex items-center justify-between"><span className="titulo text-2xl">Menu</span><button onClick={() => setMais(false)} className="p-2"><X size={20} /></button></div>
            <div className="grid grid-cols-3 gap-3">
              {itens.filter((i) => !inferior.includes(i)).map(({ to, rotulo, icone: I }) => (
                <NavLink key={to} to={to} className="card flex flex-col items-center gap-2 py-4 text-sm font-medium"><I size={22} className="text-ouro-500" />{rotulo}</NavLink>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

function ItemNav({ to, rotulo, icone: I }: (typeof itens)[number]) {
  return (
    <NavLink to={to} end={to === '/'} className={({ isActive }) => `flex flex-col items-center gap-0.5 py-1 ${isActive ? 'text-ouro-600 dark:text-ouro-400' : 'text-cafe-700/70 dark:text-creme-300/60'}`}>
      <I size={22} /><span className="text-[11px] font-medium">{rotulo}</span>
    </NavLink>
  )
}
