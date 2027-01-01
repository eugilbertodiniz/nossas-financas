// Regras de negócio do app. Sem tela e sem armazenamento, para poder testar.
import { classify } from './cats.js';

export const ESSENTIAL = ['Mercado', 'Combustível'];

// ---------- datas (sempre texto AAAA-MM-DD) ----------
const pad = (n) => String(n).padStart(2, '0');
const utc = (s) => { const [y, m, d] = s.split('-').map(Number); return Date.UTC(y, m - 1, d || 1); };
const fromUtc = (t) => new Date(t).toISOString().slice(0, 10);
export const todayISO = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const monthOf = (s) => s.slice(0, 7);
export const addDays = (s, n) => fromUtc(utc(s) + n * 86400000);
export const daysBetween = (a, b) => Math.round((utc(b) - utc(a)) / 86400000);
export const addMonths = (ym, n) => { const [y, m] = ym.split('-').map(Number); return fromUtc(Date.UTC(y, m - 1 + n, 1)).slice(0, 7); };
export const monthsBetween = (a, b) => { const [ya, ma] = a.split('-').map(Number); const [yb, mb] = b.split('-').map(Number); return (yb - ya) * 12 + mb - ma; };
export const daysInMonth = (ym) => { const [y, m] = ym.split('-').map(Number); return new Date(Date.UTC(y, m, 0)).getUTCDate(); };
export const dayInMonth = (ym, day) => `${ym}-${pad(Math.min(Math.max(1, day), daysInMonth(ym)))}`;
export const lastDay = (ym) => dayInMonth(ym, 31);
export const dm = (s) => `${s.slice(8, 10)}/${s.slice(5, 7)}`;
export const dmy = (s) => `${dm(s)}/${s.slice(0, 4)}`;
export const MONTH_NAMES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
export const monthName = (ym) => MONTH_NAMES[Number(ym.slice(5, 7)) - 1];

// ---------- dinheiro ----------
export const round = (v) => Math.round(v * 100) / 100;
export function brl(v) {
  const [i, d] = Math.abs(round(v)).toFixed(2).split('.');
  return `${round(v) < 0 ? '- ' : ''}R$ ${i.replace(/\B(?=(\d{3})+(?!\d))/g, '.')},${d}`;
}
/** Aceita "1.234,56", "1234,56", "1234.56" e "1.200". */
export function toNumber(s) {
  let t = String(s).replace(/r\$|\s/gi, '');
  if (/^-?\d{1,3}(\.\d{3})+(,\d{1,2})?$/.test(t)) t = t.replace(/\./g, '');
  t = t.replace(',', '.');
  return /^-?\d+(\.\d{1,2})?$/.test(t) ? Number(t) : NaN;
}

export const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36);

export function emptyState() {
  const scope = () => ({ reserve: 0, budget: 0, closing: 25, due: 5 });
  return { version: 1, settings: { people: ['Eu', 'Meu par'], company: 'Empresa', casa: scope(), mag: scope() }, entries: [], bills: [], receipts: [], series: [], goals: [] };
}

// ---------- saldo ----------
const SIGN = { ajuste: 1, entrada: 1, recebimento: 1, gasto: -1, pagamento: -1, fatura: -1, aporte: -1 };
export const balance = (st, scope) => round(st.entries
  .filter((e) => e.scope === scope && !(e.type === 'gasto' && e.card))
  .reduce((t, e) => t + SIGN[e.type] * e.value, 0));

const sum = (list) => round(list.reduce((t, x) => t + x.value, 0));
export const openBills = (st, scope) => st.bills.filter((b) => b.scope === scope && !b.paidOn).sort((a, b) => a.due.localeCompare(b.due));
export const openReceipts = (st, scope) => st.receipts.filter((r) => r.scope === scope && !r.paidOn).sort((a, b) => a.due.localeCompare(b.due));
export const openCard = (st, scope) => st.entries.filter((e) => e.scope === scope && e.type === 'gasto' && e.card && !e.paid);

