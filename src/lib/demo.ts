import { db, agora, gerarSku, movimentar, registrarVenda, getConfig, setConfig, type Produto, type TipoVariacao, type FormaPagamento, type Canal } from './db'

type P = Omit<Produto, 'id' | 'sku' | 'criadoEm' | 'atualizadoEm'> & {
  variacoes: { tipo: TipoVariacao; ml: number; preco: number; custo: number; entrada: number; minimo: number }[]
}

const produtos: P[] = [
  {
    marca: 'Maison Alhambra', nome: 'Erina', linha: 'NTS', ano: 2023, concentracao: 'EDP', genero: 'feminino', familia: 'Floral',
    notasTopo: 'Lichia, framboesa, bergamota', notasCoracao: 'Rosa, peônia, frésia', notasFundo: 'Baunilha, almíscar, cedro',
    projecao: 4, fixacao: 4, ocasioes: ['Dia', 'Encontro', 'Primavera'], origem: 'Emirados Árabes', ean: '6291108739467',
    fotos: ['demo/erina.jpg'], descricao: 'Fragrância feminina floral adocicada com toque sofisticado e marcante.', tags: ['árabe', 'doce'], status: 'ativo',
    variacoes: [
      { tipo: 'lacrado', ml: 100, preco: 189.9, custo: 98, entrada: 6, minimo: 2 },
      { tipo: 'decant', ml: 5, preco: 29.9, custo: 7.4, entrada: 8, minimo: 3 },
      { tipo: 'decant', ml: 10, preco: 49.9, custo: 12.3, entrada: 4, minimo: 2 },
    ],
  },
  {
    marca: 'RL Perfumes', nome: 'Exclusivo Edição Especial', linha: 'Edição Especial', concentracao: 'Parfum', genero: 'unissex', familia: 'Amadeirada',
    notasTopo: 'Bergamota, cardamomo', notasCoracao: 'Íris, jasmim', notasFundo: 'Oud, âmbar, sândalo',
    projecao: 4, fixacao: 5, ocasioes: ['Noite', 'Ocasiões especiais', 'Inverno'], origem: 'Emirados Árabes',
    fotos: ['demo/exclusivo.jpg'], descricao: 'Embalagem cilíndrica verde-água com acabamento elegante e detalhes dourados.', tags: ['presente', 'luxo'], status: 'ativo',
    variacoes: [{ tipo: 'lacrado', ml: 100, preco: 349.9, custo: 190, entrada: 3, minimo: 1 }],
  },
  {
    marca: 'Calvin Klein', nome: 'CK One', ano: 1994, concentracao: 'EDT', genero: 'unissex', familia: 'Cítrica',
    notasTopo: 'Limão, bergamota, abacaxi', notasCoracao: 'Chá verde, jasmim, violeta', notasFundo: 'Almíscar, cedro, âmbar',
    projecao: 3, fixacao: 3, ocasioes: ['Dia', 'Trabalho', 'Verão'], origem: 'Estados Unidos', ean: '0088300107407',
    fotos: ['demo/ckone.jpg'], descricao: 'Cítrico aromático fresco e versátil com notas de limão, chá verde, bergamota e almíscar.', tags: ['clássico', 'fresco'], status: 'ativo',
    variacoes: [
      { tipo: 'lacrado', ml: 100, preco: 279.9, custo: 165, entrada: 4, minimo: 2 },
      { tipo: 'lacrado', ml: 200, preco: 399.9, custo: 238, entrada: 2, minimo: 1 },
      { tipo: 'decant', ml: 10, preco: 44.9, custo: 19, entrada: 5, minimo: 2 },
    ],
  },
  {
    marca: 'Ferrari', nome: 'Scuderia Ferrari Black', ano: 1999, concentracao: 'EDT', genero: 'masculino', familia: 'Amadeirada',
    notasTopo: 'Limão, bergamota, ameixa', notasCoracao: 'Cardamomo, canela, cedro', notasFundo: 'Baunilha, sândalo, tonka',
    projecao: 3, fixacao: 3, ocasioes: ['Dia', 'Trabalho', 'Ano todo'], origem: 'Itália',
    fotos: ['demo/ferrari.jpg'], descricao: 'Amadeirado cítrico marcante com notas de limão, bergamota, ameixa, cardamomo, cedro e baunilha.', tags: ['custo-benefício'], status: 'ativo',
    variacoes: [
      { tipo: 'lacrado', ml: 125, preco: 219.9, custo: 128, entrada: 5, minimo: 2 },
      { tipo: 'tester', ml: 125, preco: 179.9, custo: 105, entrada: 1, minimo: 0 },
    ],
  },
  {
    marca: 'Maison Alhambra', nome: 'Delilah Blanc', ano: 2023, concentracao: 'EDP', genero: 'feminino', familia: 'Floral frutada',
    notasTopo: 'Bergamota, pêssego branco', notasCoracao: 'Flor de laranjeira, jasmim', notasFundo: 'Almíscar, baunilha',
    projecao: 4, fixacao: 4, ocasioes: ['Dia', 'Noite', 'Primavera'], origem: 'Emirados Árabes',
    fotos: ['demo/delilah.jpg'], descricao: 'Floral frutado feminino com notas de bergamota, pêssego branco, flor de laranjeira, almíscar e baunilha.', tags: ['árabe', 'delicado'], status: 'ativo',
    variacoes: [
      { tipo: 'lacrado', ml: 100, preco: 199.9, custo: 105, entrada: 1, minimo: 2 },
      { tipo: 'decant', ml: 5, preco: 29.9, custo: 7.8, entrada: 2, minimo: 3 },
    ],
  },
]

