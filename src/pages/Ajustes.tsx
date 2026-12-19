import { useEffect, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Download, Upload, Moon, Sun, Sparkles, Trash2, RotateCcw, ShieldCheck } from 'lucide-react'
import { db, agora, auditar, getConfig, setConfig } from '../lib/db'
import { carregarDemo, apagarTudo } from '../lib/demo'
import { baixarArquivo, data, dataHora, chaveDia } from '../lib/fmt'
import { useTema } from '../App'
import { Cabecalho, useUI } from '../components/ui'

export default function Ajustes() {
  const { escuro, alternar } = useTema()
  const { toast, confirmar } = useUI()
  const [uso, setUso] = useState<string>('')
  const ultimoBackup = useLiveQuery(() => getConfig<number>('ultimoBackup', 0))
  const lixeira = useLiveQuery(async () => {
    const [p, c] = await Promise.all([db.produtos.toArray(), db.clientes.toArray()])
    return [...p.filter((x) => x.excluidoEm).map((x) => ({ tabela: 'produtos' as const, id: x.id!, nome: `${x.marca} ${x.nome}`, em: x.excluidoEm! })),
      ...c.filter((x) => x.excluidoEm).map((x) => ({ tabela: 'clientes' as const, id: x.id!, nome: x.nome, em: x.excluidoEm! }))]
  })
  const auditoria = useLiveQuery(() => db.auditoria.orderBy('data').reverse().limit(30).toArray())

  useEffect(() => {
    navigator.storage?.estimate?.().then((e) => setUso(`${((e.usage ?? 0) / 1048576).toFixed(1)} MB usados`))
  }, [])

  async function exportar() {
    const dump: Record<string, unknown[]> = {}
    for (const t of db.tables) dump[t.name] = await t.toArray()
    baixarArquivo(`rl-perfumes-backup-${chaveDia(agora())}.json`, JSON.stringify({ app: 'rl-perfumes', versao: 1, data: agora(), dados: dump }), 'application/json')
    await setConfig('ultimoBackup', agora())
    toast('Backup baixado')
  }

  async function importar(f: File) {
    try {
      const j = JSON.parse(await f.text())
      if (j.app !== 'rl-perfumes' || !j.dados) throw new Error('Arquivo não é um backup da RL Perfumes')
      if (!(await confirmar({ titulo: 'Restaurar backup?', texto: `Backup de ${dataHora(j.data)}. Todos os dados atuais deste aparelho serão substituídos.`, ok: 'Restaurar', perigo: true }))) return
      await db.transaction('rw', db.tables, async () => {
        for (const t of db.tables) { await t.clear(); if (j.dados[t.name]) await t.bulkAdd(j.dados[t.name]) }
      })
      toast('Backup restaurado')
    } catch (e) { toast((e as Error).message, 'erro') }
  }

  const dias = ultimoBackup ? Math.floor((agora() - ultimoBackup) / 86400000) : null
  const sec = 'card p-4 space-y-3'
  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <Cabecalho titulo="Ajustes" />

      <section className={sec}>
        <div className="rotulo">Aparência</div>
        <button className="btn-claro" onClick={alternar}>{escuro ? <Sun size={16} /> : <Moon size={16} />} Usar modo {escuro ? 'claro' : 'escuro'}</button>
      </section>

      <section className={sec}>
        <div className="rotulo">Backup</div>
        <p className="text-sm text-cafe-700 dark:text-creme-300">
          Os dados ficam salvos <b>neste aparelho</b> ({uso || 'calculando…'}). Baixe um backup toda semana e guarde no Google Drive ou WhatsApp.{' '}
          {dias == null ? <b className="text-amber-700 dark:text-amber-400">Você ainda não fez nenhum backup.</b> : <>Último backup: <b>{data(ultimoBackup!)}</b>{dias > 7 && <b className="text-amber-700 dark:text-amber-400"> (há {dias} dias)</b>}.</>}
        </p>
        <div className="flex flex-wrap gap-2">
          <button className="btn-ouro" onClick={exportar}><Download size={16} /> Baixar backup</button>
          <label className="btn-claro cursor-pointer"><Upload size={16} /> Restaurar backup<input type="file" accept=".json,application/json" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) importar(f); e.target.value = '' }} /></label>
        </div>
      </section>

      <section className={sec}>
        <div className="rotulo">Lixeira</div>
        {lixeira?.length ? lixeira.map((x) => (
          <div key={x.tabela + x.id} className="flex items-center justify-between text-sm">
            <span>{x.nome} <span className="text-xs text-cafe-700/60 dark:text-creme-300/50">· {x.tabela === 'produtos' ? 'perfume' : 'cliente'} · {data(x.em)}</span></span>
            <button className="btn-claro py-1.5" onClick={async () => { await db.table(x.tabela).update(x.id, { excluidoEm: null }); await auditar(x.tabela, x.id, 'restaurar'); toast('Restaurado') }}><RotateCcw size={14} /> Restaurar</button>
          </div>
        )) : <p className="text-sm text-cafe-700/60">Vazia.</p>}
      </section>

      <section className={sec}>
        <div className="rotulo flex items-center gap-1"><ShieldCheck size={13} /> Registro de alterações</div>
        <div className="max-h-56 space-y-1 overflow-y-auto text-xs">
          {auditoria?.map((a) => <div key={a.id} className="flex gap-2"><span className="w-28 shrink-0 text-cafe-700/60 dark:text-creme-300/50">{dataHora(a.data)}</span><span>{a.acao} · {a.tabela} #{a.registroId}</span></div>)}
          {!auditoria?.length && <p className="text-cafe-700/60">Nada registrado ainda.</p>}
        </div>
      </section>

      <section className={sec}>
        <div className="rotulo">Dados de demonstração</div>
        <p className="text-sm text-cafe-700 dark:text-creme-300">Para testar o app com os 5 perfumes de exemplo, ou apagar tudo e começar a operação real.</p>
        <div className="flex flex-wrap gap-2">
          <button className="btn-claro" onClick={async () => {
            if (!(await confirmar({ titulo: 'Carregar demonstração?', texto: 'Adiciona perfumes, clientes e vendas de exemplo aos dados atuais.' }))) return
            await carregarDemo(); toast('Demonstração carregada')
          }}><Sparkles size={16} /> Carregar demonstração</button>
          <button className="btn-perigo" onClick={async () => {
            if (!(await confirmar({ titulo: 'Apagar TODOS os dados?', texto: 'Perfumes, estoque, vendas, clientes e despesas deste aparelho serão apagados definitivamente. Faça um backup antes. Digite APAGAR para confirmar.', ok: 'Apagar tudo', perigo: true, pedirMotivo: true }).then((m) => m === 'APAGAR'))) return toast('Nada foi apagado', 'erro')
            await apagarTudo(); toast('Dados apagados')
          }}><Trash2 size={16} /> Apagar tudo</button>
        </div>
      </section>

      <p className="pb-4 text-center text-xs text-cafe-700/50 dark:text-creme-300/40">RL Perfumes · Gestão v0.1 · funciona offline</p>
    </div>
  )
}
