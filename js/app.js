import * as C from './calc.js';
import * as A from './actions.js';
import * as S from './store.js';
import { parse, matchItem, plain } from './parse.js';
import { TREE, label } from './cats.js';
import { TOPICS, searchHelp } from './help.js';
import * as R from './remote.js';
import { syncOnce } from './sync.js';

const $ = (sel) => document.querySelector(sel);
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const today = () => C.todayISO();

let state;
let person = S.me();
const ui = { month: 0, dreMonth: 0, scope: 'casa', tab: 'inicio', draft: null, msg: '', text: '', showSplit: false, filter: -1, edit: null, undo: null, question: '', sync: '' };

const company = () => state.settings.company || 'Empresa';
const scopes = () => ({ casa: 'Casa', mag: company() });
/** A frase cita a segunda pessoa pelo nome? */
const mentionsPartner = (text) => text.split(/[^a-z0-9]+/).includes(plain(state.settings.people[1]).split(' ')[0]);
const who = () => state.settings.people[person] || state.settings.people[0];
/** A segunda pessoa consulta a empresa, mas não lança nela. */
const readOnly = () => ui.scope === 'mag' && person === 1;

/** Relê os dados, aplica a mudança, salva e redesenha. */
function change(fn, msg = '') {
  state = S.load();
  const before = JSON.stringify(state);
  if (fn(state) === false) return say('Não deu: essa compra está numa fatura já paga. Exclua antes o pagamento da fatura, no Histórico.');
  if (A.postpone(state, today())) msg = 'A data é no futuro: guardei em Contas (a pagar ou a receber).';
  S.save(state);
  syncSoon();
  ui.undo = before;
  ui.msg = msg;
  render();
  window.scrollTo(0, 0);
}

// ---------- os dois celulares ----------
const META = 'financeiro.sync';
/** Situação do que já está no banco. Vale só para o mesmo e-mail. */
function loadMeta(email) {
  const m = JSON.parse(localStorage.getItem(META) || 'null');
  return m?.email === email ? m : { email, cursor: '', shadow: {} };
}
/** Quem entrou define de quem é o celular. */
function applyRole() {
  const s = R.session();
  if (!s) return;
  person = s.role === 'dono' ? 0 : 1;
  S.setMe(person);
}
function paintSync() {
  $('#sync').textContent = ui.sync;
  $('#sync').hidden = !ui.sync;
}
const typing = () => document.activeElement?.matches('input, textarea, select');

let syncing = false;
let again = false;
let timer;
async function sync() {
  const s = R.session();
  if (!s) return;
  if (syncing) { again = true; return; }
  syncing = true;
  const meta = loadMeta(s.email);
  try {
    const touched = await syncOnce({ api: R.api, load: S.load, save: S.save, meta, role: s.role });
    ui.sync = `Celulares ligados · atualizado às ${new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}`;
    // Só depois de receber o que há no banco: assim uma correção feita lá não se perde.
    const data = S.load();
    const moved = A.tidy(data, today());
    if (moved) { S.save(data); syncSoon(); }
    if (touched || moved) {
      state = data;
      ui.undo = null; // desfazer agora passaria por cima do que veio do outro celular
      if (!ui.draft && !ui.edit && !typing()) render();
    }
  } catch (e) {
    ui.sync = e.status === 401 ? 'Entre de novo em Ajustes para ligar os celulares.'
      : e instanceof TypeError ? 'Sem internet. Envio depois.' : `Não consegui sincronizar: ${e.message}`;
  } finally {
    localStorage.setItem(META, JSON.stringify(meta));
    syncing = false;
    paintSync();
    if (again) { again = false; sync(); }
  }
}
const syncSoon = () => { clearTimeout(timer); timer = setTimeout(sync, 800); };

// ---------- pedaços de tela ----------
const card = (title, body, cls = '') => `<section class="card ${cls}">${title ? `<h2>${title}</h2>` : ''}${body}</section>`;
const line = (label, value, cls = '') => `<div class="line ${cls}"><span>${label}</span><b>${value}</b></div>`;
const btn = (act, label, data = '', cls = '') => `<button type="button" class="${cls}" data-act="${act}" ${data}>${label}</button>`;
const chip = (s) => `<span class="chip ${s.tone}">${s.label}</span>`;
const empty = (text) => `<p class="muted">${text}</p>`;

const HOUSE = `<svg class="couple" viewBox="0 0 360 180" role="img" aria-label="Um casal de mãos dadas diante da casa que está construindo">
<rect width="360" height="180" fill="#DCEEF7"/><circle cx="322" cy="34" r="19" fill="#FFC83D"/>
<g fill="#fff"><ellipse cx="40" cy="30" rx="24" ry="10"/><ellipse cx="56" cy="24" rx="17" ry="12"/><ellipse cx="186" cy="24" rx="22" ry="8"/><ellipse cx="200" cy="19" rx="13" ry="9"/></g>
<path d="M0 134Q80 98 176 132T360 118V180H0Z" fill="#B9DDBF"/><path d="M0 156Q120 140 220 154T360 150V180H0Z" fill="#93C79F"/>
<rect x="270" y="52" width="14" height="30" fill="#8F4A2F"/>
<rect x="198" y="88" width="104" height="70" fill="#FFF6E6"/>
<path d="M186 92L250 46L314 92Z" fill="#C4603A" stroke="#A24A29" stroke-width="4" stroke-linejoin="round"/>
<path d="M238 158V126Q238 114 250 114T262 126V158Z" fill="#0F5C4A"/><circle cx="257" cy="138" r="2" fill="#FFC83D"/>
<g fill="#9FD0EA" stroke="#fff" stroke-width="3"><rect x="208" y="106" width="20" height="20"/><rect x="272" y="106" width="20" height="20"/></g>
<path d="M218 106V126M208 116H228M282 106V126M272 116H292" stroke="#fff" stroke-width="2"/>
<g fill="#D9825A" stroke="#fff" stroke-width="1.5"><rect x="308" y="150" width="22" height="10"/><rect x="330" y="150" width="22" height="10"/><rect x="319" y="140" width="22" height="10"/></g>
<path d="M76 130V164M96 130V164" stroke="#2E4A62" stroke-width="12"/><path d="M70 167H80M92 167H102" stroke="#4A3426" stroke-width="7" stroke-linecap="round"/>
<path d="M136 136V164M152 136V164" stroke="#F6C7A4" stroke-width="7"/><path d="M131 167H139M149 167H157" stroke="#8F2F3F" stroke-width="7" stroke-linecap="round"/>
<path d="M74 100L60 124M98 100L115 122M132 104L115 122" stroke="#F6C7A4" stroke-width="7" stroke-linecap="round" fill="none"/>
<path d="M74 100L68 111M98 100L106 111" stroke="#0F5C4A" stroke-width="11" stroke-linecap="round"/>
<path d="M154 104L170 126" stroke="#F6C7A4" stroke-width="7" stroke-linecap="round"/>
<path d="M68 132V104Q68 90 86 90T104 104V132Z" fill="#0F5C4A"/>
<path d="M126 138L133 101Q135 94 144 94T155 101L162 138Z" fill="#E0685A"/>
<path d="M124 76Q122 50 144 50T164 76Q166 96 158 100H130Q122 96 124 76Z" fill="#8A5A2E"/>
<circle cx="86" cy="70" r="18" fill="#F8CFAE"/><circle cx="144" cy="76" r="16" fill="#F8CFAE"/>
<path d="M68 70Q66 49 86 49T104 70Q98 57 86 60Q76 56 68 70Z" fill="#6B4226"/>
<path d="M128 74Q132 56 146 58T160 76Q150 74 144 65Q138 73 128 74Z" fill="#8A5A2E"/>
<g fill="#3B2A20"><circle cx="80" cy="70" r="2"/><circle cx="93" cy="70" r="2"/><circle cx="138" cy="77" r="2"/><circle cx="150" cy="77" r="2"/></g>
<g fill="#F29C8F" opacity=".6"><circle cx="75" cy="76" r="3.5"/><circle cx="98" cy="76" r="3.5"/><circle cx="134" cy="83" r="3"/><circle cx="154" cy="83" r="3"/></g>
<path d="M80 78Q86 84 93 78M138 84Q144 89 150 84" stroke="#A4483A" stroke-width="2.2" fill="none" stroke-linecap="round"/>
<circle cx="115" cy="122" r="5.5" fill="#F8CFAE"/><circle cx="60" cy="124" r="4.5" fill="#F8CFAE"/><circle cx="170" cy="126" r="4.5" fill="#F8CFAE"/>
<path d="M115 56C104 48 103 37 109 36Q113 35 115 40Q117 35 121 36C127 37 126 48 115 56Z" fill="#E5484D"/></svg>`;

