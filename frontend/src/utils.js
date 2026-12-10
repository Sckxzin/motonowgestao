export const FILIAIS = [
  'ESCADA','IPOJUCA','RIBEIRAO','SAO JOSE','CATENDE',
  'XEXEU','MARAGOGI','CHA GRANDE','TENDA','FABRICA','BRENO ESCADA',
];

export const FILIAIS_VENDA = [...FILIAIS, 'DIRETORIA', 'DISTRIBUIÇÃO'];

export const LOJAS_RETIRADA = [
  'ESCADA','IPOJUCA','RIBEIRAO','SAO JOSE','CATENDE',
  'XEXEU','MARAGOGI','CHA GRANDE','BRENO ESCADA',
  'DIRETORIA','DISTRIBUIÇÃO',
];

export const VALOR_MINIMO_VENDA = {
  'PHONEIX S 50':       8500,
  'PHOENIX S 50':       8500,
  'PHOENIX 50S':        8500,
  'PHOENIX 50 S EFI':   9800,
  'JET 50':             9800,
  'NEW JET 50':         10300,
  'NEW JET 50 EFI':     10300,
  'RIO 125':            10650,
  'JET 125SS':          10500,
  'JET 125 SS':         10500,
  'NEW JET 125':        11300,
  'JET 125 EFI':        12390,
  'NEW JET EFI':        12390,
  'JEF 150S':           13990,
  'JEF 150':            13990,
  'JEF 150 EFI':        15500,
  'NEW JEF':            15000,
  'SHI 175':            14390,
  'SHI 175 CARB':       14390,
  'NEW SHI':            15600,
  'NEW SHI 175 EFI':    17200,
  'NEW SHI 175 CARB':   15600,
  'NEW SHI EFI':        17200,
  'SHI 175S EFI':       16800,
  'SHI 175 EFI':        16800,
  'FREE 150 EFI':       12000,
  'URBAN 150 EFI':      20000,
  'SHI 250 EFI':        22500,
  'STORM 200':          20390,
  'FLASH 250':          22800,
  'TITANIUM':           25428,
  'DENVER':             25428,
  'IRON':               23490,
  'IRON 250':           23490,
  'SBM 250':            0,
  'PT1':                6800,
  'PT1 S':              7000,
  'PT1S':               7000,
  'ATV 125':            15500,
  'ATV 125 EFI':        17000,
  'ATV 200':            22788,
  'ATV EFI 200':        25000,
  'NEW ATV 200 EFI':    25000,
  'NEW JET 125 EFI':    12000,
  'URBAN LITE':         13000,
  'SWM 400':            0,
};

export function getValorMinimoVenda(modelo) {
  if (!modelo) return '';
  const m = modelo.toUpperCase().trim();
  if (VALOR_MINIMO_VENDA[m] != null) return VALOR_MINIMO_VENDA[m];
  for (const [k, v] of Object.entries(VALOR_MINIMO_VENDA)) {
    if (m.includes(k.toUpperCase()) || k.toUpperCase().includes(m)) return v;
  }
  return '';
}

export const MODELOS_MOTOS = [
  { modelo:'JET 125 SS',       motonow:8390,  santander:8900,  sant:false },
  { modelo:'SHI 175 EFI',      motonow:13790, santander:14900, sant:true  },
  { modelo:'STORM 200',        motonow:17990, santander:19100, sant:true  },
  { modelo:'JEF 150',          motonow:11090, santander:12200, sant:true  },
  { modelo:'JET 50',           motonow:7990,  santander:8500,  sant:true  },
  { modelo:'URBAN 150 EFI',    motonow:16990, santander:18100, sant:true  },
  { modelo:'NEW JET 125',      motonow:8889,  santander:9500,  sant:true  },
  { modelo:'SHI 175 CARB',     motonow:11790, santander:12900, sant:true  },
  { modelo:'IRON 250',         motonow:18490, santander:19600, sant:true  },
  { modelo:'ATV 125 EFI',      motonow:11989, santander:15000, sant:true  },
  { modelo:'NEW JEF',          motonow:11390, santander:12600, sant:true  },
  { modelo:'PHOENIX 50',      motonow:6490,  santander:7100,  sant:true  },
  { modelo:'JEF 150 EFI',      motonow:11390, santander:13800, sant:true  },
  { modelo:'NEW ATV 200 EFI',  motonow:21490, santander:23600, sant:true  },
  { modelo:'NEW SHI 175 CARB', motonow:12990, santander:14100, sant:true  },
  { modelo:'NEW SHI 175 EFI',  motonow:13990, santander:15300, sant:true  },
  { modelo:'PT1',              motonow:4790,  santander:5590,  sant:true  },
  { modelo:'PT1S',             motonow:4790,  santander:5790,  sant:true  },
  { modelo:'PT4 PRO',          motonow:7990,  santander:8300,  sant:true  },
  { modelo:'NEW JET 50',       motonow:8489,  santander:9100,  sant:true  },
  { modelo:'RIO 125 EFI',      motonow:9990,  santander:10600, sant:true  },
  { modelo:'RIO 125',          motonow:8390,  santander:8900,  sant:true  },
  { modelo:'JEF 170',          motonow:11990, santander:13100, sant:true },
  { modelo:'SHI 250 EFI',      motonow:16990, santander:18400, sant:true },
  { modelo:'SBM 150',          motonow:13989, santander:14700, sant:true },
  { modelo:'NEW JET 125 EFI',  motonow:10490, santander:11100, sant: true},
  { modelo:'URBAN LITE',       motonow:9989, santander:10600, sant:true},
  { modelo:'BIKE S 12',        motonow:0, santander:0, sant:true},
  { modelo:'SWM 400',          motonow:0, santander:0, sant:true},
  { modelo: 'SE1',             motonow:9990, santander:0, sant:true},
];

