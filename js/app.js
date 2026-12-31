import * as C from './calc.js';
import * as A from './actions.js';
import * as S from './store.js';
import { parse, matchItem, plain } from './parse.js';

const $ = (sel) => document.querySelector(sel);
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const today = () => C.todayISO();

let state;
let person = S.me();
const ui = { scope: 'casa', tab: 'inicio', draft: null, msg: '', text: '', showSplit: false, filter: -1 };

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
  fn(state);
  S.save(state);
  ui.msg = msg;
  render();
}

// ---------- pedaços de tela ----------
const card = (title, body, cls = '') => `<section class="card ${cls}">${title ? `<h2>${title}</h2>` : ''}${body}</section>`;
const line = (label, value, cls = '') => `<div class="line ${cls}"><span>${label}</span><b>${value}</b></div>`;
const btn = (act, label, data = '', cls = '') => `<button type="button" class="${cls}" data-act="${act}" ${data}>${label}</button>`;
const chip = (s) => `<span class="chip ${s.tone}">${s.label}</span>`;
const empty = (text) => `<p class="muted">${text}</p>`;

const HOUSE = `<svg class="couple" viewBox="0 0 360 150" role="img" aria-label="Um casal de mãos dadas diante da casa que está construindo">
<circle cx="300" cy="46" r="24" fill="#F5B942"/><path d="M0 122 Q90 100 180 120 T360 114 V150 H0 Z" fill="#BFD8C9"/>
<rect x="188" y="74" width="92" height="56" fill="#fff" stroke="#0F5C4A" stroke-width="4"/>
<path d="M178 78 L234 34 L290 78" fill="none" stroke="#B4532A" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/>
<rect x="222" y="98" width="24" height="32" fill="#0F5C4A"/>
<g fill="#D98A5F"><rect x="288" y="122" width="22" height="10"/><rect x="312" y="122" width="22" height="10"/><rect x="300" y="110" width="22" height="10"/></g>
<circle cx="82" cy="70" r="13" fill="#16201C"/><path d="M66 130V102Q66 86 82 86Q98 86 98 102V130Z" fill="#0F5C4A"/>
<circle cx="128" cy="76" r="12" fill="#16201C"/><path d="M108 130L118 100Q120 90 128 90Q136 90 138 100L148 130Z" fill="#B4532A"/>
<path d="M96 106Q105 114 118 104" fill="none" stroke="#16201C" stroke-width="5" stroke-linecap="round"/></svg>`;

const speechSupported = () => !!(window.SpeechRecognition || window.webkitSpeechRecognition);
const micButton = () => btn('listen', 'Falar', 'aria-label="Falar um lançamento"', 'primary mic');

