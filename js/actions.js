// Tudo o que muda os dados. Cada função altera o estado recebido.
import { addDays, addMonths, dayInMonth, invoiceDue, monthOf, balance, round, uid } from './calc.js';

/** Categoria e subcategoria, só quando existem: campo vazio não é gravado. */
const kindOf = ({ cat, sub }) => (cat ? { cat, sub: sub || 'Outros' } : {});

export function addExpense(st, { scope, value, desc, cat, sub, date, who, card, parcels = 1 }) {
  const n = card ? Math.max(1, Math.min(48, Math.trunc(parcels) || 1)) : 1;
  const group = uid();
  const cents = Math.round(value * 100);
  for (let i = 0; i < n; i++) {
    const part = (Math.floor(cents / n) + (i < cents % n ? 1 : 0)) / 100;
    const e = { id: uid(), group, scope, type: 'gasto', value: part, desc: n > 1 ? `${desc} (${i + 1}/${n})` : desc, ...kindOf({ cat, sub }), date, who, card: !!card };
    if (card) { const c = st.settings[scope]; e.invoice = invoiceDue(date, c.closing, c.due, i); e.paid = false; }
    st.entries.push(e);
  }
}

/** Dinheiro que entrou sem estar previsto: soma no saldo. */
export function addIncome(st, { scope, value, desc, date, who }) {
  st.entries.push({ id: uid(), scope, type: 'entrada', value, desc, date, who });
}

const listOf = (st, kind) => (kind === 'receipt' ? st.receipts : st.bills);

/** repeat: todo mês sem fim. parcels: número fixo de parcelas mensais. */
export function addDue(st, kind, { scope, name, value, due, repeat, parcels = 1, cat, sub }, today) {
  const list = listOf(st, kind);
  const tag = kindOf({ cat, sub });
  if (repeat) {
    const s = { id: uid(), kind, scope, name, value, ...tag, day: Number(due.slice(8, 10)), generatedUntil: monthOf(due) };
    st.series.push(s);
    list.push({ id: uid(), seriesId: s.id, scope, name, value, ...tag, due, paidOn: null });
    materialize(st, today);
    return;
  }
  const n = Math.max(1, Math.min(120, Math.trunc(parcels) || 1));
  const group = uid();
  for (let i = 0; i < n; i++) {
    const d = i === 0 ? due : dayInMonth(addMonths(monthOf(due), i), Number(due.slice(8, 10)));
    list.push({ id: uid(), group, scope, name: n > 1 ? `${name} (${i + 1}/${n})` : name, value, ...tag, due: d, paidOn: null });
  }
}

/** Cria os próximos meses das contas que se repetem. Mês apagado não volta. */
export function materialize(st, today) {
  const limit = addMonths(monthOf(today), 5);
  let changed = false;
  st.series.forEach((s) => {
    while (s.generatedUntil < limit) {
      s.generatedUntil = addMonths(s.generatedUntil, 1);
      // Identificação fixa por mês: os dois celulares criam a mesma conta, e não duas.
      listOf(st, s.kind).push({ id: `${s.id}-${s.generatedUntil}`, seriesId: s.id, scope: s.scope, name: s.name, value: s.value, ...kindOf(s), due: dayInMonth(s.generatedUntil, s.day), paidOn: null });
      changed = true;
    }
  });
  return changed;
}

/**
 * Gasto (fora do cartão) ou entrada com data no futuro ainda não aconteceu:
 * vira conta a pagar ou valor a receber, e não mexe no saldo até ser confirmado.
 * O identificador é fixo para os dois celulares chegarem ao mesmo resultado.
 */
export function postpone(st, today) {
  const future = st.entries.filter((e) => e.date > today && ((e.type === 'gasto' && !e.card) || (e.type === 'entrada' && !e.pair)));
  future.forEach((e) => {
    const list = e.type === 'gasto' ? st.bills : st.receipts;
    list.push({ id: `ag-${e.id}`, scope: e.scope, name: e.desc, value: e.value, ...kindOf(e), due: e.date, paidOn: null });
  });
  if (future.length) st.entries = st.entries.filter((e) => !future.includes(e));
  return future.length > 0;
}