// Todos os valores +R$100 (reajuste pedido em 2026-12-10). PT1/PT1S/PT4 PRO/
// JEF 170/SHI 250 EFI entraram aqui também — já vendíveis (estão no
// MODELOS_MOTOS) mas sem repasse cadastrado nesta tabela, igual já aconteceu
// antes com BIKE S 12/SWM 400/SE1/BIKE S 17.
const REPASSE = {
  JET125SS:9000, SHI175EFI:15000, STORM200:19299, JEF150:12300, JET50:8600,
  NEWJET125:9600, URBAN150EFI:18200, IRON250:19700, ATV125EFI:16100,
  SHI175CARB:13000, NEWJEF:12700, PHOENIX50:7200, JEF150EFI:13900,
  NEWATV200EFI:23700, NEWSHI175CARB:14200, NEWSHI175EFI:15400,
  PT1:5690, PT1S:5890, PT4PRO:8400, JEF170:13200, SHI250EFI:18500,
  NEWJET50:9200, RIO125EFI:10700, RIO125:9000, SBM150:14800, NEWJET125EFI:11200, URBANLITE:10700,
  BIKES12:100, SWM400:100, SE1:100, BIKES17:100,
};

export const FILIAIS_REPASSE = ['SAO JOSE','MARAGOGI','CATENDE','XEXEU'];
export const FORMAS_PGTO = ['PIX','À VISTA','DÉBITO','CRÉDITO','GARANTIA','E-commerce'];
export const COMO_CHEGOU = ['Tenda','Veio em loja','Leads'];
export const BANCOS_FINANCIAMENTO = ['BANCO PAN','MOTRIX','BV','MOTO DA GENTE','BRADESCO','SANTANDER'];

// Monta um texto padronizado de forma_pagamento (venda de moto) a partir das
// escolhas estruturadas do modal, em vez de deixar o vendedor digitar livre.
export function montarFormaPagamento({ pagTipo, pagBanco, pagEntrada, pagEntradaValor }) {
  if (pagTipo === 'FINANCIADO') {
    const entradaTexto = pagEntrada === 'COM'
      ? `COM ENTRADA DE ${formatBRL(pagEntradaValor)}`
      : 'SEM ENTRADA';
    return `FINANCIADO - ${pagBanco || '(banco não informado)'} - ${entradaTexto}`;
  }
  if (pagTipo === 'A_VISTA') return 'À VISTA';
  return '';
}
// Tenta reconstruir as escolhas estruturadas a partir de um forma_pagamento
// já salvo (pra pré-preencher o modal de editar). Texto antigo/livre que não
// bate com o padrão fica com tudo vazio — o usuário escolhe de novo.
export function parseFormaPagamento(raw) {
  const s = String(raw||'').trim();
  const su = s.toUpperCase();
  if (su === 'À VISTA' || su === 'A VISTA') return { pagTipo:'A_VISTA', pagBanco:'', pagEntrada:'', pagEntradaValor:'' };
  const m = s.match(/^FINANCIADO - (.+) - (COM|SEM) ENTRADA(?: DE R\$\s?([\d.,]+))?$/i);
  if (m) {
    const valor = m[3] ? m[3].replace(/\./g,'').replace(',','.') : '';
    return { pagTipo:'FINANCIADO', pagBanco:m[1].toUpperCase(), pagEntrada:m[2].toUpperCase(), pagEntradaValor:valor };
  }
  return { pagTipo:'', pagBanco:'', pagEntrada:'', pagEntradaValor:'' };
}

function normKey(s) {
  return String(s||'').toUpperCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^A-Z0-9]/g,'');
}

export function isRepasseObrig(f) {
  return FILIAIS_REPASSE.includes(String(f||'').toUpperCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim());
}
export function getRepasse(m) { return REPASSE[normKey(m)]; }