const speechSupported = () => !!(window.SpeechRecognition || window.webkitSpeechRecognition);

function dueRow(item, kind, actions) {
  const label = kind === 'receipt' ? 'Previsto para' : 'Vence';
  return `<div class="item">
    <div class="line"><span>${esc(item.name)}</span><b>${C.brl(item.value)}</b></div>
    <div class="line"><span class="muted">${label} ${day(item.due)}</span>${chip(C.status(item, today(), kind))}</div>
    ${actions ? `<div class="actions">${actions}</div>` : ''}
  </div>`;
}

const calendarLink = (b) => {
  const day = b.due.replaceAll('-', '');
  const next = C.addDays(b.due, 1).replaceAll('-', '');
  const q = new URLSearchParams({ action: 'TEMPLATE', text: `Pagar: ${b.name} (${C.brl(b.value)})`, dates: `${day}/${next}` });
  return `<a class="button" target="_blank" rel="noopener" href="https://calendar.google.com/calendar/render?${q}">Lembrar na agenda</a>`;
};

// ---------- telas ----------
function viewHome() {
  const casa = ui.scope === 'casa';
  const a = C.available(state, ui.scope, today());
  const started = state.entries.some((e) => e.scope === ui.scope && e.type === 'ajuste');
  const bills = C.openBills(state, ui.scope);
  const overdue = bills.filter((b) => b.due < today()).length;
  const label = a.total < 0 ? 'Falta dinheiro até ' + C.dm(a.end)
    : casa ? 'Ainda podemos gastar juntos até ' + C.dm(a.end) : 'A empresa ainda pode gastar até ' + C.dm(a.end);

  let html = casa ? HOUSE : '';
  if (!started) {
    html += card('Comece por aqui', `<p>Informe o saldo de hoje, para o app fazer a conta certa.</p>${readOnly() ? '' : btn('tab', 'Informar saldo', 'data-tab="ajustes"', 'primary')}`, 'start');
  }
  html += monthCard();
  html += `<section class="hero ${a.total < 0 ? 'bad' : ''}"><div>${label}</div><div class="big">${C.brl(a.total)}</div>
    <div>${a.total < 0 ? 'Vamos segurar os gastos e rever as contas juntos.' : `Cerca de ${C.brl(a.perDay)} por dia.`}</div></section>`;
  if (overdue) html += btn('tab', overdue === 1 ? '1 conta vencida. Toque para ver.' : `${overdue} contas vencidas. Toque para ver.`, 'data-tab="contas"', 'alert');
  const due = C.openReceipts(state, ui.scope).filter((r) => r.due === today()).reduce((t, r) => t + r.value, 0);
  if (due && !readOnly()) html += btn('tab', `Hoje: ${C.brl(due)} a receber. Caiu? Toque para confirmar.`, 'data-tab="contas"', 'alert warn');
  if (a.late) html += btn('tab', `Recebimentos atrasados: ${C.brl(a.late)}. Toque para ver.`, 'data-tab="contas"', 'alert warn');

  if (casa) {
    html += card('Nosso futuro', state.goals.length ? state.goals.map((g) => goalSummary(g)).join('') + btn('tab', 'Ver nossas metas', 'data-tab="metas"')
      : empty('Viagem, outra casa, filho: criem a primeira meta.') + btn('tab', 'Criar uma meta', 'data-tab="metas"'));
    html += spending();
  }

  html += card('Como chegamos nesse número',
    line('Saldo hoje', C.brl(a.saldo)) + line('+ A receber', C.brl(a.receive)) + line('− Contas a pagar', C.brl(a.bills))
    + line('− Cartão', C.brl(a.card)) + line(casa ? '− Mercado e combustível previstos' : '− Despesas variáveis previstas', C.brl(a.essentials))
    + line('− Reserva em que não tocamos', C.brl(a.reserve)) + (casa ? line(C.monthOf(today()) === C.monthOf(a.end) ? '− Guardar para as metas' : `− Metas de ${C.monthName(C.monthOf(today()))} e ${C.monthName(C.monthOf(a.end))}`, C.brl(a.goals)) : '')
    + line('= Disponível', C.brl(a.total), 'total'));

  html += card('Próximas contas', bills.length ? bills.slice(0, 3).map((b) => dueRow(b, 'bill')).join('') : empty('Nenhuma conta em aberto.'));

  html += forecastCard();
  return html;
}

/** O mês por competência: quanto falta pagar e quanto sobra no mês. */
function monthCard() {
  const ym = C.addMonths(C.monthOf(today()), ui.month);
  const m = C.month(state, ui.scope, ym, today());
  return card(`Competência · ${C.monthName(ym)} de ${ym.slice(0, 4)}`,
    `<div class="pair"><div><span class="muted">Falta pagar</span><div class="big dark">${C.brl(m.open + m.late)}</div></div>
      <div><span class="muted">Saldo do mês</span><div class="big dark ${m.value < 0 ? 'neg' : ''}">${C.brl(m.value)}</div></div></div>`
    + line('Entra no mês', C.brl(m.income)) + line('Já pago', C.brl(m.paid)) + line('A pagar no mês', C.brl(m.open))
    + (m.late ? line('Atrasado de meses anteriores', C.brl(m.late), 'neg') : '')
    + (m.budget ? line('Mercado e combustível previstos', C.brl(m.budget)) : '')
    + (m.goals ? line('Metas do mês', C.brl(m.goals)) : '')
    + empty('Saldo do mês é o que entra menos o que sai neste mês, sem o dinheiro que já estava na conta.')
    + `<div class="pair">${btn('month', '‹ Mês anterior', 'data-step="-1"')}${btn('month', 'Mês seguinte ›', 'data-step="1"')}</div>`, 'comp');
}

/** 3 meses; com o botão, os 12 meses e o que estiver agendado para depois. */
function forecastCard() {
  const row = (x) => `<div class="item">${line(C.monthName(x.ym), C.brl(x.value), x.value < 0 ? 'neg' : '')}
    <div class="muted">Entra ${C.brl(x.income)} · Sai ${C.brl(x.out)}${x.goals ? ` (metas ${C.brl(x.goals)})` : ''}</div></div>`;
  const byYear = (list) => list.map((x, i) => (i && list[i - 1].ym.slice(0, 4) === x.ym.slice(0, 4) ? '' : `<h3>${x.ym.slice(0, 4)}</h3>`) + row(x)).join('');
  let body;
  if (ui.fullYear) {
    const later = C.scheduledLater(state, ui.scope, today());
    body = byYear(C.forecast(state, ui.scope, today(), 12))
      + (later.length ? `<p><b>Agendado para mais adiante</b></p>${byYear(later)}` : empty('Nada agendado para depois desses 12 meses.'));
  } else {
    body = C.forecast(state, ui.scope, today()).map(row).join('');
  }
  return card('Previsão, mês a mês', body + empty('Cada mês é calculado sozinho, sem somar os anteriores e sem o saldo de hoje.')
    + btn('year', ui.fullYear ? 'Mostrar só 3 meses' : 'Ver o ano todo', `aria-expanded="${!!ui.fullYear}"`));
}

/** Com o ano quando não é o ano de hoje: "10/03/2028". */
const day = (d) => (d.slice(0, 4) === today().slice(0, 4) ? C.dm(d) : C.dmy(d));

function goalSummary(g) {
  const saved = C.goalSaved(state, g);
  return `<div class="month">${line(esc(g.name), C.brl(saved))}${g.target ? `<div class="bar"><i style="width:${Math.min(100, saved / g.target * 100)}%"></i></div>` : ''}</div>`;
}

