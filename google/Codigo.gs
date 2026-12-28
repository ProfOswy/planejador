/**
 * Planejador: ponte entre a página (GitHub), esta planilha e a Agenda Google.
 *
 * Só LÊ a agenda: não cria, altera nem apaga eventos.
 * Envia avisos por e-mail 1 semana, 1 dia e 1 hora antes de cada compromisso.
 * Instalação: veja o README. A primeira função a executar é "preparar".
 */
const FUSO = 'America/Sao_Paulo';
const ABA = 'Obrigações';
const ABA_AGENDAS = 'Agendas';
const COLUNAS = ['id', 'titulo', 'data', 'dataFim', 'hora', 'horaFim', 'categoria',
  'prioridade', 'com', 'notas', 'feito', 'serie', 'atualizado', 'selos'];
const MAX_DIAS = 3700;
const HORA_PADRAO = '08:00'; // compromisso sem horário conta como se fosse às 8h
const AVISOS = [
  { min: 7 * 24 * 60, texto: 'Falta 1 semana' },
  { min: 24 * 60, texto: 'Falta 1 dia' },
  { min: 60, texto: 'Falta 1 hora' }
];

/* ---------- Menu da planilha ---------- */

function onOpen() {
  SpreadsheetApp.getUi().createMenu('Planejador')
    .addItem('Mostrar chave de acesso', 'mostrarChave')
    .addItem('Atualizar lista de agendas', 'atualizarAgendas')
    .addItem('Trocar a chave de acesso', 'trocarChave')
    .addSeparator()
    .addItem('Ligar avisos por e-mail', 'ligarAvisos')
    .addItem('Desligar avisos por e-mail', 'desligarAvisos')
    .addItem('Mudar o e-mail dos avisos', 'mudarEmail')
    .addToUi();
}

/** Execute esta função uma vez: cria as abas, a chave de acesso e liga os avisos. */
function preparar() {
  const props = PropertiesService.getScriptProperties();
  const planilha = SpreadsheetApp.getActive();
  props.setProperty('PLANILHA', planilha.getId());
  if (!props.getProperty('CHAVE')) props.setProperty('CHAVE', novaChave_());
  abaObrigacoes_();
  atualizarAgendas();
  ligarAvisos();
  Logger.log('Tudo pronto. Chave de acesso: ' + props.getProperty('CHAVE'));
}

function mostrarChave() {
  const chave = PropertiesService.getScriptProperties().getProperty('CHAVE');
  SpreadsheetApp.getUi().alert(chave
    ? 'Chave de acesso:\n\n' + chave + '\n\nCole em Ajustes, no painel. Não publique no GitHub.'
    : 'Execute antes a função "preparar" no Apps Script.');
}

function trocarChave() {
  PropertiesService.getScriptProperties().setProperty('CHAVE', novaChave_());
  mostrarChave();
}

function novaChave_() {
  return (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, '');
}

/** Lista as agendas da conta e mantém as escolhas já marcadas. */
function atualizarAgendas() {
  const p = planilha_();
  const aba = p.getSheetByName(ABA_AGENDAS) || p.insertSheet(ABA_AGENDAS);
  const antes = {};
  if (aba.getLastRow() > 1) {
    aba.getRange(2, 1, aba.getLastRow() - 1, 3).getValues()
      .forEach(function (l) { antes[l[2]] = l[0] === true; });
  }
  const linhas = CalendarApp.getAllCalendars().map(function (c) {
    const id = c.getId();
    return [id in antes ? antes[id] : c.isSelected(), texto_(c.getName()), id];
  });
  aba.clear();
  aba.getRange(1, 1, 1, 3).setValues([['Usar', 'Agenda', 'Identificador']]).setFontWeight('bold');
  aba.setFrozenRows(1);
  if (linhas.length) {
    aba.getRange(2, 1, linhas.length, 3).setValues(linhas);
    aba.getRange(2, 1, linhas.length, 1).insertCheckboxes();
  }
}

/* ---------- Avisos por e-mail ---------- */

function ligarAvisos() {
  const props = PropertiesService.getScriptProperties();
  if (!props.getProperty('EMAIL')) props.setProperty('EMAIL', Session.getEffectiveUser().getEmail());
  apagarAcionador_();
  ScriptApp.newTrigger('verificarAvisos').timeBased().everyMinutes(10).create();
  props.setProperty('ULTIMA', String(Date.now()));
  props.setProperty('AVISOS', 'sim');
  confirmarEmail_();
}

function desligarAvisos() {
  apagarAcionador_();
  PropertiesService.getScriptProperties().setProperty('AVISOS', '');
  planilha_().toast('Avisos por e-mail desligados.');
}