/** Faturas em aberto agrupadas por vencimento. */
export function invoices(st, scope) {
  const map = {};
  openCard(st, scope).forEach((e) => { (map[e.invoice] ||= []).push(e); });
  return Object.keys(map).sort().map((due) => ({ due, value: sum(map[due]), count: map[due].length }));
}

export function invoiceDue(date, closing, due, offset = 0) {
  let ym = monthOf(date);
  if (Number(date.slice(8, 10)) > closing) ym = addMonths(ym, 1);
  if (due <= closing) ym = addMonths(ym, 1);
  return dayInMonth(addMonths(ym, offset), due);
}

/** Até quando olhamos: fim deste mês; se faltam menos de 10 dias, fim do próximo. */
export function horizon(today) {
  const ym = monthOf(today);
  return lastDay(daysBetween(today, lastDay(ym)) < 10 ? addMonths(ym, 1) : ym);
}

export const spentIn = (st, scope, ym, onlyEssential = false) => sum(st.entries.filter((e) => e.scope === scope && e.type === 'gasto'
  && monthOf(e.date) === ym && (!onlyEssential || ESSENTIAL.includes(e.cat))));

/**
 * Mercado e combustível que ainda devem acontecer até o horizonte.
 * No mês em que o app começou a ser usado, só vale a parte do orçamento a partir
 * daquele dia: o que foi gasto antes já está fora do saldo informado.
 */
export function essentialsLeft(st, scope, today) {
  const budget = st.settings[scope].budget;
  const end = monthOf(horizon(today));
  const start = st.entries.find((e) => e.scope === scope && e.type === 'ajuste')?.date || today;
  let total = 0;
  for (let ym = monthOf(today); ym <= end; ym = addMonths(ym, 1)) {
    let limit = budget;
    if (ym === monthOf(start)) limit = budget * (daysInMonth(ym) - Number(start.slice(8, 10)) + 1) / daysInMonth(ym);
    const spent = ym === monthOf(today) ? spentIn(st, scope, ym, true) : 0;
    total += Math.max(0, limit - spent);
  }
  return round(total);
}

// ---------- metas ----------
export const goalSaved = (st, g) => round(g.initial + sum(st.entries.filter((e) => e.type === 'aporte' && e.goalId === g.id)));
export const goalInMonth = (st, g, ym) => sum(st.entries.filter((e) => e.type === 'aporte' && e.goalId === g.id && monthOf(e.date) === ym));
export function goalMonthly(st, g, ym) {
  if (g.monthly) return g.monthly;
  if (!g.target || !g.deadline) return 0;
  const before = goalSaved(st, g) - goalInMonth(st, g, ym);
  const months = Math.max(1, monthsBetween(ym, g.deadline) + 1);
  return Math.ceil(Math.max(0, g.target - before) / months * 100) / 100;
}
/** Quanto falta guardar no mês ym. Nos meses futuros vale o mesmo valor de hoje (now). */
export function goalPending(st, g, ym, now = ym) {
  if (ym < g.start) return 0;
  // Depois do prazo não se guarda mais; meta com total ainda cobra o mês atual se atrasou.
  if (g.deadline && ym > g.deadline && (g.monthly || ym > now)) return 0;
  const base = now > g.start ? now : g.start;
  let v = Math.max(0, goalMonthly(st, g, base) - goalInMonth(st, g, ym));
  if (g.target) v = Math.min(v, Math.max(0, g.target - goalSaved(st, g)));
  return round(v);
}
const goalsFor = (st, scope, ym, now) => (scope === 'casa' ? round(st.goals.reduce((t, g) => t + goalPending(st, g, ym, now), 0)) : 0);