function spending() {
  const ym = C.monthOf(today());
  const people = state.settings.people;
  const month = state.entries.filter((e) => e.scope === 'casa' && e.type === 'gasto' && C.monthOf(e.date) === ym);
  const total = (name) => month.filter((e) => e.who === name).reduce((t, e) => t + e.value, 0);
  return card('Gastos da nossa casa neste mês', `<div class="big dark">${C.brl(C.spentIn(state, 'casa', ym))}</div>
    ${btn('split', ui.showSplit ? 'Esconder quem lançou' : 'Ver quem lançou', `aria-expanded="${ui.showSplit}"`, 'link')}
    ${ui.showSplit ? people.map((p, i) => line(esc(p), C.brl(total(p)), i ? 'her' : '')).join('') : ''}`);
}

function viewDues() {
  const casa = ui.scope === 'casa';
  const ro = readOnly();
  const receipts = C.openReceipts(state, ui.scope);
  const bills = C.openBills(state, ui.scope);
  const limit = C.addDays(C.lastDay(C.addMonths(C.monthOf(today()), 1)), 0);
  const near = (list) => (ui.allDues ? list : list.filter((x) => x.due <= limit));
  const hidden = (list) => list.filter((x) => x.due > limit).length;
  const more = (list) => (hidden(list) ? btn('all-dues', ui.allDues ? 'Mostrar só os próximos' : `Ver também os ${hidden(list)} dos meses seguintes`) : '');
  const actions = (item, kind) => ro ? '' : btn('settle', kind === 'receipt' ? 'Já recebi' : 'Já paguei', `data-kind="${kind}" data-id="${item.id}"`, 'main')
    + btn('edit', 'Corrigir ou excluir', `data-type="due" data-kind="${kind}" data-id="${item.id}"`)
    + (kind === 'bill' ? calendarLink(item) : '');

  let html = ro ? '' : `<div class="pair">${btn('new', '+ Conta a pagar', 'data-kind="bill"')}${btn('new', '+ A receber', 'data-kind="receipt"')}</div>`;
  html += card('A pagar', near(bills).length ? near(bills).map((b) => dueRow(b, 'bill', actions(b, 'bill'))).join('') + more(bills) : empty('Nada a pagar até o fim do próximo mês.') + more(bills));

  const inv = C.invoices(state, ui.scope);
  if (inv.length) {
    html += card('Cartão', inv.slice(0, 3).map((i, n) => `<div class="item">${line(`Fatura de ${C.dm(i.due)}`, C.brl(i.value))}
      ${!ro && n === 0 ? `<div class="actions">${btn('invoice', 'Paguei a fatura', `data-due="${i.due}"`, 'main')}</div>` : ''}</div>`).join(''));
  }
  html += card('A receber', near(receipts).length ? near(receipts).map((r) => dueRow(r, 'receipt', actions(r, 'receipt'))).join('') + more(receipts) : empty('Nada previsto até o fim do próximo mês.') + more(receipts));

  if (!casa && !ro) {
    html += card('Retirada para casa', `<p class="muted">Sai da empresa e entra na Casa.</p>
      <form data-form="transfer"><label>Valor<input name="value" inputmode="decimal" required></label><button class="main">Registrar retirada</button></form>`);
  }
  const done = [...state.bills.map((x) => ({ ...x, kind: 'bill' })), ...state.receipts.map((x) => ({ ...x, kind: 'receipt' }))]
    .filter((x) => x.scope === ui.scope && x.paidOn).sort((a, b) => b.paidOn.localeCompare(a.paidOn)).slice(0, 5);
  if (done.length) html += card('Já pagas e recebidas', done.map((x) => dueRow(x, x.kind, ro ? '' : btn('undo', x.kind === 'receipt' ? 'Desfazer recebimento' : 'Desfazer pagamento', `data-kind="${x.kind}" data-id="${x.id}"`)
    + btn('edit', 'Corrigir ou excluir', `data-type="due" data-kind="${x.kind}" data-id="${x.id}"`))).join(''));
  return html;
}

function viewGoals() {
  const ym = C.monthOf(today());
  let html = state.goals.map((g) => {
    const saved = C.goalSaved(state, g);
    const pending = C.goalPending(state, g, ym);
    const plan = ym < g.start ? `Começa em ${C.monthName(g.start)}: ${C.brl(C.goalMonthly(state, g, g.start))} por mês.`
      : pending > 0 ? `Guardar neste mês: ${C.brl(pending)}.` : '✓ Guardado neste mês.';
    return card(esc(g.name), `<div class="big dark">${C.brl(saved)}</div>
      ${g.target ? `<p>de ${C.brl(g.target)}${g.deadline ? ` até ${C.monthName(g.deadline)} de ${g.deadline.slice(0, 4)}` : ''}</p><div class="bar"><i style="width:${Math.min(100, saved / g.target * 100)}%"></i></div>` : ''}
      <p><b>${plan}</b></p>
      <form data-form="deposit" data-id="${g.id}"><label>Quanto guardaram<input name="value" inputmode="decimal" value="${pending ? pending.toFixed(2).replace('.', ',') : ''}" required></label><button class="main">Guardar</button></form>
      ${btn('edit', 'Corrigir ou excluir', `data-type="goal" data-id="${g.id}"`)}`);
  }).join('');
  html += card('Nova meta', `<div class="chips">${['Viagem', 'Outra casa', 'Ações', 'Nosso filho'].map((n) => btn('suggest', n, `data-name="${n}"`)).join('')}</div>
    <form data-form="goal">
      <label>Nome<input name="name" id="goal-name" required maxlength="40"></label>
      <label>Quanto queremos juntar<input name="target" inputmode="decimal" placeholder="Deixe vazio se não tiver alvo"></label>
      <label>Até quando<input name="deadline" type="month" min="${ym}"></label>
      <label>Ou um valor fixo por mês<input name="monthly" inputmode="decimal"></label>
      <label>Quanto já temos<input name="initial" inputmode="decimal"></label>
      <button class="main">Criar meta</button>
    </form>`);
  return html + empty('O app acompanha as metas. Ele não indica onde investir.');
}

function viewAdd() {
  if (readOnly()) return card('', empty('Na empresa você consulta. Os lançamentos são feitos na Casa.'));
  let html = ui.draft ? draftForm() : card('Fale ou escreva', `
    <p class="muted">Toque na bolinha amarela com o microfone, ou escreva abaixo.</p>
    <label for="phrase">Frase</label>
    <textarea id="phrase" rows="3" placeholder="Gastei 85 reais no mercado">${esc(ui.text)}</textarea>
    ${btn('understand', 'Entender', '', 'primary')}
    <p class="muted">Exemplos: "conta de água de 112 reais vence dia 22" ou "gastei 300 no cartão em 3 vezes".</p>
    <div class="pair three">${btn('new', 'Gasto', 'data-kind="expense"')}${btn('new', 'A pagar', 'data-kind="bill"')}${btn('new', 'A receber', 'data-kind="receipt"')}</div>`);

  const last = latest().slice(0, 3);
  if (!ui.draft && last.length) html += card('Acabou de lançar', last.map(entryRow).join('') + btn('tab', 'Ver todo o histórico', 'data-tab="historico"'));
  return html;
}

/** Do mais novo para o mais antigo; no mesmo dia, o último registrado primeiro. */
const latest = () => state.entries.filter((e) => e.scope === ui.scope).reverse().sort((a, b) => b.date.localeCompare(a.date));

const IN = ['entrada', 'recebimento'];
/** "Moradia › Internet · " para gastos e contas pagas. */
function kindLabel(e) {
  if (e.type !== 'gasto' && !(e.type === 'pagamento' && !e.pair)) return '';
  const { cat, sub } = C.kindOfEntry(e);
  return `${esc(cat)}${sub !== 'Outros' && sub !== cat ? ` › ${esc(sub)}` : ''} · `;
}
function entryRow(e) {
  const sign = e.type === 'ajuste' ? (e.value >= 0 ? '+ ' : '− ') : IN.includes(e.type) ? '+ ' : '− ';
  return `<div class="item ${e.who === state.settings.people[1] ? 'her' : ''}">
    ${line(esc(e.desc), sign + C.brl(Math.abs(e.value)))}
    <div class="muted">${kindLabel(e)}${C.dm(e.date)}${e.card ? ' · cartão' : ''} · ${esc(e.who)}</div>
    ${readOnly() ? '' : `<div class="actions">${btn('edit', 'Corrigir ou excluir', `data-type="entry" data-id="${e.id}"`)}</div>`}</div>`;
}