function mudarEmail() {
  const ui = SpreadsheetApp.getUi();
  const r = ui.prompt('E-mail que recebe os avisos', ui.ButtonSet.OK_CANCEL);
  if (r.getSelectedButton() !== ui.Button.OK) return;
  const email = r.getResponseText().trim();
  if (!/^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]+$/.test(email)) { ui.alert('Esse endereço não parece válido. Nada foi alterado.'); return; }
  PropertiesService.getScriptProperties().setProperty('EMAIL', email);
  confirmarEmail_();
}

function confirmarEmail_() {
  const email = PropertiesService.getScriptProperties().getProperty('EMAIL');
  MailApp.sendEmail(email, 'Planejador: avisos funcionando',
    'Este endereço recebe os avisos do Planejador 1 semana, 1 dia e 1 hora antes de cada compromisso.');
  planilha_().toast('Mensagem de teste enviada para ' + email + '.');
}

function apagarAcionador_() {
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (t.getHandlerFunction() === 'verificarAvisos') ScriptApp.deleteTrigger(t);
  });
}

/** Roda sozinha a cada 10 minutos e junta em uma mensagem os avisos que venceram desde a última vez. */
function verificarAvisos() {
  const trava = LockService.getScriptLock();
  if (!trava.tryLock(20000)) return;
  try {
    const props = PropertiesService.getScriptProperties();
    const agora = Date.now();
    // Se o serviço ficou parado, recupera no máximo as últimas 24 horas
    const desde = Math.max(Number(props.getProperty('ULTIMA')) || agora - 6e5, agora - 864e5);
    const lista = avisosEntre_(desde, agora);
    if (lista.length) {
      const m = mensagem_(lista);
      MailApp.sendEmail(props.getProperty('EMAIL'), m.assunto, m.texto, { htmlBody: m.html, name: 'Planejador' });
    }
    props.setProperty('ULTIMA', String(agora)); // só avança se o envio deu certo
  } finally {
    trava.releaseLock();
  }
}

function avisosEntre_(desde, ate) {
  const dia = function (ms) { return Utilities.formatDate(new Date(ms), FUSO, 'yyyy-MM-dd'); };
  const itens = gravar_([], []);
  const feitos = {};
  itens.forEach(function (i) { if (i.feito) feitos[i.id] = true; });
  const proprios = itens.filter(function (i) { return i.id.indexOf('g:') !== 0; });
  const lista = [];
  proprios.concat(lerAgenda_(dia(desde), dia(ate + 8 * 864e5)).eventos).forEach(function (i) {
    if (!i.data || feitos[i.id]) return;
    const inicio = new Date(i.data + 'T' + (i.hora || HORA_PADRAO) + ':00-03:00').getTime();
    if (!(inicio > ate)) return; // já começou
    AVISOS.forEach(function (a) {
      const quando = inicio - a.min * 6e4;
      if (quando > desde && quando <= ate) lista.push({ item: i, inicio: inicio, texto: a.min === 60 && !i.hora ? 'É hoje' : a.texto });
    });
  });
  return lista.sort(function (a, b) { return a.inicio - b.inicio; });
}

function mensagem_(lista) {
  const e = function (t) { return String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); };
  const linhas = lista.map(function (a) {
    const i = a.item;
    const d = i.data.split('-').reverse().join('/');
    return {
      falta: a.texto, titulo: i.titulo,
      quando: d + (i.hora ? ', ' + i.hora + (i.horaFim ? ' às ' + i.horaFim : '') : ', sem horário definido'),
      extra: [i.local, i.com ? 'Com ' + i.com : '', i.notas].filter(Boolean).join('\n')
    };
  });
  return {
    assunto: linhas.length === 1 ? linhas[0].falta + ': ' + linhas[0].titulo : linhas.length + ' compromissos se aproximando',
    texto: linhas.map(function (l) { return l.falta + ': ' + l.titulo + '\n' + l.quando + (l.extra ? '\n' + l.extra : ''); }).join('\n\n'),
    html: linhas.map(function (l) {
      return '<div style="border-left:4px solid #562a80;padding:2px 12px;margin:0 0 18px;font-family:Arial,sans-serif;color:#261a36">' +
        '<div style="color:#562a80;font-weight:bold">' + e(l.falta) + '</div><div style="font-size:18px">' + e(l.titulo) + '</div>' +
        '<div>' + e(l.quando) + '</div>' + (l.extra ? '<div style="color:#665a76">' + e(l.extra).replace(/\n/g, '<br>') + '</div>' : '') + '</div>';
    }).join('')
  };
}

/* ---------- Atendimento ao painel ---------- */

