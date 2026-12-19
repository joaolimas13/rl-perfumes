# RL Perfumes — Gestão

App de gestão (PWA) para a RL Perfumes: catálogo, estoque com decants/fracionamento, vendas rápidas, clientes, financeiro e backups.

- **Acesse:** https://joaolimas13.github.io/rl-perfumes/
- No celular, abra o link e use “Adicionar à tela inicial” para instalar.
- Os dados ficam salvos **no próprio aparelho** (IndexedDB) e funcionam offline. Faça backup em **Ajustes**.

## Desenvolvimento

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # gera dist/ (base /rl-perfumes/)
```

Publicar no GitHub Pages: `npm run deploy` (compila e envia `dist/` para a branch `gh-pages`).

Stack: React 18 + TypeScript + Vite + Tailwind + Dexie (IndexedDB) + Recharts + vite-plugin-pwa.