function dueRow(item, kind, actions) {
  const label = kind === 'receipt' ? 'Previsto para' : 'Vence';
  return `<div class="item">
    <div class="line"><span>${esc(item.name)}</span><b>${C.brl(item.value)}</b></div>
    <div class="line"><span class="muted">${label} ${C.dm(item.due)}</span>${chip(C.status(item, today(), kind))}</div>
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
  html += `<section class="hero ${a.total < 0 ? 'bad' : ''}"><div>${label}</div><div class="big">${C.brl(a.total)}</div>
    <div>${a.total < 0 ? 'Vamos segurar os gastos e rever as contas juntos.' : `Cerca de ${C.brl(a.perDay)} por dia.`}</div></section>`;
  if (!readOnly()) html += micButton();
  if (overdue) html += btn('tab', overdue === 1 ? '1 conta vencida. Toque para ver.' : `${overdue} contas vencidas. Toque para ver.`, 'data-tab="contas"', 'alert');
  if (a.late) html += btn('tab', `Recebimentos atrasados: ${C.brl(a.late)}. Toque para ver.`, 'data-tab="contas"', 'alert warn');

  if (casa) {
    html += card('Nosso futuro', state.goals.length ? state.goals.map((g) => goalSummary(g)).join('') + btn('tab', 'Ver nossas metas', 'data-tab="metas"')
      : empty('Viagem, outra casa, filho: criem a primeira meta.') + btn('tab', 'Criar uma meta', 'data-tab="metas"'));
    const m = C.available(state, 'mag', today());
    html += card(`Nossa empresa · ${esc(company())}`, line(`Disponível até ${C.dm(m.end)}`, C.brl(m.total))
      + line('A receber', C.brl(C.openReceipts(state, 'mag').reduce((t, r) => t + r.value, 0)))
      + btn('scope', 'Ver a empresa', 'data-scope="mag"'));
    html += spending();
  }

  html += card('Como chegamos nesse número',
    line('Saldo hoje', C.brl(a.saldo)) + line('+ A receber', C.brl(a.receive)) + line('− Contas a pagar', C.brl(a.bills))
    + line('− Cartão', C.brl(a.card)) + line(casa ? '− Mercado e combustível previstos' : '− Despesas variáveis previstas', C.brl(a.essentials))
    + line('− Reserva em que não tocamos', C.brl(a.reserve)) + (casa ? line('− Guardar para as metas', C.brl(a.goals)) : '')
    + line('= Disponível', C.brl(a.total), 'total'));

  html += card('Próximas contas', bills.length ? bills.slice(0, 3).map((b) => dueRow(b, 'bill')).join('') : empty('Nenhuma conta em aberto.'));

  const f = C.forecast(state, ui.scope, today());
  const max = Math.max(1, ...f.map((x) => x.value));
  html += card('Previsão de sobra', f.map((x) => `<div class="month">${line(C.monthName(x.ym), C.brl(x.value), x.value < 0 ? 'neg' : '')}
    <div class="bar"><i style="width:${Math.max(0, x.value) / max * 100}%"></i></div></div>`).join('')
    + empty('Considera só o que já está lançado.'));
  return html;
}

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
  const near = (list) => list.filter((x) => x.due <= limit);
  const more = (list) => (list.length > near(list).length ? empty(`Mais ${list.length - near(list).length} nos meses seguintes.`) : '');
  const series = (item, kind) => item.seriesId ? btn('stop', 'Parar de repetir', `data-id="${item.seriesId}" data-due="${item.due}"`, 'link') : '';
  const actions = (item, kind) => ro ? '' : btn('settle', kind === 'receipt' ? 'Já recebi' : 'Já paguei', `data-kind="${kind}" data-id="${item.id}"`, 'main')
    + (kind === 'bill' ? calendarLink(item) : '') + btn('del-due', 'Apagar', `data-kind="${kind}" data-id="${item.id}"`, 'link') + series(item, kind);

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
  if (done.length) html += card('Já pagas e recebidas', done.map((x) => dueRow(x, x.kind, ro ? '' : btn('undo', 'Desfazer', `data-kind="${x.kind}" data-id="${x.id}"`, 'link'))).join(''));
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
      ${btn('del-goal', 'Apagar meta', `data-id="${g.id}"`, 'link')}`);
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
    ${micButton()}
    <label for="phrase">Frase</label>
    <textarea id="phrase" rows="3" placeholder="Gastei 85 reais no mercado">${esc(ui.text)}</textarea>
    ${btn('understand', 'Entender', '', 'primary')}
    <p class="muted">Exemplos: "conta de água de 112 reais vence dia 22" ou "gastei 300 no cartão em 3 vezes".</p>
    <div class="pair three">${btn('new', 'Gasto', 'data-kind="expense"')}${btn('new', 'A pagar', 'data-kind="bill"')}${btn('new', 'A receber', 'data-kind="receipt"')}</div>`);

  const mine = state.entries.filter((e) => e.scope === ui.scope)
    .filter((e) => ui.scope !== 'casa' || ui.filter < 0 || e.who === state.settings.people[ui.filter])
    .sort((a, b) => b.date.localeCompare(a.date)).slice(0, 10);
  const filters = ui.scope === 'casa' ? `<div class="pair three">${[-1, 0, 1].map((i) => btn('filter', i < 0 ? 'Todos' : esc(state.settings.people[i]), `data-i="${i}" aria-pressed="${ui.filter === i}"`)).join('')}</div>` : '';
  const IN = ['entrada', 'recebimento'];
  html += card('Últimos lançamentos', filters + (mine.length ? mine.map((e) => `<div class="item ${e.who === state.settings.people[1] ? 'her' : ''}">
      ${line(esc(e.desc), (e.type === 'ajuste' ? (e.value >= 0 ? '+ ' : '− ') : IN.includes(e.type) ? '+ ' : '− ') + C.brl(Math.abs(e.value)))}
      <div class="line"><span class="muted">${C.dm(e.date)}${e.card ? ' · cartão' : ''} · ${esc(e.who)}</span>${btn('del-entry', 'Apagar', `data-id="${e.id}"`, 'link')}</div></div>`).join('') : empty('Nada lançado ainda.')));
  return html;
}

function draftForm() {
  const d = ui.draft;
  const value = d.value ? d.value.toFixed(2).replace('.', ',') : '';
  const field = (label, html) => `<label>${label}${html}</label>`;
  const title = { expense: 'Gasto', bill: 'Conta a pagar', receipt: 'Conta a receber' }[d.kind];
  let fields = field('Valor', `<input name="value" inputmode="decimal" required value="${value}">`);
  if (d.kind === 'expense') {
    fields += field('Descrição', `<input name="desc" maxlength="60" value="${esc(d.desc)}" placeholder="Opcional">`)
      + field('Categoria', `<select name="cat">${C.CATS.map((c) => `<option ${c === d.cat ? 'selected' : ''}>${c}</option>`).join('')}</select>`)
      + field('Data', `<input type="date" name="date" required value="${d.date || today()}">`)
      + (ui.scope === 'casa' ? field('Quem', `<select name="who">${state.settings.people.map((p, i) => `<option value="${i}" ${i === d.who ? 'selected' : ''}>${esc(p)}</option>`).join('')}</select>`) : '')
      + `<label class="check"><input type="checkbox" name="card" ${d.card ? 'checked' : ''}> Foi no cartão de crédito</label>`
      + field('Parcelas no cartão', `<input type="number" name="parcels" min="1" max="48" value="${d.parcels || 1}">`);
  } else {
    fields += field('Nome', `<input name="name" required maxlength="60" value="${esc(d.name)}">`)
      + field(d.kind === 'bill' ? 'Vencimento' : 'Data prevista', `<input type="date" name="date" required value="${d.date || ''}">`)
      + `<label class="check"><input type="checkbox" name="repeat" ${d.repeat ? 'checked' : ''}> Repete todo mês</label>`
      + field('Ou quantas parcelas', `<input type="number" name="parcels" min="1" max="48" value="${d.parcels || 1}">`);
  }
  return card(`${title} · ${esc(scopes()[ui.scope])}`, `<p class="muted">Confira antes de salvar.</p>
    <form data-form="draft">${fields}<div class="pair"><button class="main">Confirmar</button>${btn('cancel', 'Cancelar')}</div></form>`, 'confirm');
}

function viewSettings() {
  const scope = ui.scope;
  const s = state.settings[scope];
  const num = (v) => (v ? v.toFixed(2).replace('.', ',') : '');
  const started = state.entries.some((e) => e.scope === scope && e.type === 'ajuste');
  let html = readOnly() ? '' : card(`Ajustes · ${esc(scopes()[scope])}`, `<form data-form="settings">
    <label>Saldo nas contas hoje<input name="balance" inputmode="decimal" value="${started ? C.balance(state, scope).toFixed(2).replace('.', ',') : ''}"></label>
    <label>Reserva em que não queremos tocar<input name="reserve" inputmode="decimal" value="${num(s.reserve)}"></label>
    <label>${scope === 'casa' ? 'Mercado e combustível por mês' : 'Despesas variáveis por mês'}<input name="budget" inputmode="decimal" value="${num(s.budget)}"></label>
    <label>Cartão: dia em que a fatura fecha<input name="closing" type="number" min="1" max="31" value="${s.closing}"></label>
    <label>Cartão: dia do vencimento<input name="due" type="number" min="1" max="31" value="${s.due}"></label>
    <button class="main">Salvar</button></form>`);
  html += card('Quem usa', `<form data-form="people">
    <label>Seu nome<input name="p0" maxlength="20" required value="${esc(state.settings.people[0])}"></label>
    <label>Nome da outra pessoa<input name="p1" maxlength="20" required value="${esc(state.settings.people[1])}"></label>
    <label>Nome da empresa<input name="company" maxlength="20" value="${esc(company())}"></label>
    <label>Este celular é de<select name="me">${state.settings.people.map((p, i) => `<option value="${i}" ${i === person ? 'selected' : ''}>${esc(p)}</option>`).join('')}</select></label>
    <button class="main">Salvar</button></form>`);
  html += card('Cópia de segurança', `<p class="muted">Por enquanto os dados ficam só neste aparelho.</p>
    ${btn('export', 'Baixar cópia')}<label class="button">Restaurar uma cópia<input type="file" id="import" accept="application/json" hidden></label>`);
  return html;
}

function render() {
  const tabs = [['inicio', 'Início'], ['contas', 'Contas'], ...(ui.scope === 'casa' ? [['metas', 'Metas']] : []), ['lancar', 'Lançar'], ['ajustes', 'Ajustes']];
  $('#scopes').innerHTML = Object.entries(scopes()).map(([k, v]) => btn('scope', esc(v), `data-scope="${k}" aria-pressed="${ui.scope === k}"`)).join('');
  $('#tabs').innerHTML = tabs.map(([k, v]) => btn('tab', v, `data-tab="${k}" aria-pressed="${ui.tab === k}"`)).join('');
  $('#msg').textContent = ui.msg;
  $('#msg').hidden = !ui.msg;
  $('#view').innerHTML = { inicio: viewHome, contas: viewDues, metas: viewGoals, lancar: viewAdd, ajustes: viewSettings }[ui.tab]();
}

// ---------- ações ----------
const go = (tab) => { ui.tab = tab; ui.msg = ''; ui.draft = null; render(); window.scrollTo(0, 0); };
const say = (msg) => { ui.msg = msg; render(); window.scrollTo(0, 0); };

function understand(text) {
  ui.text = text;
  ui.tab = 'lancar';
  ui.draft = null;
  if (!text.trim()) return say('Escreva ou fale uma frase.');
  const r = parse(text, today());
  if (r.error) return say(r.error);

  if (r.kind === 'received' || r.kind === 'paid' || (r.kind === 'expense' && r.paid)) {
    const kind = r.kind === 'received' ? 'receipt' : 'bill';
    const list = kind === 'receipt' ? C.openReceipts(state, ui.scope) : C.openBills(state, ui.scope);
    const item = matchItem(list, r.text);
    if (item) {
      const verb = kind === 'receipt' ? 'recebido' : 'pago';
      const diff = r.value && Math.abs(r.value - item.value) > 0.005 ? `\nVocê disse ${C.brl(r.value)}; vale o valor que você disse.` : '';
      if (confirm(`Marcar como ${verb}: ${item.name}, ${C.brl(item.value)}, de ${C.dm(item.due)}?${diff}`)) {
        return change((st) => {
          if (r.value) (kind === 'receipt' ? st.receipts : st.bills).find((x) => x.id === item.id).value = r.value;
          A.settle(st, kind, item.id, r.date, who());
        }, `Anotado como ${verb}.`);
      }
      return say('Nada foi salvo.');
    }
    if (r.kind === 'received') return say('Não achei esse recebimento em aberto. Use "+ A receber" na aba Contas.');
    if (r.kind === 'paid') return say('Não achei essa conta em aberto. Diga também o valor.');
  }
  ui.draft = r.kind === 'expense'
    ? { kind: 'expense', value: r.value, desc: '', cat: r.cat, date: r.date, card: r.card, parcels: r.parcels, who: mentionsPartner(r.text) ? 1 : person }
    : { kind: r.kind, value: r.value, name: r.name, date: r.date, repeat: r.repeat, parcels: r.parcels };
  ui.msg = '';
  render();
  window.scrollTo(0, 0);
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
  scope: (d) => { ui.scope = d.scope; if (ui.scope === 'mag' && ui.tab === 'metas') ui.tab = 'inicio'; ui.draft = null; ui.msg = ''; render(); window.scrollTo(0, 0); },
  tab: (d) => go(d.tab),
  split: () => { ui.showSplit = !ui.showSplit; render(); },
  filter: (d) => { ui.filter = Number(d.i); render(); },
  listen,
  understand: () => understand($('#phrase').value),
  new: (d) => { ui.tab = 'lancar'; ui.draft = { kind: d.kind, cat: 'Outros', who: person, desc: '', name: '' }; ui.msg = ''; render(); window.scrollTo(0, 0); },
  cancel: () => { ui.draft = null; render(); },
  settle: (d) => change((st) => A.settle(st, d.kind, d.id, today(), who()), d.kind === 'receipt' ? 'Recebimento anotado.' : 'Conta marcada como paga.'),
  undo: (d) => change((st) => A.unsettle(st, d.kind, d.id), 'Desfeito.'),
  invoice: (d) => { if (confirm('Marcar esta fatura como paga?')) change((st) => A.payInvoice(st, ui.scope, d.due, today(), who()), 'Fatura paga.'); },
  stop: (d) => { if (confirm('Apagar este mês e os próximos?')) change((st) => A.stopSeries(st, d.id, d.due), 'Não vai mais repetir.'); },
  'del-due': (d) => { if (confirm('Apagar este item?')) change((st) => A.removeDue(st, d.kind, d.id), 'Apagado.'); },
  'del-entry': (d) => { if (confirm('Apagar este lançamento? Parcelas da mesma compra saem juntas.')) change((st) => A.removeEntry(st, d.id), 'Apagado.'); },
  'del-goal': (d) => { if (confirm('Apagar esta meta? O dinheiro já guardado continua fora do saldo.')) change((st) => A.removeGoal(st, d.id), 'Meta apagada.'); },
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
  draft(f) {
    const d = ui.draft;
    const scope = ui.scope;
    const value = amount(f, 'value', { required: true });
    const date = f.get('date');
    if (d.kind === 'expense') {
      const cat = f.get('cat');
      const data = { scope, value, cat, desc: f.get('desc').trim() || cat, date, card: f.has('card'), parcels: Number(f.get('parcels')), who: state.settings.people[f.has('who') ? Number(f.get('who')) : person] };
      ui.draft = null; ui.text = '';
      change((st) => A.addExpense(st, data), 'Gasto salvo.');
    } else {
      const data = { scope, value, name: f.get('name').trim(), due: date, repeat: f.has('repeat'), parcels: Number(f.get('parcels')) };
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
    person = Number(f.get('me'));
    S.setMe(person);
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
  if (A.materialize(state, today())) S.save(state);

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
    if (e.target.id !== 'import' || !e.target.files[0]) return;
    try {
      const data = S.parseBackup(await e.target.files[0].text());
      if (confirm('Substituir todos os dados deste aparelho pelos da cópia?')) { S.save(data); state = data; say('Cópia restaurada.'); }
    } catch (err) { say(err.message); }
  });
  // Ao voltar para o app, relê os dados (o dia pode ter mudado).
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) return;
    state = S.load();
    if (A.materialize(state, today())) S.save(state);
    if (!document.activeElement?.matches('input, textarea, select')) render();
  });
  render();
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
}

start();