function doGet() {
  return json_({ ok: true, mensagem: 'O serviço está no ar. Cole este endereço em Ajustes, no painel.' });
}

function doPost(e) {
  try {
    const pedido = JSON.parse(e.postData.contents);
    const chave = PropertiesService.getScriptProperties().getProperty('CHAVE');
    if (!chave || pedido.chave !== chave) return json_({ ok: false, codigo: 'chave', erro: 'Chave de acesso incorreta.' });
    if (pedido.acao !== 'sincronizar') return json_({ ok: false, erro: 'Ação desconhecida.' });

    const trava = LockService.getScriptLock();
    trava.waitLock(20000);
    let itens;
    try {
      itens = gravar_(pedido.salvar || [], pedido.excluir || []);
      if (pedido.config) guardarConfig_(pedido.config);
    } finally {
      trava.releaseLock();
    }
    const agenda = lerAgenda_(pedido.de, pedido.ate);
    const props = PropertiesService.getScriptProperties();
    return json_({
      ok: true, versao: 2, email: props.getProperty('AVISOS') ? props.getProperty('EMAIL') : '', itens: itens, eventos: agenda.eventos, avisos: agenda.avisos,
      config: lerConfig_()
    });
  } catch (erro) {
    return json_({ ok: false, erro: String(erro && erro.message || erro) });
  }
}

function json_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}

/* ---------- Planilha ---------- */

function planilha_() {
  return SpreadsheetApp.getActive() ||
    SpreadsheetApp.openById(PropertiesService.getScriptProperties().getProperty('PLANILHA'));
}

function abaObrigacoes_() {
  const p = planilha_();
  let aba = p.getSheetByName(ABA);
  if (!aba) {
    aba = p.insertSheet(ABA, 0);
    aba.getRange(1, 1, 1, COLUNAS.length).setValues([COLUNAS]).setFontWeight('bold');
    aba.setFrozenRows(1);
    aba.getRange(1, 1, aba.getMaxRows(), COLUNAS.length).setNumberFormat('@');
  } else if (aba.getRange(1, COLUNAS.length, 1, 1).getValues()[0][0] !== 'selos') { // planilha da primeira versão
    aba.getRange(1, 1, 1, COLUNAS.length).setValues([COLUNAS]).setFontWeight('bold');
  }
  return aba;
}

/** Aplica alterações e exclusões e devolve todas as obrigações. */
function gravar_(salvar, excluir) {
  const aba = abaObrigacoes_();
  const n = aba.getLastRow() - 1;
  const brutas = n > 0 ? aba.getRange(2, 1, n, COLUNAS.length).getValues() : [];
  let mudou = false;
  const mapa = {};
  const ordem = [];
  brutas.forEach(function (linha) {
    const item = lerLinha_(linha);
    if (!item.titulo && !item.id) return;
    if (!item.id || mapa[item.id]) { item.id = Utilities.getUuid(); mudou = true; } // digitada ou copiada na planilha
    mapa[item.id] = item;
    ordem.push(item.id);
  });
  salvar.forEach(function (item) {
    if (!item || !item.id) return;
    if (!mapa[item.id]) ordem.push(item.id);
    item.atualizado = Utilities.formatDate(new Date(), FUSO, 'yyyy-MM-dd HH:mm');
    mapa[item.id] = item;
    mudou = true;
  });
  excluir.forEach(function (id) { if (mapa[id]) { delete mapa[id]; mudou = true; } });

  const itens = ordem.filter(function (id) { return mapa[id]; }).map(function (id) { return mapa[id]; });
  if (mudou) {
    if (itens.length) {
      const area = aba.getRange(2, 1, itens.length, COLUNAS.length);
      area.setNumberFormat('@');
      area.setValues(itens.map(fazerLinha_));
    }
    if (n > itens.length) aba.getRange(2 + itens.length, 1, n - itens.length, COLUNAS.length).clearContent();
  }
  return itens;
}

function lerLinha_(linha) {
  const o = {};
  COLUNAS.forEach(function (c, i) { o[c] = linha[i]; });
  o.data = data_(o.data);
  o.dataFim = data_(o.dataFim);
  o.hora = hora_(o.hora);
  o.horaFim = hora_(o.horaFim);
  ['id', 'titulo', 'categoria', 'com', 'notas', 'serie', 'atualizado'].forEach(function (c) {
    o[c] = String(o[c] === null || o[c] === undefined ? '' : o[c]).trim();
  });
  o.alta = /^alta$/i.test(String(o.prioridade).trim());
  o.feito = o.feito === true || /^(sim|s|x|true|ok)$/i.test(String(o.feito).trim());
  o.selos = String(o.selos || '').split(',').map(function (t) { return t.trim(); }).filter(Boolean);
  delete o.prioridade;
  return o;
}