function viewHistory() {
  const casa = ui.scope === 'casa';
  const list = latest().filter((e) => !casa || ui.filter < 0 || e.who === state.settings.people[ui.filter]);
  const filters = casa ? `<div class="pair three">${[-1, 0, 1].map((i) => btn('filter', i < 0 ? 'Todos' : esc(state.settings.people[i]), `data-i="${i}" aria-pressed="${ui.filter === i}"`)).join('')}</div>` : '';
  const fix = (data) => readOnly() ? '' : `<div class="actions">${btn('edit', 'Corrigir ou excluir', data)}</div>`;
  let html = '';
  if (casa && state.goals.length) {
    html += card('Metas criadas', state.goals.map((g) => `<div class="item">${line(esc(g.name), g.monthly ? C.brl(g.monthly) + ' por mês' : C.brl(g.target))}
      ${g.monthly && g.target ? `<div class="muted">Total: ${C.brl(g.target)}</div>` : ''}${fix(`data-type="goal" data-id="${g.id}"`)}</div>`).join(''));
  }
  // De cada conta que se repete, só o próximo mês, para a lista não crescer demais.
  const seen = new Set();
  const dues = [...C.openBills(state, ui.scope).map((x) => ({ ...x, kind: 'bill' })), ...C.openReceipts(state, ui.scope).map((x) => ({ ...x, kind: 'receipt' }))]
    .filter((x) => !x.seriesId || (!seen.has(x.seriesId) && seen.add(x.seriesId))).sort((a, b) => a.due.localeCompare(b.due));
  if (dues.length) {
    html += card('Contas e recebimentos em aberto', dues.map((x) => `<div class="item">${line(esc(x.name), C.brl(x.value))}
      <div class="muted">${x.kind === 'bill' ? 'A pagar em' : 'A receber em'} ${day(x.due)}${x.seriesId ? ' · repete todo mês' : ''}</div>${fix(`data-type="due" data-kind="${x.kind}" data-id="${x.id}"`)}</div>`).join(''));
  }
  return html + card('Dinheiro que entrou e saiu', filters + (list.length ? list.slice(0, 60).map(entryRow).join('') : empty('Nada lançado ainda.'))
    + (list.length > 60 ? empty('Mostrando os 60 mais recentes.') : ''));
}

function viewHelp() {
  const found = ui.question ? searchHelp(ui.question) : [];
  const topic = (t, open) => `<details ${open ? 'open' : ''}><summary>${t.q}</summary><ol>${t.steps.map((x) => `<li>${x}</li>`).join('')}</ol>
    ${t.say ? `<p><b>Exemplos do que dizer:</b></p><ul>${t.say.map((x) => `<li>"${x}"</li>`).join('')}</ul>` : ''}</details>`;
  let html = card('Como podemos ajudar?', `<form data-form="ask"><label>Sua pergunta<input name="q" value="${esc(ui.question)}" placeholder="Como excluir um lançamento?"></label><button class="main">Perguntar</button></form>
    <p class="muted">Ou toque no microfone e fale começando com "como" ou "onde".</p>`);
  if (ui.question) html += card('Resposta', found.length ? found.map((t, i) => topic(t, i === 0)).join('') : empty('Não achei essa resposta. Veja os assuntos abaixo ou pergunte de outro jeito.'));
  return html + card('Todos os assuntos', TOPICS.map((t) => topic(t)).join(''));
}

// ---------- gráficos ----------
/** Barras deitadas, com o valor escrito em cada uma. */
function bars(rows, max) {
  return rows.map((r) => `<div class="month">${line(esc(r.label), r.text ?? C.brl(r.value))}
    <div class="track"><i class="${r.cls || ''}" style="width:${max ? Math.max(0, Math.min(100, r.value / max * 100)) : 0}%"></i></div></div>`).join('');
}
const top = (rows) => Math.max(0, ...rows.map((r) => r.value));

function viewCharts() {
  const casa = ui.scope === 'casa';
  const ym = C.monthOf(today());
  const a = C.available(state, ui.scope, today());
  const plan = [
    { label: 'Contas a pagar', value: a.bills }, { label: 'Cartão', value: a.card },
    { label: casa ? 'Mercado e combustível' : 'Despesas variáveis', value: a.essentials }, { label: 'Reserva', value: a.reserve },
    ...(casa ? [{ label: 'Metas', value: a.goals }] : []), { label: 'Livre para gastar', value: Math.max(0, a.total) }
  ].filter((r) => r.value > 0);
  let html = dreCard() + card(`Para onde vai o dinheiro até ${C.dm(a.end)}`, (plan.length ? bars(plan, top(plan)) : empty('Informe o saldo e lance as contas para ver o gráfico.'))
    + (a.total < 0 ? `<p class="neg"><b>Faltam ${C.brl(-a.total)} para cobrir tudo isso.</b></p>` : ''));

  const cats = C.byCategory(state, ui.scope, ym).map((x) => ({ label: x.cat, value: x.value }));
  html += card(`Gastos por categoria em ${C.monthName(ym)}`, cats.length ? bars(cats, top(cats)) : empty('Nenhum gasto lançado neste mês.'));

  const flow = C.monthlyFlow(state, ui.scope, today());
  const max = Math.max(0, ...flow.flatMap((m) => [m.income, m.out]));
  html += card('Entrou e saiu, mês a mês', flow.length
    ? `<div class="legend"><span><i class="in"></i>Entrou</span><span><i class="out"></i>Saiu</span></div>`
      + flow.map((m) => `<div class="item"><b>${C.monthName(m.ym)} de ${m.ym.slice(0, 4)}</b>${bars([{ label: 'Entrou', value: m.income, cls: 'in' }, { label: 'Saiu', value: m.out, cls: 'out' }], max)}</div>`).join('')
    : empty('Aparece quando houver recebimentos ou gastos lançados.'));

  if (casa) {
    const goals = state.goals.map((g) => {
      const saved = C.goalSaved(state, g);
      return { label: g.name, value: g.target ? saved / g.target * 100 : 0, text: g.target ? `${C.brl(saved)} de ${C.brl(g.target)}` : C.brl(saved) };
    });
    html += card('Nossas metas', goals.length ? bars(goals, 100) : empty('Criem a primeira meta na aba Metas.'));
  }
  return html;
}

/** DRE do mês escolhido: o que entrou, o que saiu por categoria e o que sobrou. */
function dreCard() {
  const casa = ui.scope === 'casa';
  const ym = C.addMonths(C.monthOf(today()), ui.dreMonth);
  const d = C.dre(state, ui.scope, ym);
  const pct = (v) => (d.income ? ` <small>${Math.round(v / d.income * 100)}%</small>` : '');
  const row = (label, v, cls = '', share = false) => `<div class="line ${cls}"><span>${label}${share ? pct(v) : ''}</span><b>${C.brl(v)}</b></div>`;
  // Na empresa, imposto sai antes das outras despesas.
  const taxes = casa ? [] : d.groups.filter((g) => g.label === 'Impostos');
  const costs = d.groups.filter((g) => !taxes.includes(g));
  const taxTotal = C.round(taxes.reduce((t, g) => t + g.value, 0));
  const detail = (groups) => groups.map((g) => row(esc(g.label), g.value, 'group', true)
    + g.subs.map((x) => row(esc(x.label), x.value, 'sub')).join('')).join('');

  let body = `<div class="pair">${btn('dre-month', '‹ Mês anterior', 'data-step="-1"')}${btn('dre-month', 'Mês seguinte ›', `data-step="1"${ui.dreMonth >= 0 ? ' disabled' : ''}`)}</div>`;
  if (!d.income && !d.out && !d.withdrawn && !d.saved) {
    body += empty('Nada lançado neste mês.');
  } else {
    body += row(casa ? 'Entra' : 'Receita', d.income, 'total') + d.incomeLines.map((x) => row(esc(x.label), x.value, 'sub')).join('');
    if (!casa) body += row('− Impostos', taxTotal, 'total', true) + taxes.map((g) => g.subs.map((x) => row(esc(x.label), x.value, 'sub')).join('')).join('')
      + row('= Receita líquida', C.round(d.income - taxTotal), 'total');
    body += row(casa ? '− Gastos' : '− Despesas', C.round(d.out - taxTotal), 'total', true) + detail(costs);
    body += row(casa ? (d.result < 0 ? '= Faltou' : '= Sobrou') : (d.result < 0 ? '= Prejuízo' : '= Lucro'), d.result, `total ${d.result < 0 ? 'neg' : ''}`, true);
    if (d.withdrawn) body += row('− Retirada para casa', d.withdrawn);
    if (d.saved) body += row('− Guardado nas metas', d.saved);
    if (d.withdrawn || d.saved) body += row(casa ? '= Livre' : '= Ficou na empresa', d.left, `total ${d.left < 0 ? 'neg' : ''}`);
  }
  body += empty('Por competência: vale o mês do vencimento, pago ou não. Compra no cartão vale no mês da fatura. As porcentagens são sobre o que entra.');
  return card(`DRE · ${C.monthName(ym)} de ${ym.slice(0, 4)}`, body, 'dre');
}

