// =====================================================================
// Extrato BTG — recebe as movimentações enviadas pela planilha
// "Extrato BTG - Motonow" (Apps Script) e guarda em extrato_lancamentos.
//
// Rotas:
//   POST /integracoes/btg-sheets   (planilha -> sistema, autenticada por token)
//   GET  /extrato                  (diretoria consulta os lançamentos)
//
// Variável de ambiente obrigatória:
//   BTG_WEBHOOK_TOKEN  = segredo longo, o mesmo colado no Apps Script
// =====================================================================
const crypto = require('crypto');
const db = require('./db');

async function initExtrato() {
  await db.run(`CREATE TABLE IF NOT EXISTS contas_bancarias (
    id SERIAL PRIMARY KEY, banco TEXT NOT NULL UNIQUE,
    finalidade TEXT, ativa INTEGER NOT NULL DEFAULT 1,
    created_at TIMESTAMPTZ DEFAULT NOW())`);
  await db.run(`INSERT INTO contas_bancarias(banco, finalidade)
    VALUES ('BTG','REPASSE_FINANCIAMENTO'), ('STONE','ENTRADA_AVISTA')
    ON CONFLICT (banco) DO NOTHING`);

  await db.run(`CREATE TABLE IF NOT EXISTS extrato_lancamentos (
    id SERIAL PRIMARY KEY,
    conta_id INTEGER NOT NULL REFERENCES contas_bancarias(id),
    fitid TEXT NOT NULL,
    data DATE NOT NULL,
    valor NUMERIC(14,2) NOT NULL,
    descricao TEXT, mensagem TEXT,
    origem TEXT NOT NULL DEFAULT 'SHEETS',
    contraparte_doc TEXT, contraparte_nome TEXT, contraparte_banco TEXT,
    filial TEXT,
    status TEXT NOT NULL DEFAULT 'PENDENTE',
    created_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE (conta_id, fitid, data, valor))`);
  await db.run(`CREATE INDEX IF NOT EXISTS idx_extrato_status ON extrato_lancamentos(status)`);
  await db.run(`CREATE INDEX IF NOT EXISTS idx_extrato_data ON extrato_lancamentos(conta_id, data)`);

  // CNPJ do pagador -> banco financiador (preencher com os CNPJs reais dos repasses)
  await db.run(`CREATE TABLE IF NOT EXISTS bancos_financiadores (
    cnpj TEXT PRIMARY KEY, banco TEXT NOT NULL)`);
  // CNPJs já identificados (o repasse vem de quem paga, não do nome da financeira)
  await db.run(`INSERT INTO bancos_financiadores(cnpj, banco) VALUES
    ('32402502000135', 'MOTRIX'),     -- QI Sociedade de Crédito Direto S.A.
    ('59285411000113', 'BANCO PAN')   -- Banco Pan S.A.
    ON CONFLICT (cnpj) DO NOTHING`);
}

function tokenValido(req) {
  const esperado = process.env.BTG_WEBHOOK_TOKEN || '';
  const recebido = (req.get('authorization') || '').replace(/^Bearer\s+/i, '');
  if (!esperado || recebido.length !== esperado.length) return false;
  return crypto.timingSafeEqual(Buffer.from(recebido), Buffer.from(esperado));
}

// O Sheets guarda CPF/CNPJ como número e perde zeros à esquerda
function normalizarDoc(v) {
  const d = String(v ?? '').replace(/\D/g, '');
  if (!d || /^0+$/.test(d)) return null; // boleto/tributo vem com documento "0"
  return d.length <= 11 ? d.padStart(11, '0') : d.padStart(14, '0');
}

