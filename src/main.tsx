import React from 'react'
import ReactDOM from 'react-dom/client'
import { HashRouter } from 'react-router-dom'
import { registerSW } from 'virtual:pwa-register'
import App from './App'
import { UIProvider } from './components/ui'
import { cadastroInicial } from './lib/demo'
import './index.css'

if (import.meta.env.PROD) registerSW({ immediate: true })
navigator.storage?.persist?.()
cadastroInicial().catch(console.error)

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <HashRouter>
      <UIProvider>
        <App />
      </UIProvider>
    </HashRouter>
  </React.StrictMode>,
)