// ---------- corrigir e excluir ----------
const money = (v) => (v || v === 0 ? v.toFixed(2).replace('.', ',') : '');
const input = (label, name, value, extra = '') => `<label>${label}<input name="${name}" value="${esc(value)}" ${extra}></label>`;
const editCard = (title, form, extra = '') => card(title, `<form data-form="edit">${form}<div class="pair"><button class="main">Salvar correção</button>${btn('cancel', 'Cancelar')}</div></form>${extra}`, 'confirm');
const gone = () => card('', empty('Esse item não existe mais.') + btn('cancel', 'Voltar'));

function viewEdit() {
  const { type, id, kind } = ui.edit;
  if (type === 'goal') {
    const g = state.goals.find((x) => x.id === id);
    if (!g) return gone();
    return editCard('Corrigir meta', input('Nome', 'name', g.name, 'required maxlength="40"')
      + input('Quanto queremos juntar', 'target', money(g.target), 'inputmode="decimal"')
      + input('Até quando', 'deadline', g.deadline || '', 'type="month"')
      + input('Valor fixo por mês', 'monthly', money(g.monthly), 'inputmode="decimal"')
      + input('Quanto já tínhamos antes', 'initial', money(g.initial), 'inputmode="decimal"'),
      btn('remove', 'Excluir (foi engano: o dinheiro volta ao saldo)', 'data-refund="1"', 'danger')
      + btn('remove', 'Encerrar (o dinheiro já foi usado)', '', 'danger'));
  }
  if (type === 'due') {
    const item = (kind === 'receipt' ? state.receipts : state.bills).find((x) => x.id === id);
    if (!item) return gone();
    const series = state.series.find((s) => s.id === item.seriesId);
    return editCard(kind === 'receipt' ? 'Corrigir valor a receber' : 'Corrigir conta', input('Nome', 'name', item.name, 'required maxlength="60"')
      + input('Valor', 'value', money(item.value), 'required inputmode="decimal"')
      + input('Data', 'date', item.due, 'required type="date"')
      + (kind === 'bill' ? catFields(C.kindOfEntry({ desc: item.name, cat: item.cat, sub: item.sub }, ui.scope).cat, C.kindOfEntry({ desc: item.name, cat: item.cat, sub: item.sub }, ui.scope).sub) : '')
      + (series ? '<label class="check"><input type="checkbox" name="following"> Mudar também os próximos meses</label>' : ''),
      series ? `<p class="muted">Este item repete todo mês.</p>` + btn('remove', `Excluir de ${C.monthName(C.monthOf(item.due))} em diante (todos)`, 'data-series="1"', 'danger')
        + btn('remove', `Excluir só o de ${C.monthName(C.monthOf(item.due))}`, '', 'danger')
        : btn('remove', 'Excluir', '', 'danger'));
  }
  const e = state.entries.find((x) => x.id === id);
  if (!e) return gone();
  const remove = btn('remove', e.refId ? 'Excluir este pagamento' : 'Excluir', '', 'danger');
  if (e.type === 'ajuste') return card('Ajuste de saldo', line(esc(e.desc), C.brl(e.value)) + empty('Para corrigir o saldo, informe o valor certo em Ajustes.') + remove + btn('cancel', 'Cancelar'), 'confirm');
  if (e.type === 'fatura') return card('Pagamento de fatura', line(C.dm(e.date), C.brl(e.value)) + empty('Excluir devolve o dinheiro ao saldo e reabre a fatura.') + remove + btn('cancel', 'Cancelar'), 'confirm');
  if (e.type === 'gasto') {
    const parcels = A.purchaseParcels(state, e);
    return editCard('Corrigir gasto', input(parcels > 1 ? 'Valor total da compra' : 'Valor', 'value', money(A.purchaseTotal(state, e)), 'required inputmode="decimal"')
      + input('Descrição', 'desc', e.desc.replace(/ \(\d+\/\d+\)$/, ''), 'maxlength="60"')
      + catFields(C.kindOfEntry(e).cat, C.kindOfEntry(e).sub)
      + input('Data', 'date', e.date, 'required type="date"')
      + (ui.scope === 'casa' ? `<label>Quem<select name="who">${state.settings.people.map((p) => `<option ${p === e.who ? 'selected' : ''}>${esc(p)}</option>`).join('')}</select></label>` : '')
      + `<label class="check"><input type="checkbox" name="card" ${e.card ? 'checked' : ''}> Foi no cartão de crédito</label>`
      + input('Parcelas no cartão', 'parcels', parcels, 'type="number" min="1" max="48"'), remove);
  }
  return editCard('Corrigir lançamento', `<p>${esc(e.desc)}</p>` + input('Valor', 'value', money(e.value), 'required inputmode="decimal"') + input('Data', 'date', e.date, 'required type="date"'), remove);
}

const options = (list, chosen) => list.map((x) => `<option ${x === chosen ? 'selected' : ''}>${esc(x)}</option>`).join('');
/** Categoria e subcategoria. Um valor antigo que não está na lista continua aparecendo. */
function catFields(cat = 'Outros', sub = 'Outros') {
  const tree = TREE[ui.scope];
  const cats = tree[cat] ? Object.keys(tree) : [...Object.keys(tree), cat];
  const list = tree[cat] || ['Outros'];
  const subs = list.includes(sub) ? list : [...list, sub];
  return `<label>Categoria<select name="cat">${options(cats, cat)}</select></label>
    <label>Subcategoria<select name="sub">${options(subs, sub)}</select></label>`;
}

function goalDraft(d) {
  const existing = state.goals.find((g) => g.id === d.goalId);
  const modes = [['monthly', 'Guardar esse valor todo mês'], ['target', 'É o total que queremos juntar'], ...(existing ? [['deposit', 'Guardei esse valor agora']] : [])];
  return card('Meta', `<p class="muted">Confira antes de salvar.</p><form data-form="draft">
    ${existing ? `<p><b>${esc(existing.name)}</b></p>` : input('Nome da meta', 'name', d.name, 'required maxlength="40"')}
    ${input('Valor', 'value', money(d.value), 'required inputmode="decimal"')}
    <label>Esse valor é<select name="mode">${modes.map(([k, v]) => `<option value="${k}" ${k === d.mode ? 'selected' : ''}>${v}</option>`).join('')}</select></label>
    ${d.months && d.mode === 'monthly' && d.value ? `<p><b>Por ${d.months} meses: ${C.brl(d.value * d.months)} no total.</b></p>` : ''}
    ${input('Prazo', 'deadline', d.deadline || '', 'type="month"')}
    <div class="pair"><button class="main">Confirmar</button>${btn('cancel', 'Cancelar')}</div></form>`, 'confirm');
}

