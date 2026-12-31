// Tudo o que muda os dados. Cada função altera o estado recebido.
import { addDays, addMonths, dayInMonth, invoiceDue, monthOf, balance, round, uid } from './calc.js';

export function addExpense(st, { scope, value, desc, cat, date, who, card, parcels = 1 }) {
  const n = card ? Math.max(1, Math.min(48, Math.trunc(parcels) || 1)) : 1;
  const group = uid();
  const cents = Math.round(value * 100);
  for (let i = 0; i < n; i++) {
    const part = (Math.floor(cents / n) + (i < cents % n ? 1 : 0)) / 100;
    const e = { id: uid(), group, scope, type: 'gasto', value: part, desc: n > 1 ? `${desc} (${i + 1}/${n})` : desc, cat, date, who, card: !!card };
    if (card) { const c = st.settings[scope]; e.invoice = invoiceDue(date, c.closing, c.due, i); e.paid = false; }
    st.entries.push(e);
  }
}

const listOf = (st, kind) => (kind === 'receipt' ? st.receipts : st.bills);

/** repeat: todo mês sem fim. parcels: número fixo de parcelas mensais. */
export function addDue(st, kind, { scope, name, value, due, repeat, parcels = 1 }, today) {
  const list = listOf(st, kind);
  if (repeat) {
    const s = { id: uid(), kind, scope, name, value, day: Number(due.slice(8, 10)), generatedUntil: monthOf(due) };
    st.series.push(s);
    list.push({ id: uid(), seriesId: s.id, scope, name, value, due, paidOn: null });
    materialize(st, today);
    return;
  }
  const n = Math.max(1, Math.min(48, Math.trunc(parcels) || 1));
  const group = uid();
  for (let i = 0; i < n; i++) {
    const d = i === 0 ? due : dayInMonth(addMonths(monthOf(due), i), Number(due.slice(8, 10)));
    list.push({ id: uid(), group, scope, name: n > 1 ? `${name} (${i + 1}/${n})` : name, value, due: d, paidOn: null });
  }
}

/** Cria os próximos meses das contas que se repetem. Mês apagado não volta. */
export function materialize(st, today) {
  const limit = addMonths(monthOf(today), 5);
  let changed = false;
  st.series.forEach((s) => {
    while (s.generatedUntil < limit) {
      s.generatedUntil = addMonths(s.generatedUntil, 1);
      listOf(st, s.kind).push({ id: uid(), seriesId: s.id, scope: s.scope, name: s.name, value: s.value, due: dayInMonth(s.generatedUntil, s.day), paidOn: null });
      changed = true;
    }
  });
  return changed;
}

/** Para de repetir: apaga os meses futuros em aberto. */
export function stopSeries(st, seriesId, fromDue) {
  const s = st.series.find((x) => x.id === seriesId);
  if (!s) return;
  const keep = (x) => !(x.seriesId === seriesId && !x.paidOn && x.due >= fromDue);
  if (s.kind === 'receipt') st.receipts = st.receipts.filter(keep); else st.bills = st.bills.filter(keep);
  st.series = st.series.filter((x) => x.id !== seriesId);
}

export function settle(st, kind, id, date, who) {
  const item = listOf(st, kind).find((x) => x.id === id);
  if (!item || item.paidOn) return false;
  item.paidOn = date;
  st.entries.push({ id: uid(), scope: item.scope, type: kind === 'receipt' ? 'recebimento' : 'pagamento', value: item.value, desc: item.name, date, who, refId: item.id });
  return true;
}

export function unsettle(st, kind, id) {
  const item = listOf(st, kind).find((x) => x.id === id);
  if (!item) return;
  item.paidOn = null;
  st.entries = st.entries.filter((e) => e.refId !== id);
}

export function payInvoice(st, scope, due, date, who) {
  const items = st.entries.filter((e) => e.scope === scope && e.card && !e.paid && e.invoice === due);
  if (!items.length) return false;
  const id = uid();
  items.forEach((e) => { e.paid = true; e.paidBy = id; });
  st.entries.push({ id, scope, type: 'fatura', value: round(items.reduce((t, e) => t + e.value, 0)), desc: 'Fatura do cartão', date, who });
  return true;
}

export function setBalance(st, scope, value, date, who) {
  const diff = round(value - balance(st, scope));
  const first = !st.entries.some((e) => e.scope === scope && e.type === 'ajuste');
  if (diff !== 0 || first) st.entries.push({ id: uid(), scope, type: 'ajuste', value: diff, desc: first ? 'Saldo inicial' : 'Ajuste de saldo', date, who });
}

/** Retirada da empresa: sai da empresa e entra na Casa. */
export function transfer(st, value, date, who) {
  const pair = uid();
  st.entries.push({ id: uid(), pair, scope: 'mag', type: 'pagamento', value, desc: 'Retirada para casa', date, who });
  st.entries.push({ id: uid(), pair, scope: 'casa', type: 'entrada', value, desc: 'Retirada da empresa', date, who });
}

export function removeEntry(st, id) {
  const e = st.entries.find((x) => x.id === id);
  if (!e) return;
  if (e.refId) { unsettle(st, e.type === 'recebimento' ? 'receipt' : 'bill', e.refId); return; }
  if (e.type === 'fatura') st.entries.forEach((x) => { if (x.paidBy === id) { x.paid = false; delete x.paidBy; } });
  st.entries = st.entries.filter((x) => x.id !== id && !(e.pair && x.pair === e.pair) && !(e.group && x.group === e.group));
}

export function removeDue(st, kind, id) {
  const keep = (x) => x.id !== id;
  st.entries = st.entries.filter((e) => e.refId !== id);
  if (kind === 'receipt') st.receipts = st.receipts.filter(keep); else st.bills = st.bills.filter(keep);
}

export function addGoal(st, { name, target, deadline, monthly, initial }, today) {
  // Depois do dia 20, a primeira parcela fica para o mês seguinte.
  const start = Number(today.slice(8, 10)) > 20 ? monthOf(addDays(today, 15)) : monthOf(today);
  st.goals.push({ id: uid(), name, target: target || null, deadline: deadline || null, monthly: monthly || null, initial: initial || 0, start });
}

export function deposit(st, goalId, value, date, who) {
  const g = st.goals.find((x) => x.id === goalId);
  if (!g) return;
  st.entries.push({ id: uid(), scope: 'casa', type: 'aporte', goalId, value, desc: `Guardado: ${g.name}`, date, who });
}

/** Apaga a meta. O que foi guardado continua fora do saldo. */
export function removeGoal(st, id) { st.goals = st.goals.filter((g) => g.id !== id); }