export const CUSTO_CAPACETE = 145;
export function calcularValorLiquido({ valor, brinde, gasolina, entrega_valor, emplacamento, outros_gastos }) {
  return Number(valor||0)
    - (brinde ? CUSTO_CAPACETE : 0)
    - Number(gasolina||0)
    - Number(entrega_valor||0)
    - Number(emplacamento||0)
    - Number(outros_gastos||0);
}
export function tierComissao(comissaoRow, valorLiquido) {
  if (!comissaoRow) return 30;
  const v = Number(valorLiquido||0);
  if (v >= comissaoRow.v100) return 100;
  if (v >= comissaoRow.v50)  return 50;
  if (v >= comissaoRow.v30)  return 30;
  return 30;
}
// Comissão de verdade: valor da faixa + acréscimo por cada R$100 que o valor
// líquido passar do mínimo daquela faixa. tierComissao (acima) fica só pra
// mostrar o valor fixo do sistema antigo, como comparação.
const INCREMENTO_POR_TIER = { 30: 4, 50: 7, 100: 25 };
export function calcularComissaoComExcedente(comissaoRow, valorLiquido) {
  if (!comissaoRow) return 30;
  const v = Number(valorLiquido||0);
  let tier, minimo;
  if (v >= comissaoRow.v100) { tier = 100; minimo = comissaoRow.v100; }
  else if (v >= comissaoRow.v50) { tier = 50; minimo = comissaoRow.v50; }
  else { tier = 30; minimo = comissaoRow.v30; }
  const excedente = Math.max(0, v - minimo);
  return Math.round((tier + INCREMENTO_POR_TIER[tier] * (excedente / 100)) * 100) / 100;
}
export function findComissaoRow(comissoes, modelo) {
  if (!modelo) return null;
  const m = String(modelo).toUpperCase().trim();
  return comissoes.find(c => String(c.modelo||'').toUpperCase().trim() === m)
    || comissoes.find(c => m.includes(String(c.modelo||'').toUpperCase().trim()) || String(c.modelo||'').toUpperCase().trim().includes(m))
    || null;
}
// Filiais que operam como "Motocenter" — compram da distribuição por R$100 a
// mais que as demais, em qualquer modelo.
export const MOTOCENTER_FILIAIS = ['SAO JOSE', 'MARAGOGI', 'CATENDE'];
export function isMotocenter(filial) {
  return MOTOCENTER_FILIAIS.includes(String(filial || '').toUpperCase().normalize('NFD').replace(/[̀-ͯ]/g, '').trim());
}
export function getValorCompra(modelo, santander, filial) {
  const cfg = MODELOS_MOTOS.find(m => m.modelo === modelo);
  if (!cfg) return '';
  const base = santander ? cfg.santander : cfg.motonow;
  return isMotocenter(filial) ? base + 100 : base;
}

// Quem financiou a compra da moto junto à distribuição — aparece no cadastro
// de moto. MOTONOW usa o preço de compra próprio; EMENEZES e SHINERAY
// PRAZERES usam o preço financiado (coluna "santander" do MODELOS_MOTOS) —
// por isso o booleano "santander" continua valendo pra qualquer uma das duas.
export const FORNECEDORES = ['MOTONOW', 'EMENEZES', 'SHINERAY PRAZERES'];
export function fornecedorUsaPrecoSantander(fornecedor) {
  return fornecedor !== 'MOTONOW';
}
// Lê o fornecedor de uma moto/venda — usa o campo novo quando existe, e cai
// pro booleano "santander" antigo pra registros de antes dele existir.
export function getFornecedor(obj) {
  if (obj.fornecedor) return obj.fornecedor;
  return (obj.santander === true || obj.santander === 1) ? 'EMENEZES' : 'MOTONOW';
}

export function formatBRL(v) {
  return Number(v||0).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
}
export function fmtDate(d) {
  if (!d) return '—';
  return new Date(d).toLocaleDateString('pt-BR');
}
export function fmtDateTime(d) {
  if (!d) return '—';
  return new Date(d).toLocaleString('pt-BR');
}
export function initials(n) {
  return String(n||'?').split(' ').slice(0,2).map(w=>w[0]).join('').toUpperCase();
}
export function cidadeClass(c) {
  return String(c||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/\s+/g,'-').trim();
}

export function getUser() {
  try {
    const raw = localStorage.getItem('mn_user');
    if (!raw) return null;
    const d = JSON.parse(raw);
    if (!d?.role) return null;
    return d;
  } catch { return null; }
}
export function isDir(u) { return (u?.role||'').toUpperCase() === 'DIRETORIA'; }
export function saveAuth(token, user) {
  localStorage.setItem('mn_token', token);
  localStorage.setItem('mn_user', JSON.stringify(user));
}
export function logout() { localStorage.clear(); }