function draftForm() {
  const d = ui.draft;
  if (d.kind === 'goal') return goalDraft(d);
  if (d.kind === 'balance' || d.kind === 'reserve') {
    return card(`${d.kind === 'balance' ? 'Saldo de hoje' : 'Reserva'} · ${esc(scopes()[ui.scope])}`, `<form data-form="draft">${input('Valor', 'value', money(d.value), 'required inputmode="decimal"')}
      <div class="pair"><button class="main">Confirmar</button>${btn('cancel', 'Cancelar')}</div></form>`, 'confirm');
  }
  const value = d.value ? d.value.toFixed(2).replace('.', ',') : '';
  if (d.kind === 'income') {
    return card(`Dinheiro que entrou · ${esc(scopes()[ui.scope])}`, `<p class="muted">Confira antes de salvar. Este valor vai somar no saldo.</p>
      <form data-form="draft">${input('Valor', 'value', value, 'required inputmode="decimal"')}${input('Descrição', 'desc', d.desc, 'maxlength="60"')}${input('Data', 'date', d.date, 'required type="date"')}
      ${ui.scope === 'casa' ? `<label>Quem recebeu<select name="who">${state.settings.people.map((p, i) => `<option value="${i}" ${i === d.who ? 'selected' : ''}>${esc(p)}</option>`).join('')}</select></label>` : ''}
      <div class="pair"><button class="main">Confirmar</button>${btn('cancel', 'Cancelar')}</div></form>`, 'confirm');
  }
  const field = (label, html) => `<label>${label}${html}</label>`;
  const title = { expense: 'Gasto', bill: 'Conta a pagar', receipt: 'Conta a receber' }[d.kind];
  let fields = field('Valor', `<input name="value" inputmode="decimal" required value="${value}">`);
  if (d.kind === 'expense') {
    fields += field('Descrição', `<input name="desc" maxlength="60" value="${esc(d.desc)}" placeholder="Opcional">`)
      + catFields(d.cat, d.sub)
      + field('Data', `<input type="date" name="date" required value="${d.date || today()}">`)
      + (ui.scope === 'casa' ? field('Quem', `<select name="who">${state.settings.people.map((p, i) => `<option value="${i}" ${i === d.who ? 'selected' : ''}>${esc(p)}</option>`).join('')}</select>`) : '')
      + `<label class="check"><input type="checkbox" name="card" ${d.card ? 'checked' : ''}> Foi no cartão de crédito</label>`
      + field('Parcelas no cartão', `<input type="number" name="parcels" min="1" max="48" value="${d.parcels || 1}">`);
  } else {
    fields += field('Nome', `<input name="name" required maxlength="60" value="${esc(d.name)}">`)
      + (d.kind === 'bill' ? catFields(d.cat, d.sub) : '')
      + field(d.kind === 'bill' ? 'Vencimento' : 'Data prevista', `<input type="date" name="date" required value="${d.date || ''}">`)
      + `<label class="check"><input type="checkbox" name="repeat" ${d.repeat ? 'checked' : ''}> Repete todo mês</label>`
      + field(d.kind === 'bill' ? 'Ou quantas parcelas (o valor acima é o de cada uma)' : 'Ou quantas parcelas', `<input type="number" name="parcels" min="1" max="120" value="${d.parcels || 1}">`);
  }
  return card(`${title} · ${esc(scopes()[ui.scope])}`, `<p class="muted">Confira antes de salvar.</p>
    <form data-form="draft">${fields}<div class="pair"><button class="main">Confirmar</button>${btn('cancel', 'Cancelar')}</div></form>`, 'confirm');
}

function viewSettings() {
  const scope = ui.scope;
  const s = state.settings[scope];
  const num = (v) => (v ? v.toFixed(2).replace('.', ',') : '');
  const started = state.entries.some((e) => e.scope === scope && e.type === 'ajuste');
  const logged = R.session();
  const link = card('Os dois celulares', logged
    ? `<p>Ligado como <b>${esc(logged.email)}</b></p>${btn('sync', 'Atualizar agora')}${btn('logout', 'Sair')}`
    : `<p class="muted">Entre para os dois celulares mostrarem os mesmos lançamentos.</p><form data-form="login">
      <label>E-mail<input name="email" type="email" autocomplete="username" required></label>
      <label>Senha<input name="password" type="password" autocomplete="current-password" required></label>
      <button class="main">Entrar</button></form>`);
  let html = readOnly() ? '' : card(`Ajustes · ${esc(scopes()[scope])}`, `<form data-form="settings">
    <label>Saldo nas contas hoje<input name="balance" inputmode="decimal" value="${started ? C.balance(state, scope).toFixed(2).replace('.', ',') : ''}"></label>
    <label>Reserva em que não queremos tocar<input name="reserve" inputmode="decimal" value="${num(s.reserve)}"></label>
    <label>${scope === 'casa' ? 'Mercado e combustível por mês' : 'Despesas variáveis por mês'}<input name="budget" inputmode="decimal" value="${num(s.budget)}"></label>
    <label>Cartão: dia em que a fatura fecha<input name="closing" type="number" min="1" max="31" value="${s.closing}"></label>
    <label>Cartão: dia do vencimento<input name="due" type="number" min="1" max="31" value="${s.due}"></label>
    <button class="main">Salvar</button></form>`);
  html += card('Quem usa', `<form data-form="people">
    <label>${person === 0 ? 'Seu nome' : 'Nome da outra pessoa'}<input name="p0" maxlength="20" required value="${esc(state.settings.people[0])}"></label>
    <label>${person === 1 ? 'Seu nome' : 'Nome da outra pessoa'}<input name="p1" maxlength="20" required value="${esc(state.settings.people[1])}"></label>
    <label>Nome da empresa<input name="company" maxlength="20" value="${esc(company())}"></label>
    ${logged ? '' : `<label>Este celular é de<select name="me">${state.settings.people.map((p, i) => `<option value="${i}" ${i === person ? 'selected' : ''}>${esc(p)}</option>`).join('')}</select></label>`}
    <button class="main">Salvar</button></form>`);
  html += card('Cópia de segurança', `<p class="muted">${logged ? 'Os dados estão neste aparelho e no banco.' : 'Sem entrar, os dados ficam só neste aparelho.'}</p>
    ${btn('export', 'Baixar cópia')}<label class="button">Restaurar uma cópia<input type="file" id="import" accept="application/json" hidden></label>`);
  return link + html;
}

function render() {
  paintSync();
  // Na empresa, quem só consulta não lança; na Ajuda o microfone serve para perguntar.
  $('#mic').hidden = readOnly() && ui.tab !== 'ajuda';
  const tabs = [['inicio', 'Início'], ['lancar', 'Lançar'], ['contas', 'Contas'], ...(ui.scope === 'casa' ? [['metas', 'Metas']] : []), ['graficos', 'Gráficos'], ['historico', 'Histórico'], ['ajustes', 'Ajustes'], ['ajuda', 'Ajuda']];
  $('#scopes').innerHTML = Object.entries(scopes()).map(([k, v]) => btn('scope', esc(v), `data-scope="${k}" aria-pressed="${ui.scope === k}"`)).join('');
  $('#tabs').innerHTML = tabs.map(([k, v]) => btn('tab', v, `data-tab="${k}" aria-pressed="${ui.tab === k}"`)).join('');
  $('#msg').innerHTML = esc(ui.msg) + (ui.undo ? ' ' + btn('undo-last', 'Desfazer') : '');
  $('#msg').hidden = !ui.msg;
  $('#view').innerHTML = ui.edit ? viewEdit()
    : { inicio: viewHome, contas: viewDues, metas: viewGoals, lancar: viewAdd, graficos: viewCharts, historico: viewHistory, ajustes: viewSettings, ajuda: viewHelp }[ui.tab]();
}

// ---------- ações ----------
const reset = () => { ui.msg = ''; ui.undo = null; ui.draft = null; ui.edit = null; };
const show = () => { render(); window.scrollTo(0, 0); };
const go = (tab) => { ui.tab = tab; ui.question = ''; reset(); show(); };
function say(msg) { ui.msg = msg; ui.undo = null; show(); }
const openEdit = (edit, msg = '') => { reset(); ui.edit = edit; ui.msg = msg; show(); };

/** Pedido de apagar ou corrigir: abre o item, e quem decide é o botão na tela. */
function findToFix(r) {
  const hint = 'Confira e toque no botão que quiser.';
  if (readOnly()) return say('Na empresa você só consulta.');
  if (r.target === 'goal') {
    const g = matchItem(state.goals, r.text) || state.goals.at(-1);
    return g ? openEdit({ type: 'goal', id: g.id }, hint) : say('Não há metas para corrigir.');
  }
  if (r.target === 'due') {
    for (const kind of ['bill', 'receipt']) {
      const item = matchItem((kind === 'bill' ? state.bills : state.receipts).filter((x) => x.scope === ui.scope), r.text);
      if (item) return openEdit({ type: 'due', kind, id: item.id }, hint);
    }
  }
  const list = latest();
  const e = /ultim/.test(r.text) ? state.entries.filter((x) => x.scope === ui.scope).at(-1) : matchItem(list.map((x) => ({ name: x.desc, id: x.id })), r.text);
  if (e) return openEdit({ type: 'entry', id: e.id }, hint);
  go('historico');
  say('Ache o lançamento e toque em "Corrigir ou excluir".');
}