const clientes = [
  { nome: 'Ana Paula Souza', telefone: '34991234567', instagram: '@anapaula.s', aniversario: '28/12', cidade: 'Tupaciguara', preferencias: 'Florais doces, árabes' },
  { nome: 'Marcos Vinícius', telefone: '34998765432', instagram: '@marcosv', aniversario: '15/03', cidade: 'Uberlândia', preferencias: 'Amadeirados, fixação alta' },
  { nome: 'Juliana Ribeiro', telefone: '34992223344', aniversario: '02/01', cidade: 'Tupaciguara', preferencias: 'Frescos para o dia a dia' },
  { nome: 'Carlos Henrique', telefone: '34993334455', instagram: '@carlosh', cidade: 'Araguari', preferencias: 'Gosta de decants para testar' },
]

async function cadastrarProdutos(lista: P[], obs: string) {
  const t = agora()
  const dia = 86400000
  const varIds: { id: number; produtoId: number; preco: number; tipo: TipoVariacao }[] = []
  for (const p of lista) {
    const { variacoes, ...dados } = p
    const pid = await db.produtos.add({ ...dados, sku: gerarSku(p.marca, p.nome), criadoEm: t - 40 * dia, atualizadoEm: t })
    for (const v of variacoes) {
      const vid = await db.variacoes.add({
        produtoId: pid, tipo: v.tipo, ml: v.ml, sku: gerarSku(p.marca, p.nome, v.ml, v.tipo), preco: v.preco, custo: 0,
        estoque: 0, estoqueMinimo: v.minimo, criadoEm: t, atualizadoEm: t,
      })
      await movimentar({ variacaoId: vid, produtoId: pid, tipo: 'entrada', qtd: v.entrada + 3, custoUnit: v.custo, data: t - 35 * dia, obs })
      varIds.push({ id: vid, produtoId: pid, preco: v.preco, tipo: v.tipo })
    }
  }
  return varIds
}

/** Na primeira abertura (banco vazio), já deixa 3 perfumes de demonstração cadastrados. */
export async function cadastroInicial() {
  if (await getConfig('cadastroInicial', false)) return
  await setConfig('cadastroInicial', true)
  if ((await db.produtos.count()) > 0) return
  const tres = ['Delilah Blanc', 'CK One', 'Scuderia Ferrari Black']
  await cadastrarProdutos(produtos.filter((p) => tres.includes(p.nome)).map((p) => ({ ...p, tags: [...p.tags, 'demonstração'] })), 'Estoque inicial (demonstração, preço fictício)')
}

export async function carregarDemo() {
  const t = agora()
  const dia = 86400000
  const varIds = await cadastrarProdutos(produtos, 'Compra inicial (demonstração)')
  await db.fornecedores.add({ nome: 'Importadora Exemplo', contato: 'Fornecedor de demonstração', telefone: '11999990000', criadoEm: t, atualizadoEm: t })
  const cids: number[] = []
  for (const c of clientes) cids.push(await db.clientes.add({ ...c, criadoEm: t - 30 * dia, atualizadoEm: t }))

  const pagamentos: FormaPagamento[] = ['Pix', 'Pix', 'Pix', 'Crédito', 'Dinheiro', 'Débito']
  const canais: Canal[] = ['WhatsApp', 'WhatsApp', 'Instagram', 'Presencial']
  let seed = 7
  const rnd = () => ((seed = (seed * 9301 + 49297) % 233280) / 233280)
  for (let i = 0; i < 14; i++) {
    const v = varIds[Math.floor(rnd() * varIds.length)]
    const vv = await db.variacoes.get(v.id)
    const pr = await db.produtos.get(v.produtoId)
    if (!vv || !pr || vv.estoque < 4) continue
    await registrarVenda({
      data: t - Math.floor(rnd() * 28 + 1) * dia - Math.floor(rnd() * 8) * 3600000,
      clienteId: rnd() > 0.3 ? cids[Math.floor(rnd() * cids.length)] : undefined,
      itens: [{ variacaoId: v.id, produtoId: v.produtoId, descricao: `${pr.nome} ${vv.ml} ml`, qtd: 1, precoUnit: vv.preco, custoUnit: vv.custo }],
      desconto: rnd() > 0.7 ? 10 : 0, frete: 0, pagamento: pagamentos[Math.floor(rnd() * pagamentos.length)],
      canal: canais[Math.floor(rnd() * canais.length)], pago: true,
    })
  }
  await db.despesas.bulkAdd([
    { data: t - 20 * dia, categoria: 'Embalagens', descricao: 'Sacolas e caixas de presente', valor: 85, criadoEm: t, atualizadoEm: t },
    { data: t - 12 * dia, categoria: 'Marketing', descricao: 'Impulsionamento Instagram', valor: 60, criadoEm: t, atualizadoEm: t },
    { data: t - 5 * dia, categoria: 'Frete', descricao: 'Envios pelos Correios', valor: 42.5, criadoEm: t, atualizadoEm: t },
  ])
}

export async function apagarTudo() {
  await db.transaction('rw', db.tables, async () => {
    for (const tb of db.tables) if (tb.name !== 'config') await tb.clear()
  })
}