function fazerLinha_(o) {
  return COLUNAS.map(function (c) {
    if (c === 'prioridade') return o.alta ? 'alta' : '';
    if (c === 'feito') return o.feito ? 'sim' : '';
    if (c === 'selos') return texto_((o.selos || []).join(', '));
    return texto_(o[c]);
  });
}

/** Impede que um texto iniciado por "=" ou "+" vire fórmula. */
function texto_(v) {
  const t = v === null || v === undefined ? '' : String(v);
  return /^[=+]/.test(t) ? ' ' + t : t;
}

/** Aceita data da planilha, 2027-02-15 ou 15/02/2027. */
function data_(v) {
  if (v instanceof Date) return Utilities.formatDate(v, planilha_().getSpreadsheetTimeZone(), 'yyyy-MM-dd');
  const t = String(v || '').trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(t)) return t;
  const m = t.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  return m ? m[3] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[1]).slice(-2) : '';
}

function hora_(v) {
  if (v instanceof Date) return Utilities.formatDate(v, planilha_().getSpreadsheetTimeZone(), 'HH:mm');
  const m = String(v || '').trim().match(/^(\d{1,2})[:h](\d{2})?/);
  return m ? ('0' + m[1]).slice(-2) + ':' + (m[2] || '00') : '';
}

function lerConfig_() {
  const t = PropertiesService.getScriptProperties().getProperty('CONFIG');
  return t ? JSON.parse(t) : null;
}

function guardarConfig_(c) {
  PropertiesService.getScriptProperties().setProperty('CONFIG', JSON.stringify(c));
}

/* ---------- Agenda Google (somente leitura) ---------- */

function lerAgenda_(de, ate) {
  const eventos = [];
  const avisos = [];
  if (!data_(de) || !data_(ate)) return { eventos: eventos, avisos: avisos };
  const inicio = new Date(data_(de) + 'T00:00:00-03:00');
  let fim = new Date(data_(ate) + 'T23:59:59-03:00');
  const limite = new Date(inicio.getTime() + MAX_DIAS * 864e5);
  if (fim > limite) fim = limite;

  const aba = planilha_().getSheetByName(ABA_AGENDAS);
  const linhas = aba && aba.getLastRow() > 1 ? aba.getRange(2, 1, aba.getLastRow() - 1, 3).getValues() : [];
  const vistos = {};
  linhas.filter(function (l) { return l[0] === true; }).forEach(function (l) {
    try {
      const agenda = CalendarApp.getCalendarById(l[2]);
      if (!agenda) { avisos.push('Agenda não encontrada: ' + l[1]); return; }
      agenda.getEvents(inicio, fim).forEach(function (ev) {
        if (ev.getMyStatus() === CalendarApp.GuestStatus.NO) return; // convite recusado
        const o = evento_(ev, String(l[1]).trim());
        if (vistos[o.id]) return;
        vistos[o.id] = true;
        eventos.push(o);
      });
    } catch (erro) {
      avisos.push('Não foi possível ler a agenda "' + l[1] + '".');
    }
  });
  return { eventos: eventos, avisos: avisos };
}

function evento_(ev, agenda) {
  const o = { titulo: ev.getTitle() || '(sem título)', agenda: agenda, local: ev.getLocation() || '', hora: '', horaFim: '' };
  if (ev.isAllDayEvent()) {
    const fuso = Session.getScriptTimeZone();
    o.data = Utilities.formatDate(ev.getAllDayStartDate(), fuso, 'yyyy-MM-dd');
    // O Google informa o dia seguinte ao último; volta 12 h para cair no último dia.
    o.dataFim = Utilities.formatDate(new Date(ev.getAllDayEndDate().getTime() - 432e5), fuso, 'yyyy-MM-dd');
  } else {
    const a = ev.getStartTime();
    const b = ev.getEndTime();
    o.data = Utilities.formatDate(a, FUSO, 'yyyy-MM-dd');
    o.dataFim = Utilities.formatDate(new Date(Math.max(a.getTime(), b.getTime() - 1)), FUSO, 'yyyy-MM-dd');
    o.hora = Utilities.formatDate(a, FUSO, 'HH:mm');
    o.horaFim = Utilities.formatDate(b, FUSO, 'HH:mm');
  }
  if (o.dataFim <= o.data) o.dataFim = '';
  o.id = 'g:' + ev.getId() + (ev.isRecurringEvent() ? '|' + o.data + o.hora : '');
  o.descricao = String(ev.getDescription() || '').replace(/<br\s*\/?>/gi, '\n').replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').slice(0, 600);
  return o;
}