function understand(text) {
  if (!text.trim()) return say('Escreva ou fale uma frase.');
  const r = parse(text, today(), ui.scope);
  if (r.kind === 'help' || (ui.tab === 'ajuda' && !ui.edit)) { go('ajuda'); ui.question = text; return show(); }
  reset();
  ui.text = text;
  ui.tab = 'lancar';
  if (r.error) return say(r.error);
  if (r.kind === 'delete') return findToFix(r);
  if (r.kind === 'goal') {
    ui.scope = 'casa';
    const g = r.name ? matchItem(state.goals, plain(r.name)) : null;
    ui.draft = { ...r, goalId: g?.id };
    if (!g && r.mode === 'deposit') ui.draft.mode = 'monthly';
    return show();
  }
  if (readOnly()) return say('Na empresa você só consulta. Toque em "Casa" para lançar.');
  if (r.kind === 'balance' || r.kind === 'reserve') { ui.draft = r; return show(); }

  if (r.kind === 'received' || r.kind === 'paid' || (r.kind === 'expense' && r.paid)) {
    const kind = r.kind === 'received' ? 'receipt' : 'bill';
    const list = kind === 'receipt' ? C.openReceipts(state, ui.scope) : C.openBills(state, ui.scope);
    // Dinheiro já previsto não pode entrar duas vezes: procura pelo nome e, se não achar, pelo valor.
    const item = matchItem(list, r.text) || (kind === 'receipt' ? list.find((x) => r.value && Math.abs(x.value - r.value) < 0.005) : null);
    if (item) {
      const verb = kind === 'receipt' ? 'recebido' : 'pago';
      const diff = r.value && Math.abs(r.value - item.value) > 0.005 ? `\nVocê disse ${C.brl(r.value)}; vale o valor que você disse.` : '';
      const other = kind === 'receipt' ? '\n\nSe for outro dinheiro, toque em Cancelar.' : '';
      if (confirm(`Marcar como ${verb}: ${item.name}, ${C.brl(item.value)}, de ${day(item.due)}?${diff}${other}`)) {
        return change((st) => {
          if (r.value) (kind === 'receipt' ? st.receipts : st.bills).find((x) => x.id === item.id).value = r.value;
          A.settle(st, kind, item.id, r.date, who());
        }, `Anotado como ${verb}.`);
      }
      if (kind === 'bill') return say('Nada foi salvo.');
    }
    if (r.kind === 'received') {
      if (!r.value) return say('Diga também o valor. Exemplo: "recebemos 500 reais".');
      ui.draft = { kind: 'income', value: r.value, desc: r.name, date: r.date, who: mentionsPartner(r.text) ? 1 : person };
      return show();
    }
    if (r.kind === 'paid') return say('Não achei essa conta em aberto. Diga também o valor.');
  }
  ui.draft = r.kind === 'expense'
    ? { kind: 'expense', value: r.value, desc: '', cat: r.cat, sub: r.sub, date: r.date, card: r.card, parcels: r.parcels, who: mentionsPartner(r.text) ? 1 : person }
    : { kind: r.kind, value: r.value, name: r.name, cat: r.cat, sub: r.sub, date: r.date, repeat: r.repeat, parcels: r.parcels };
  show();
}

let recognizer = null;
function listen() {
  if (!speechSupported()) {
    go('lancar');
    say('Toque no campo "Frase" e use o microfone do teclado.');
    $('#phrase')?.focus();
    return;
  }
  if (recognizer) { recognizer.stop(); return; }
  const R = window.SpeechRecognition || window.webkitSpeechRecognition;
  recognizer = new R();
  recognizer.lang = 'pt-BR';
  recognizer.onresult = (e) => understand(e.results[0][0].transcript);
  recognizer.onerror = () => { ui.tab = 'lancar'; say('Não consegui ouvir. Use o microfone do teclado no campo "Frase".'); };
  recognizer.onend = () => { recognizer = null; document.body.classList.remove('listening'); };
  document.body.classList.add('listening');
  recognizer.start();
}