// ---------- quanto posso gastar ----------
export function available(st, scope, today) {
  const end = horizon(today);
  const saldo = balance(st, scope);
  const receive = sum(openReceipts(st, scope).filter((r) => r.due >= today && r.due <= end));
  const late = sum(openReceipts(st, scope).filter((r) => r.due < today));
  const bills = sum(openBills(st, scope).filter((b) => b.due <= end));
  const card = sum(openCard(st, scope).filter((e) => e.invoice <= end));
  const essentials = essentialsLeft(st, scope, today);
  const reserve = st.settings[scope].reserve;
  let goals = 0;
  for (let ym = monthOf(today); ym <= monthOf(end); ym = addMonths(ym, 1)) goals += goalsFor(st, scope, ym, monthOf(today));
  goals = round(goals);
  const total = round(saldo + receive - bills - card - essentials - reserve - goals);
  const days = daysBetween(today, end) + 1;
  return { end, days, saldo, receive, late, bills, card, essentials, reserve, goals, total, perDay: total > 0 ? Math.floor(total / days * 100) / 100 : 0 };
}

/** Contas que se repetem ainda não criadas (o app cria só alguns meses à frente). */
const repeating = (st, scope, kind, ym) => sum(st.series.filter((x) => x.scope === scope && x.kind === kind && ym > x.generatedUntil));

/**
 * Competência: tudo o que é do mês, já pago ou não. Conta vale no mês do vencimento
 * e compra no cartão no mês em que a fatura vence. Done = já pago ou recebido.
 */
export function items(st, scope, ym) {
  const inMonth = (d) => monthOf(d) === ym;
  const mine = st.entries.filter((e) => e.scope === scope);
  const due = (list) => list.filter((x) => x.scope === scope && inMonth(x.due))
    .map((x) => ({ value: x.value, desc: x.name, cat: x.cat, sub: x.sub, done: !!x.paidOn }));
  const income = [...due(st.receipts), ...mine.filter((e) => e.type === 'entrada' && inMonth(e.date)).map((e) => ({ value: e.value, desc: e.desc, done: true }))];
  const out = [...due(st.bills), ...mine.filter((e) => e.type === 'gasto' && inMonth(e.card ? e.invoice : e.date))
    .map((e) => ({ value: e.value, desc: e.desc, cat: e.cat, sub: e.sub, done: !e.card || !!e.paid }))];
  const withdrawn = sum(mine.filter((e) => e.type === 'pagamento' && e.pair && inMonth(e.date)));
  const saved = sum(mine.filter((e) => e.type === 'aporte' && inMonth(e.date)));
  return { income, out, withdrawn, saved };
}

/** Os números de um mês. Nos meses de hoje em diante entram o mercado previsto e as metas. */
export function month(st, scope, ym, today) {
  const now = monthOf(today);
  const it = items(st, scope, ym);
  const income = round(sum(it.income) + repeating(st, scope, 'receipt', ym));
  const paid = round(sum(it.out.filter((x) => x.done)) + it.withdrawn);
  const open = round(sum(it.out.filter((x) => !x.done)) + repeating(st, scope, 'bill', ym));
  const budget = ym < now ? 0 : round(Math.max(0, st.settings[scope].budget - (ym === now ? spentIn(st, scope, ym, true) : 0)));
  const goals = round(it.saved + (ym < now ? 0 : goalsFor(st, scope, ym, now)));
  const first = `${ym}-01`;
  const late = ym !== now ? 0 : round(sum(openBills(st, scope).filter((b) => b.due < first)) + sum(openCard(st, scope).filter((e) => e.invoice < first)));
  const out = round(paid + open + budget + goals);
  return { ym, income, paid, open, budget, goals, late, out, value: round(income - out) };
}

/** Cada mês sozinho, a partir do mês atual. Não acumula e não inclui o saldo. */
export function forecast(st, scope, today, months = 3) {
  return Array.from({ length: months }, (_, i) => month(st, scope, addMonths(monthOf(today), i), today));
}