function parseValor(v) {
  if (typeof v === 'number') return v;
  let s = String(v ?? '').replace(/[R$\s]/g, '');
  if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

function mapearLinha(l) {
  const valorAbs = Math.abs(parseValor(l.valor) ?? 0);
  const debito = String(l.tipo || '').toLowerCase().startsWith('d');
  return {
    fitid: String(l.id ?? '').trim(),
    data: /^\d{4}-\d{2}-\d{2}$/.test(l.data) ? l.data : null,
    valor: debito ? -valorAbs : valorAbs,
    descricao: l.descricao || null,
    mensagem: l.mensagem || null,
    contraparteDoc: normalizarDoc(l.doc),
    contraparteNome: l.nome || null,
    contraparteBanco: /[1-9]/.test(String(l.banco ?? '')) ? String(l.banco).replace(/\D/g, '').padStart(3, '0') : null,
  };
}


// "FINANCIADO - MOTRIX - COM ENTRADA DE R$ 2.000,00" -> { banco, entrada }
function parseFinanciamento(raw) {
  const m = String(raw || '').trim().match(/^FINANCIADO - (.+) - (COM|SEM) ENTRADA(?: DE R\$\s?([\d.,]+))?$/i);
  if (!m) return null;
  const entrada = m[3] ? Number(m[3].replace(/\./g, '').replace(',', '.')) || 0 : 0;
  return { banco: m[1].trim().toUpperCase(), entrada };
}

const round2 = (n) => Math.round(n * 100) / 100;
const isoDia = (d) => (d instanceof Date ? d.toISOString().slice(0, 10) : String(d).slice(0, 10));

// Resumo por financeira: vendas financiadas x PIX/TED recebidos no BTG
async function resumoFinanciamentos(de, ate) {
  const vendas = await db.q(
    `SELECT id, to_char(data_venda AT TIME ZONE 'America/Recife', 'YYYY-MM-DD') AS data_venda,
            filial_venda, nome_cliente, modelo, valor, forma_pagamento
       FROM vendas_motos
      WHERE forma_pagamento ILIKE 'FINANCIADO%'
        AND (data_venda AT TIME ZONE 'America/Recife')::date BETWEEN $1::date AND $2::date
      ORDER BY data_venda`, [de, ate]);

  const repasses = await db.q(
    `SELECT e.id, to_char(e.data,'YYYY-MM-DD') AS data, e.valor, e.contraparte_nome, bf.banco
       FROM extrato_lancamentos e
       JOIN contas_bancarias c ON c.id = e.conta_id AND c.banco = 'BTG'
       JOIN bancos_financiadores bf ON bf.cnpj = e.contraparte_doc
      WHERE e.valor > 0 AND e.data BETWEEN $1::date AND $2::date
      ORDER BY e.data`, [de, ate]);

  // Créditos de empresas (CNPJ) ainda não cadastradas — podem ser repasse de outra financeira
  const naoIdentificados = await db.q(
    `SELECT e.id, to_char(e.data,'YYYY-MM-DD') AS data, e.valor, e.contraparte_doc, e.contraparte_nome, e.descricao
       FROM extrato_lancamentos e
       JOIN contas_bancarias c ON c.id = e.conta_id AND c.banco = 'BTG'
       LEFT JOIN bancos_financiadores bf ON bf.cnpj = e.contraparte_doc
      WHERE e.valor > 0 AND bf.cnpj IS NULL AND length(e.contraparte_doc) = 14
        AND e.contraparte_doc <> '61065883000102'          -- a própria Motonow
        AND e.data BETWEEN $1::date AND $2::date
      ORDER BY e.valor DESC`, [de, ate]);

  const porBanco = {};
  const linha = (b) => (porBanco[b] ||= {
    banco: b, vendas_qtd: 0, valor_vendas: 0, entradas: 0, esperado: 0,
    repasses_qtd: 0, recebido: 0, vendas: [], repasses: [],
  });

  const vendasSemPadrao = [];
  for (const v of vendas) {
    const f = parseFinanciamento(v.forma_pagamento);
    if (!f) { vendasSemPadrao.push({ id: v.id, forma_pagamento: v.forma_pagamento }); continue; }
    const valor = Number(v.valor || 0);
    const esperado = round2(valor - f.entrada);
    const b = linha(f.banco);
    b.vendas_qtd++; b.valor_vendas += valor; b.entradas += f.entrada; b.esperado += esperado;
    b.vendas.push({ id: v.id, data: isoDia(v.data_venda), filial: v.filial_venda,
      cliente: v.nome_cliente, modelo: v.modelo, valor, entrada: f.entrada, esperado });
  }
  for (const r of repasses) {
    const b = linha(r.banco);
    b.repasses_qtd++; b.recebido += Number(r.valor);
    b.repasses.push({ id: r.id, data: r.data, valor: Number(r.valor), pagador: r.contraparte_nome });
  }

  const bancos = Object.values(porBanco).map((b) => {
    const diferenca = round2(b.recebido - b.esperado);
    const tolerancia = Math.max(50, b.esperado * 0.01);
    const status = Math.abs(diferenca) <= tolerancia ? 'BATE'
      : diferenca < 0 ? 'FALTA RECEBER' : 'RECEBIDO A MAIS';
    return { ...b, valor_vendas: round2(b.valor_vendas), entradas: round2(b.entradas),
      esperado: round2(b.esperado), recebido: round2(b.recebido), diferenca, status };
  }).sort((a, b) => b.esperado - a.esperado);

  const tot = bancos.reduce((t, b) => ({
    vendas_qtd: t.vendas_qtd + b.vendas_qtd, esperado: t.esperado + b.esperado,
    repasses_qtd: t.repasses_qtd + b.repasses_qtd, recebido: t.recebido + b.recebido,
  }), { vendas_qtd: 0, esperado: 0, repasses_qtd: 0, recebido: 0 });

  return {
    periodo: { de, ate },
    totais: { ...tot, esperado: round2(tot.esperado), recebido: round2(tot.recebido),
      diferenca: round2(tot.recebido - tot.esperado) },
    bancos,
    nao_identificados: naoIdentificados.map((n) => ({ ...n, valor: Number(n.valor) })),
    vendas_sem_padrao: vendasSemPadrao,
  };
}

function registrarRotasExtrato(app, { auth, adminOnly }) {
  initExtrato()
    .then(() => console.log('✅ Extrato BTG pronto'))
    .catch((e) => console.error('❌ Erro init extrato:', e.message));

  // Planilha -> sistema (sem login; autentica pelo token)
  app.post('/integracoes/btg-sheets', async (req, res) => {
    if (!tokenValido(req)) return res.status(401).json({ error: 'Não autorizado' });

    const linhas = Array.isArray(req.body?.linhas) ? req.body.linhas : [];
    const lancamentos = linhas.map(mapearLinha).filter((t) => t.fitid && t.data && t.valor !== 0);
    const invalidas = linhas.length - lancamentos.length;
    if (!lancamentos.length) return res.json({ ok: true, recebidas: linhas.length, novos: 0, invalidas });

    const client = await db.connect();
    let novos = 0;
    try {
      const conta = await client.query(`SELECT id FROM contas_bancarias WHERE banco='BTG'`);
      const contaId = conta.rows[0].id;
      await client.query('BEGIN');
      for (const t of lancamentos) {
        const r = await client.query(
          `INSERT INTO extrato_lancamentos
             (conta_id, fitid, data, valor, descricao, mensagem, origem,
              contraparte_doc, contraparte_nome, contraparte_banco)
           VALUES ($1,$2,$3,$4,$5,$6,'SHEETS',$7,$8,$9)
           ON CONFLICT (conta_id, fitid, data, valor) DO NOTHING`,
          [contaId, t.fitid, t.data, t.valor, t.descricao, t.mensagem,
           t.contraparteDoc, t.contraparteNome, t.contraparteBanco]
        );
        novos += r.rowCount;
      }
      await client.query('COMMIT');
    } catch (e) {
      await client.query('ROLLBACK').catch(() => {});
      console.error('[BTG-Sheets] erro:', e.message);
      return res.status(500).json({ error: 'Falha ao gravar' });
    } finally {
      client.release();
    }

    console.log(`[BTG-Sheets] ${novos} novos de ${linhas.length}`);
    res.json({ ok: true, recebidas: linhas.length, novos, invalidas });
  });

  // Consulta (diretoria): /extrato?banco=BTG&de=2026-12-01&ate=2026-12-31&status=PENDENTE
  app.get('/extrato', auth, adminOnly, async (req, res) => {
    try {
      const { banco = 'BTG', de, ate, status } = req.query;
      const params = [banco];
      let where = 'c.banco = $1';
      if (de)     { params.push(de);     where += ` AND e.data >= $${params.length}`; }
      if (ate)    { params.push(ate);    where += ` AND e.data <= $${params.length}`; }
      if (status) { params.push(status); where += ` AND e.status = $${params.length}`; }
      const linhas = await db.q(
        `SELECT e.*, to_char(e.data, 'YYYY-MM-DD') AS data, c.banco, bf.banco AS banco_financiador
           FROM extrato_lancamentos e
           JOIN contas_bancarias c ON c.id = e.conta_id
           LEFT JOIN bancos_financiadores bf ON bf.cnpj = e.contraparte_doc
          WHERE ${where}
          ORDER BY e.data DESC, e.id DESC
          LIMIT 1000`, params);
      res.json(linhas);
    } catch (e) { res.status(500).json({ error: e.message }); }
  });

  // Fechamento dos financiamentos: /fechamento/financiamentos?de=2026-12-01&ate=2026-12-31
  app.get('/fechamento/financiamentos', auth, adminOnly, async (req, res) => {
    try {
      const hoje = new Date().toISOString().slice(0, 10);
      const de = req.query.de || hoje.slice(0, 8) + '01';
      const ate = req.query.ate || hoje;
      res.json(await resumoFinanciamentos(de, ate));
    } catch (e) { res.status(500).json({ error: e.message }); }
  });
}

module.exports = { registrarRotasExtrato, mapearLinha, parseFinanciamento, resumoFinanciamentos };