const ACTS = {
  scope: (d) => { ui.scope = d.scope; if (ui.scope === 'mag' && ui.tab === 'metas') ui.tab = 'inicio'; reset(); show(); },
  tab: (d) => go(d.tab),
  month: (d) => { ui.month += Number(d.step); render(); },
  'all-dues': () => { ui.allDues = !ui.allDues; render(); },
  'dre-month': (d) => { ui.dreMonth = Math.min(0, ui.dreMonth + Number(d.step)); render(); },
  year: () => { ui.fullYear = !ui.fullYear; render(); },
  split: () => { ui.showSplit = !ui.showSplit; render(); },
  filter: (d) => { ui.filter = Number(d.i); render(); },
  listen,
  understand: () => understand($('#phrase').value),
  new: (d) => { reset(); ui.tab = 'lancar'; ui.draft = { kind: d.kind, cat: 'Outros', sub: 'Outros', who: person, desc: '', name: '' }; show(); },
  cancel: () => { reset(); show(); },
  edit: (d) => openEdit({ type: d.type, id: d.id, kind: d.kind }),
  'undo-last': () => { if (!ui.undo) return say('Não dá mais para desfazer: chegaram dados do outro celular.'); const data = JSON.parse(ui.undo); S.save(data); state = data; syncSoon(); say('Desfeito.'); },
  sync: () => { say('Atualizando...'); sync().then(() => say(ui.sync)); },
  logout: () => { if (!confirm('Sair? Os lançamentos continuam neste celular.')) return; R.signOut(); ui.sync = ''; say('Você saiu.'); },
  settle: (d) => change((st) => { A.settle(st, d.kind, d.id, today(), who()); }, d.kind === 'receipt' ? 'Recebimento anotado.' : 'Conta marcada como paga.'),
  undo: (d) => change((st) => A.unsettle(st, d.kind, d.id), 'Desfeito.'),
  invoice: (d) => { if (confirm('Marcar esta fatura como paga?')) change((st) => { A.payInvoice(st, ui.scope, d.due, today(), who()); }, 'Fatura paga.'); },
  remove: (d) => {
    const { type, id, kind } = ui.edit;
    const due = type === 'due' ? state.bills.concat(state.receipts).find((x) => x.id === id) : null;
    const repeats = due && state.series.some((s) => s.id === due.seriesId);
    const series = d.series ? due : null;
    const only = repeats && !series;
    if (!confirm(series ? 'Excluir este mês e todos os próximos?' : only ? 'Excluir só este mês? Os outros meses continuam.' : 'Tem certeza?')) return;
    ui.edit = null;
    change((st) => {
      if (type === 'goal') return A.removeGoal(st, id, !!d.refund);
      if (type === 'entry') return A.removeEntry(st, id);
      if (series) A.stopSeries(st, series.seriesId, series.due);
      return A.removeDue(st, kind, id);
    }, only ? 'Excluído só este mês. Os próximos continuam.' : 'Excluído.');
  },
  suggest: (d) => { $('#goal-name').value = d.name; $('#goal-name').focus(); },
  export: () => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(state)], { type: 'application/json' }));
    a.download = `financeiro-${today()}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  }
};

/** Campo vazio vale 0; texto que não é número gera aviso. */
function amount(f, name, { required = false, negative = false } = {}) {
  const raw = (f.get(name) || '').trim();
  if (!raw && !required) return 0;
  const n = C.toNumber(raw);
  if (Number.isNaN(n) || (!negative && n < 0) || (required && !negative && n === 0)) throw new Error('Confira o valor. Exemplo: 1.250,90');
  return n;
}

const FORMS = {
  login(f, form) {
    const button = form.querySelector('button');
    button.disabled = true;
    button.textContent = 'Entrando...';
    R.signIn(f.get('email').trim(), f.get('password'))
      .then(() => { applyRole(); say('Pronto. Buscando os lançamentos...'); return sync(); })
      .then(() => say(ui.sync))
      .catch((e) => say(e.status === 400 ? 'E-mail ou senha não conferem.' : e instanceof TypeError ? 'Sem internet. Tente de novo.' : e.message));
  },
  ask(f) { ui.question = f.get('q').trim(); show(); },
  edit(f) {
    const { type, id, kind } = ui.edit;
    if (type === 'goal') {
      const data = { name: f.get('name').trim(), target: amount(f, 'target'), deadline: f.get('deadline'), monthly: amount(f, 'monthly'), initial: amount(f, 'initial') };
      if (!data.monthly && !(data.target && data.deadline)) throw new Error('Informe o alvo e o prazo, ou um valor fixo por mês.');
      ui.edit = null;
      return change((st) => A.editGoal(st, id, data), 'Meta corrigida.');
    }
    const value = amount(f, 'value', { required: true });
    const date = f.get('date');
    if (type === 'due') {
      const data = { name: f.get('name').trim(), value, due: date, cat: f.get('cat'), sub: f.get('sub') };
      ui.edit = null;
      return change((st) => A.editDue(st, kind, id, data, f.has('following')), 'Corrigido.');
    }
    const e = state.entries.find((x) => x.id === id);
    ui.edit = null;
    if (!e) return say('Esse item não existe mais.');
    if (e.type !== 'gasto') return change((st) => A.editMovement(st, id, { value, date }), 'Corrigido.');
    const cat = f.get('cat');
    const sub = f.get('sub');
    const data = { scope: e.scope, value, cat, sub, desc: f.get('desc').trim() || label(cat, sub), date, card: f.has('card'), parcels: Number(f.get('parcels')), who: f.get('who') || e.who };
    return change((st) => A.editExpense(st, id, data), 'Corrigido.');
  },
  draft(f) {
    const d = ui.draft;
    const scope = ui.scope;
    const value = amount(f, 'value', { required: true });
    const date = f.get('date');
    if (d.kind === 'goal') {
      const mode = f.get('mode');
      const deadline = f.get('deadline');
      const old = state.goals.find((g) => g.id === d.goalId);
      if (mode === 'target' && !deadline && !old?.deadline) throw new Error('Para um total, informe também o prazo.');
      const name = old ? old.name : f.get('name').trim();
      ui.draft = null; ui.text = '';
      if (mode === 'deposit') return change((st) => A.deposit(st, old.id, value, today(), who()), `Guardado em ${name}.`);
      const span = mode === 'monthly' && d.months ? C.round(value * d.months + (old?.initial || 0)) : null;
      const data = { name, initial: old?.initial || 0, monthly: mode === 'monthly' ? value : null, target: mode === 'target' ? value : span || old?.target, deadline: deadline || old?.deadline };
      ui.tab = 'metas';
      return change((st) => (old ? A.editGoal(st, old.id, data) : A.addGoal(st, data, today())), old ? 'Meta atualizada.' : 'Meta criada. Ela também está no Histórico.');
    }
    if (d.kind === 'balance' || d.kind === 'reserve') {
      ui.draft = null; ui.text = '';
      return change((st) => { if (d.kind === 'balance') A.setBalance(st, scope, value, today(), who()); else st.settings[scope].reserve = value; }, 'Salvo.');
    }
    if (d.kind === 'income') {
      const data = { scope, value, desc: f.get('desc').trim() || 'Recebimento', date, who: state.settings.people[f.has('who') ? Number(f.get('who')) : person] };
      ui.draft = null; ui.text = '';
      change((st) => A.addIncome(st, data), 'Somado ao saldo.');
    } else if (d.kind === 'expense') {
      const cat = f.get('cat');
      const sub = f.get('sub');
      const data = { scope, value, cat, sub, desc: f.get('desc').trim() || label(cat, sub), date, card: f.has('card'), parcels: Number(f.get('parcels')), who: state.settings.people[f.has('who') ? Number(f.get('who')) : person] };
      ui.draft = null; ui.text = '';
      change((st) => A.addExpense(st, data), 'Gasto salvo.');
    } else {
      const data = { scope, value, name: f.get('name').trim(), due: date, repeat: f.has('repeat'), parcels: Number(f.get('parcels')), cat: f.get('cat'), sub: f.get('sub') };
      ui.draft = null; ui.text = '';
      change((st) => A.addDue(st, d.kind, data, today()), 'Salvo.');
    }
  },
  transfer(f) {
    const value = amount(f, 'value', { required: true });
    change((st) => A.transfer(st, value, today(), who()), 'Retirada registrada.');
  },
  deposit(f, form) {
    const value = amount(f, 'value', { required: true });
    change((st) => A.deposit(st, form.dataset.id, value, today(), who()), 'Guardado.');
  },
  goal(f) {
    const data = { name: f.get('name').trim(), target: amount(f, 'target'), deadline: f.get('deadline'), monthly: amount(f, 'monthly'), initial: amount(f, 'initial') };
    if (!data.monthly && !(data.target && data.deadline)) throw new Error('Informe o alvo e o prazo, ou um valor fixo por mês.');
    change((st) => A.addGoal(st, data, today()), 'Meta criada.');
  },
  settings(f) {
    const scope = ui.scope;
    const bal = (f.get('balance') || '').trim() ? amount(f, 'balance', { negative: true }) : null;
    const next = { reserve: amount(f, 'reserve'), budget: amount(f, 'budget'), closing: Number(f.get('closing')) || 25, due: Number(f.get('due')) || 5 };
    change((st) => { Object.assign(st.settings[scope], next); if (bal !== null) A.setBalance(st, scope, bal, today(), who()); }, 'Ajustes salvos.');
  },
  people(f) {
    const names = [f.get('p0').trim(), f.get('p1').trim()];
    if (!names[0] || !names[1] || names[0] === names[1]) throw new Error('Use dois nomes diferentes.');
    if (!R.session()) {
      person = Number(f.get('me'));
      S.setMe(person);
    }
    change((st) => {
      const old = st.settings.people;
      st.entries.forEach((e) => { const i = old.indexOf(e.who); if (i >= 0) e.who = names[i]; });
      st.settings.people = names;
      st.settings.company = (f.get('company') || '').trim() || 'Empresa';
    }, 'Salvo.');
  }
};

function start() {
  try {
    state = S.load();
  } catch (e) {
    // Não sobrescreve dados que não conseguimos ler.
    $('#view').textContent = `Não consegui abrir os dados. Nada foi apagado. ${e.message}`;
    return;
  }
  if ((R.session() ? A.materialize : A.tidy)(state, today())) S.save(state);
  applyRole();

  document.addEventListener('click', (e) => {
    const el = e.target.closest('[data-act]');
    if (el) ACTS[el.dataset.act](el.dataset);
  });
  document.addEventListener('submit', (e) => {
    e.preventDefault();
    try { FORMS[e.target.dataset.form](new FormData(e.target), e.target); } catch (err) { $('#msg').textContent = err.message; $('#msg').hidden = false; window.scrollTo(0, 0); }
  });
  document.addEventListener('input', (e) => { if (e.target.id === 'phrase') ui.text = e.target.value; });
  document.addEventListener('change', async (e) => {
    if (e.target.name === 'cat') {
      const sub = e.target.form.querySelector('[name="sub"]');
      sub.innerHTML = options(TREE[ui.scope][e.target.value] || ['Outros']);
      return;
    }
    if (e.target.id !== 'import' || !e.target.files[0]) return;
    try {
      const data = S.parseBackup(await e.target.files[0].text());
      if (confirm('Substituir todos os dados deste aparelho pelos da cópia?')) {
        S.save(data);
        state = data;
        localStorage.removeItem(META); // junta a cópia com o banco sem apagar nada lá
        syncSoon();
        say('Cópia restaurada.');
      }
    } catch (err) { say(err.message); }
  });
  // Ao voltar para o app, relê os dados (o dia pode ter mudado).
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) return;
    state = S.load();
    if ((R.session() ? A.materialize : A.tidy)(state, today())) S.save(state);
    if (!typing()) render();
    sync();
  });
  window.addEventListener('online', sync);
  setInterval(() => { if (!document.hidden) sync(); }, 30000);
  render();
  sync();
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
}

start();