/** Depois dos 12 meses: só os meses em que há algo agendado. */
export function scheduledLater(st, scope, today) {
  const last = addMonths(monthOf(today), 11);
  const created = addMonths(monthOf(today), 5); // até aqui o app cria sozinho as contas que se repetem
  const dates = [...openBills(st, scope), ...openReceipts(st, scope)]
    .filter((x) => !x.seriesId || monthOf(x.due) > created).map((x) => x.due)
    .concat(openCard(st, scope).map((e) => e.invoice));
  return [...new Set(dates.map(monthOf))].filter((ym) => ym > last).sort().map((ym) => month(st, scope, ym, today));
}

// ---------- gráficos ----------
/** Categoria de um gasto. Lançamentos antigos ou sem categoria são lidos pela descrição. */
export function kindOfEntry(e, scope = e.scope) {
  const guess = classify(e.desc || '', scope);
  const cat = e.cat || guess.cat;
  return { cat, sub: e.sub || (guess.cat === cat ? guess.sub : 'Outros') };
}

const bigger = (a, b) => b.value - a.value;
/** Soma por nome, do maior para o menor. */
const groupBy = (list, name) => {
  const map = new Map();
  list.forEach((x) => { const k = name(x); map.set(k, round((map.get(k) || 0) + x.value)); });
  return [...map].map(([label, value]) => ({ label, value })).sort(bigger);
};

/**
 * DRE simples de um mês, por competência (o mesmo critério do quadro do mês).
 * Fora das despesas: ajuste de saldo, retirada para casa e dinheiro de metas.
 */
export function dre(st, scope, ym) {
  const it = items(st, scope, ym);
  const spent = it.out.map((x) => ({ value: x.value, ...kindOfEntry(x, scope) }));
  const groups = groupBy(spent, (x) => x.cat).map((g) => ({ ...g, subs: groupBy(spent.filter((x) => x.cat === g.label), (x) => x.sub) }));
  const income = sum(it.income);
  const out = sum(spent);
  const { withdrawn, saved } = it;
  return {
    ym, income, incomeLines: groupBy(it.income, (x) => x.desc.replace(/ \(\d+\/\d+\)$/, '')),
    out, groups, result: round(income - out), withdrawn, saved, left: round(income - out - withdrawn - saved)
  };
}

export const byCategory = (st, scope, ym) => dre(st, scope, ym).groups.map((g) => ({ cat: g.label, value: g.value }));

/**
 * O que entrou e o que foi gasto nos últimos n meses. Compra no cartão conta no mês da compra,
 * então o pagamento da fatura fica de fora. Dinheiro guardado em meta não é gasto.
 */
export function monthlyFlow(st, scope, today, n = 6) {
  return Array.from({ length: n }, (_, i) => {
    const ym = addMonths(monthOf(today), i - n + 1);
    const list = st.entries.filter((e) => e.scope === scope && monthOf(e.date) === ym);
    return { ym, income: sum(list.filter((e) => e.type === 'entrada' || e.type === 'recebimento')), out: sum(list.filter((e) => e.type === 'gasto' || e.type === 'pagamento')) };
  }).filter((m) => m.income || m.out);
}

export function status(item, today, kind) {
  const plural = (n) => `${n} ${n === 1 ? 'dia' : 'dias'}`;
  if (item.paidOn) return { tone: 'done', label: kind === 'receipt' ? 'Recebido' : 'Paga' };
  const d = daysBetween(today, item.due);
  if (kind === 'receipt') {
    if (d < 0) return { tone: 'late', label: `Atrasado há ${plural(-d)}` };
    return { tone: 'info', label: d === 0 ? 'Previsto para hoje' : `Faltam ${plural(d)}` };
  }
  if (d < 0) return { tone: 'late', label: `Vencida há ${plural(-d)}` };
  if (d === 0) return { tone: 'soon', label: 'Vence hoje' };
  return { tone: d <= 3 ? 'soon' : d <= 10 ? 'near' : 'ok', label: `Vence em ${plural(d)}` };
}
