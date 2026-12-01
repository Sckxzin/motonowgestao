/**
 * MotoNow Gestão — Envia as movimentações do BTG para o MotoNow
 * Cole este código em: planilha "Extrato BTG - Motonow" > Extensões > Apps Script
 *
 * Como usar (uma vez só):
 *   1. Preencha URL e TOKEN abaixo.
 *   2. Rode a função "testarEnvio" e autorize quando o Google pedir.
 *   3. Rode a função "instalarGatilho" (passa a enviar sozinho a cada 5 min).
 */

const CONFIG = {
  URL: 'https://SEU-BACKEND.up.railway.app/integracoes/btg-sheets',
  TOKEN: 'COLE_AQUI_O_MESMO_TOKEN_DO_RAILWAY',
  ABA: 'Extrato',
  FUSO: 'America/Recife',
};

// Cabeçalhos da planilha do BTG -> campos enviados (compara pelo começo do nome)
const CAMPOS = {
  data: 'data',
  tipo: 'credito/debito',
  valor: 'valor',
  descricao: 'descricao',
  mensagem: 'mensagem',
  doc: 'documento pag',
  nome: 'nome pagador',
  banco: 'banco pagador',
  agencia: 'agencia pag',
  conta: 'conta pagador',
  id: 'identificador',
};

function norm_(s) {
  return String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
}

/** Lê a aba Extrato e devolve { linhaCabecalho, linhas[] } a partir de uma linha */
function lerLinhas_(aPartirDaLinha) {
  const aba = SpreadsheetApp.getActive().getSheetByName(CONFIG.ABA);
  if (!aba) throw new Error('Aba "' + CONFIG.ABA + '" não encontrada');

  const valores = aba.getDataRange().getValues();
  const iCab = valores.findIndex(function (r) { return norm_(r[0]) === 'data'; });
  if (iCab === -1) throw new Error('Cabeçalho "Data" não encontrado');

  const cab = valores[iCab].map(norm_);
  const idx = {};
  Object.keys(CAMPOS).forEach(function (k) {
    idx[k] = cab.findIndex(function (h) { return h.indexOf(CAMPOS[k]) === 0; });
  });

  const linhaCabecalho = iCab + 1; // número da linha na planilha (1-based)
  const inicio = Math.max(aPartirDaLinha || 0, linhaCabecalho); // índice 0-based da 1ª linha de dados

  const linhas = [];
  for (let i = inicio; i < valores.length; i++) {
    const r = valores[i];
    const get = function (k) { return idx[k] >= 0 ? r[idx[k]] : ''; };
    if (!get('id')) continue;

    let data = get('data');
    data = data instanceof Date
      ? Utilities.formatDate(data, CONFIG.FUSO, 'yyyy-MM-dd')
      : String(data).replace(/(\d{2})\/(\d{2})\/(\d{4}).*/, '$3-$2-$1');

    linhas.push({
      data: data,
      tipo: String(get('tipo')),
      valor: get('valor'),
      descricao: String(get('descricao') || ''),
      mensagem: String(get('mensagem') || ''),
      doc: String(get('doc') || ''),
      nome: String(get('nome') || ''),
      banco: String(get('banco') || ''),
      agencia: String(get('agencia') || ''),
      conta: String(get('conta') || ''),
      id: String(get('id')),
    });
  }
  return { totalLinhas: valores.length, linhas: linhas };
}

function enviar_(linhas) {
  const resp = UrlFetchApp.fetch(CONFIG.URL, {
    method: 'post',
    contentType: 'application/json',
    headers: { Authorization: 'Bearer ' + CONFIG.TOKEN },
    payload: JSON.stringify({ linhas: linhas }),
    muteHttpExceptions: true,
  });
  const codigo = resp.getResponseCode();
  if (codigo !== 200) throw new Error('MotoNow respondeu ' + codigo + ': ' + resp.getContentText());
  return JSON.parse(resp.getContentText());
}

/** Envia só as linhas novas desde o último envio (roda no gatilho) */
function enviarNovas() {
  const props = PropertiesService.getScriptProperties();
  const ultima = Number(props.getProperty('ULTIMA_LINHA') || 0);

  const lido = lerLinhas_(ultima);
  if (!lido.linhas.length) return;

  const r = enviar_(lido.linhas);
  props.setProperty('ULTIMA_LINHA', String(lido.totalLinhas));
  console.log('Enviadas: ' + r.recebidas + ' | novas no MotoNow: ' + r.novos);
}

/** Teste manual: envia tudo e mostra o resultado no log */
function testarEnvio() {
  const lido = lerLinhas_(0);
  console.log('Linhas encontradas: ' + lido.linhas.length);
  if (lido.linhas.length) console.log('Primeira: ' + JSON.stringify(lido.linhas[0]));
  const r = enviar_(lido.linhas);
  console.log('Resposta do MotoNow: ' + JSON.stringify(r));
}

/** Instala o envio automático a cada 5 minutos (rodar uma vez) */
function instalarGatilho() {
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (t.getHandlerFunction() === 'enviarNovas') ScriptApp.deleteTrigger(t);
  });
  ScriptApp.newTrigger('enviarNovas').timeBased().everyMinutes(5).create();
  console.log('Gatilho instalado: enviarNovas a cada 5 minutos');
}

/** Se precisar reenviar tudo do zero (o MotoNow ignora duplicados) */
function reenviarTudo() {
  PropertiesService.getScriptProperties().deleteProperty('ULTIMA_LINHA');
  enviarNovas();
}
