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
    ('32402502000135', 'MOTRIX')   -- QI Sociedade de Crédito Direto S.A.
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
}

module.exports = { registrarRotasExtrato, mapearLinha };
