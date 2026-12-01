import { useEffect, useState } from 'react';
import Topbar from '../components/Topbar';
import useToast from '../hooks/useToast';
import api from '../api';
import { formatBRL } from '../utils';

// Conciliação dos financiamentos: vendas financiadas (por financeira)
// x repasses que caíram no BTG no mesmo período.

// datas locais (toISOString usaria UTC e pode virar o dia anterior/seguinte)
const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const fmtDia = (s) => (s ? String(s).slice(0, 10).split('-').reverse().join('/') : '—');
function periodoMes(offset = 0) {
  const h = new Date();
  const ini = new Date(h.getFullYear(), h.getMonth() + offset, 1);
  const fim = offset === 0 ? h : new Date(h.getFullYear(), h.getMonth() + offset + 1, 0);
  return { de: iso(ini), ate: iso(fim) };
}

const STATUS = {
  'BATE':            { cls: 'b-grn', icon: '✅', cor: 'var(--grn)' },
  'FALTA RECEBER':   { cls: 'b-yel', icon: '⏳', cor: 'var(--yel)' },
  'RECEBIDO A MAIS': { cls: 'b-blu', icon: '➕', cor: 'var(--blu)' },
};

export default function Conciliacao() {
  const { show, Toast } = useToast();
  const [periodo, setPeriodo] = useState(periodoMes(0));
  const [dados, setDados] = useState(null);
  const [loading, setLoading] = useState(false);
  const [aberto, setAberto] = useState(null);

  async function carregar(p = periodo) {
    setLoading(true);
    try {
      const r = await api.get('/fechamento/financiamentos', { params: p });
      setDados(r.data);
    } catch (e) { show(String(e), 'err'); }
    finally { setLoading(false); }
  }

  useEffect(() => { carregar(); }, []); // eslint-disable-line

  function usarPeriodo(p) { setPeriodo(p); setAberto(null); carregar(p); }

  const t = dados?.totais;
  const corDif = !t ? 'var(--tx)' : Math.abs(t.diferenca) < 50 ? 'var(--grn)' : t.diferenca < 0 ? 'var(--yel)' : 'var(--blu)';

  return (
    <div className="page">{Toast}<Topbar />
      <div className="pc">
        <div className="sh"><span className="sh-t">🏦 Conciliação de Financiamentos</span></div>

        {/* PERÍODO */}
        <div className="card" style={{ marginBottom: 16 }}>
          <div style={{ display: 'flex', gap: 10, alignItems: 'flex-end', flexWrap: 'wrap' }}>
            <div className="field" style={{ margin: 0 }}><label>De</label>
              <input className="inp" type="date" value={periodo.de} onChange={(e) => setPeriodo({ ...periodo, de: e.target.value })} />
            </div>
            <div className="field" style={{ margin: 0 }}><label>Até</label>
              <input className="inp" type="date" value={periodo.ate} onChange={(e) => setPeriodo({ ...periodo, ate: e.target.value })} />
            </div>
            <button className="btn btn-p" onClick={() => carregar()} disabled={loading}>
              {loading ? <span className="spin" /> : '🔎 Consultar'}
            </button>
            <button className="btn btn-g btn-sm" onClick={() => usarPeriodo(periodoMes(0))}>Este mês</button>
            <button className="btn btn-g btn-sm" onClick={() => usarPeriodo(periodoMes(-1))}>Mês passado</button>
          </div>
          <div style={{ fontSize: 11, color: 'var(--tx3)', marginTop: 10 }}>
            Esperado = valor da moto − entrada. Recebido = PIX/TED no BTG vindos da financeira.
            O repasse pode cair alguns dias depois da venda: confira o mês fechado.
          </div>
        </div>

        {dados && (<>
          {/* TOTAIS */}
          <div className="gf" style={{ marginBottom: 16 }}>
            <div className="stat gray"><div className="sv">{t.vendas_qtd}</div><div className="sl">Vendas financiadas</div></div>
            <div className="stat"><div className="sv">{formatBRL(t.esperado)}</div><div className="sl">Esperado</div></div>
            <div className="stat grn"><div className="sv">{formatBRL(t.recebido)}</div><div className="sl">Recebido ({t.repasses_qtd} PIX/TED)</div></div>
            <div className="stat"><div className="sv" style={{ color: corDif }}>{formatBRL(t.diferenca)}</div><div className="sl">Diferença</div></div>
          </div>

          {/* POR FINANCEIRA */}
          {dados.bancos.length === 0 && (
            <div className="card"><div className="empty" style={{ padding: '30px 0' }}><p>Nenhuma venda financiada ou repasse no período.</p></div></div>
          )}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {dados.bancos.map((b) => {
              const st = STATUS[b.status] || STATUS['FALTA RECEBER'];
              const open = aberto === b.banco;
              return (
                <div key={b.banco} className="card" style={{ cursor: 'pointer' }} onClick={() => setAberto(open ? null : b.banco)}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <b style={{ fontSize: 16 }}>{b.banco}</b>
                      <span className={`badge ${st.cls}`}>{st.icon} {b.status}</span>
                    </div>
                    <span style={{ fontSize: 12, color: 'var(--tx3)' }}>{open ? '▲ fechar' : '▼ detalhes'}</span>
                  </div>
                  <div className="gf" style={{ marginTop: 12 }}>
                    <div><div className="sl">Vendas</div><b>{b.vendas_qtd} · {formatBRL(b.esperado)}</b></div>
                    <div><div className="sl">Repasses</div><b style={{ color: 'var(--grn)' }}>{b.repasses_qtd} · {formatBRL(b.recebido)}</b></div>
                    <div><div className="sl">Diferença</div><b style={{ color: st.cor }}>{formatBRL(b.diferenca)}</b></div>
                  </div>

                  {open && (
                    <div className="g2" style={{ marginTop: 16, alignItems: 'start' }} onClick={(e) => e.stopPropagation()}>
                      <div>
                        <div className="clabel">Vendas financiadas</div>
                        <div className="tw"><table className="t">
                          <thead><tr><th>Data</th><th>Filial</th><th>Cliente</th><th>Valor</th><th>Entrada</th><th>Esperado</th></tr></thead>
                          <tbody>
                            {b.vendas.length === 0 && <tr><td colSpan={6} style={{ color: 'var(--tx3)' }}>Nenhuma venda no período.</td></tr>}
                            {b.vendas.map((v) => (
                              <tr key={v.id}>
                                <td>{fmtDia(v.data)}</td><td>{v.filial}</td>
                                <td>{v.cliente}<div style={{ fontSize: 11, color: 'var(--tx3)' }}>{v.modelo}</div></td>
                                <td>{formatBRL(v.valor)}</td><td>{formatBRL(v.entrada)}</td><td><b>{formatBRL(v.esperado)}</b></td>
                              </tr>
                            ))}
                          </tbody>
                        </table></div>
                      </div>
                      <div>
                        <div className="clabel">Repasses recebidos (BTG)</div>
                        <div className="tw"><table className="t">
                          <thead><tr><th>Data</th><th>Pagador</th><th>Valor</th></tr></thead>
                          <tbody>
                            {b.repasses.length === 0 && <tr><td colSpan={3} style={{ color: 'var(--tx3)' }}>Nenhum repasse no período.</td></tr>}
                            {b.repasses.map((r) => (
                              <tr key={r.id}><td>{fmtDia(r.data)}</td><td>{r.pagador}</td><td style={{ color: 'var(--grn)' }}><b>{formatBRL(r.valor)}</b></td></tr>
                            ))}
                          </tbody>
                        </table></div>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* ALERTAS */}
          {dados.nao_identificados.length > 0 && (
            <div className="card" style={{ marginTop: 16, border: '1px solid rgba(245,158,11,.3)' }}>
              <div className="clabel">⚠️ Créditos de empresas não identificadas (podem ser repasse de outra financeira)</div>
              <div className="tw"><table className="t">
                <thead><tr><th>Data</th><th>Empresa</th><th>CNPJ</th><th>Valor</th></tr></thead>
                <tbody>
                  {dados.nao_identificados.map((n) => (
                    <tr key={n.id}><td>{fmtDia(n.data)}</td><td>{n.contraparte_nome || n.descricao}</td>
                      <td style={{ fontFamily: 'monospace', fontSize: 12 }}>{n.contraparte_doc}</td><td><b>{formatBRL(n.valor)}</b></td></tr>
                  ))}
                </tbody>
              </table></div>
              <div style={{ fontSize: 11, color: 'var(--tx3)', marginTop: 8 }}>
                Se for repasse de alguma financeira, avise o suporte para cadastrar o CNPJ.
              </div>
            </div>
          )}

          {dados.vendas_sem_padrao.length > 0 && (
            <div className="card" style={{ marginTop: 16, border: '1px solid var(--redbd)' }}>
              <div className="clabel">❗ Vendas financiadas com forma de pagamento fora do padrão (não entram na conta)</div>
              {dados.vendas_sem_padrao.map((v) => (
                <div key={v.id} style={{ fontSize: 13, padding: '4px 0' }}>Venda #{v.id}: <i>{v.forma_pagamento}</i></div>
              ))}
              <div style={{ fontSize: 11, color: 'var(--tx3)', marginTop: 8 }}>
                Edite a venda em 🏍 Hist. e escolha o banco e a entrada de novo.
              </div>
            </div>
          )}
        </>)}
      </div>
    </div>
  );
}