/** Arrumação ao abrir o app: cria os próximos meses e guarda o que é do futuro. */
export function tidy(st, today) {
  const moved = postpone(st, today);
  return materialize(st, today) || moved;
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
  st.entries.push({ id: uid(), scope: item.scope, type: kind === 'receipt' ? 'recebimento' : 'pagamento', value: item.value, desc: item.name, ...kindOf(item), date, who, refId: item.id });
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

/** Parcelas de uma mesma compra no cartão andam juntas. */
const purchase = (st, e) => st.entries.filter((x) => x.id === e.id || (e.group && x.group === e.group));

/** Devolve false se a compra já está numa fatura paga. */
export function removeEntry(st, id) {
  const e = st.entries.find((x) => x.id === id);
  if (!e) return false;
  if (e.refId) { unsettle(st, e.type === 'recebimento' ? 'receipt' : 'bill', e.refId); return true; }
  if (e.type === 'fatura') st.entries.forEach((x) => { if (x.paidBy === id) { x.paid = false; delete x.paidBy; } });
  const group = purchase(st, e);
  if (group.some((x) => x.paid)) return false;
  st.entries = st.entries.filter((x) => !group.includes(x) && !(e.pair && x.pair === e.pair));
  return true;
}

/** Refaz o gasto com os dados corrigidos. O valor é o total da compra. */
export function editExpense(st, id, data) {
  if (!removeEntry(st, id)) return false;
  addExpense(st, data);
  return true;
}

export const purchaseTotal = (st, e) => round(purchase(st, e).reduce((t, x) => t + x.value, 0));
export const purchaseParcels = (st, e) => purchase(st, e).length;

/** Corrige valor e data de um pagamento, recebimento, retirada ou dinheiro guardado. */
export function editMovement(st, id, { value, date }) {
  const e = st.entries.find((x) => x.id === id);
  if (!e) return;
  st.entries.filter((x) => x === e || (e.pair && x.pair === e.pair)).forEach((x) => { x.value = value; x.date = date; });
  if (e.refId) {
    const item = listOf(st, e.type === 'recebimento' ? 'receipt' : 'bill').find((x) => x.id === e.refId);
    if (item) { item.value = value; item.paidOn = date; }
  }
}

/** following: aplica nome, valor e dia também aos próximos meses em aberto. */
export function editDue(st, kind, id, { name, value, due, cat, sub }, following) {
  const tag = kindOf({ cat, sub });
  const list = listOf(st, kind);
  const item = list.find((x) => x.id === id);
  if (!item) return;
  const before = item.due;
  Object.assign(item, { name, value, due }, tag);
  st.entries.filter((e) => e.refId === id).forEach((e) => { Object.assign(e, { value, desc: name }, tag); });
  const series = following && st.series.find((s) => s.id === item.seriesId);
  if (!series) return;
  const day = Number(due.slice(8, 10));
  Object.assign(series, { name, value, day }, tag);
  list.filter((x) => x.seriesId === series.id && x !== item && !x.paidOn && x.due > before)
    .forEach((x) => Object.assign(x, { name, value, due: dayInMonth(monthOf(x.due), day) }, tag));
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

export function editGoal(st, id, { name, target, deadline, monthly, initial }) {
  const g = st.goals.find((x) => x.id === id);
  if (!g) return;
  Object.assign(g, { name, target: target || null, deadline: deadline || null, monthly: monthly || null, initial: initial || 0 });
  st.entries.filter((e) => e.goalId === id).forEach((e) => { e.desc = `Guardado: ${name}`; });
}

/** refund: a meta foi um engano, o dinheiro volta ao saldo. Sem refund, ele já foi usado. */
export function removeGoal(st, id, refund) {
  st.goals = st.goals.filter((g) => g.id !== id);
  if (refund) st.entries = st.entries.filter((e) => e.goalId !== id);
}
