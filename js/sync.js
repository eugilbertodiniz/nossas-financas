// Juntar os dados deste aparelho com os do banco. Sem tela e sem rede, para poder testar.
// Cada item é um registro próprio: um celular não apaga o que o outro lançou.
import { emptyState } from './calc.js';

const LISTS = ['entries', 'bills', 'receipts', 'series', 'goals'];

/** Texto igual para conteúdo igual, seja qual for a ordem das chaves. */
export const canon = (v) => (v === undefined || v === null ? null : JSON.stringify(v, (_, x) => (x && typeof x === 'object' && !Array.isArray(x)
  ? Object.fromEntries(Object.keys(x).sort().map((k) => [k, x[k]])) : x)));

export function toRecords(st) {
  const map = new Map();
  const add = (id, kind, scope, data) => map.set(id, { id, kind, scope, data });
  for (const kind of LISTS) for (const item of st[kind]) add(item.id, kind, item.scope || 'casa', item);
  const { people, company, casa, mag } = st.settings;
  add('settings:people', 'settings', 'casa', { people, company });
  add('settings:casa', 'settings', 'casa', casa);
  add('settings:mag', 'settings', 'mag', mag);
  return map;
}

/** Quem não é dono só grava na Casa. */
const can = (role, scope) => role === 'dono' || scope === 'casa';
const mark = (r) => (r.deleted ? null : { c: canon(r.data), kind: r.kind, scope: r.scope });

/**
 * O que falta enviar. shadow guarda como cada registro estava no banco na última vez.
 * fresh: nunca visto no banco. changed: alterado ou apagado aqui.
 */
export function changes(st, shadow, role) {
  const now = toRecords(st);
  const standard = toRecords(emptyState());
  const fresh = [];
  const changed = [];
  for (const r of now.values()) {
    if (!can(role, r.scope)) continue;
    if (shadow[r.id] === undefined) {
      // Ajuste que ninguém preencheu não é enviado.
      if (r.kind !== 'settings' || canon(r.data) !== canon(standard.get(r.id).data)) fresh.push(r);
    } else if (shadow[r.id]?.c !== canon(r.data)) changed.push(r);
  }
  for (const [id, old] of Object.entries(shadow)) {
    if (old && !now.has(id) && can(role, old.scope)) changed.push({ id, kind: old.kind, scope: old.scope, data: JSON.parse(old.c), deleted: true }); // guarda o conteúdo, para recuperar um engano
  }
  return { fresh, changed };
}

function put(st, { id, kind, data, deleted }) {
  if (kind === 'settings') {
    if (deleted) return;
    if (id === 'settings:people') Object.assign(st.settings, data);
    else st.settings[id.split(':')[1]] = data;
    return;
  }
  const i = st[kind].findIndex((x) => x.id === id);
  if (deleted) { if (i >= 0) st[kind].splice(i, 1); }
  else if (i >= 0) st[kind][i] = data;
  else st[kind].push(data);
}

/** Traz o que veio do banco, sem passar por cima do que mudou aqui e ainda não foi enviado. */
export function apply(st, rows, shadow, role) {
  const now = toRecords(st);
  let touched = false;
  for (const row of rows) {
    const local = canon(now.get(row.id)?.data);
    const unsent = can(role, row.scope) && local !== (shadow[row.id]?.c ?? null)
      && !(row.kind === 'settings' && shadow[row.id] === undefined);
    if (unsent) continue;
    if (local !== (row.deleted ? null : canon(row.data))) { put(st, row); touched = true; }
    shadow[row.id] = mark(row);
  }
  return touched;
}

/** meta = { cursor, shadow }. Devolve true se os dados deste aparelho mudaram. */
export async function syncOnce({ api, load, save, meta, role }) {
  let touched = false;
  if (!meta.cursor) {
    // Saldo digitado num aparelho antes de ligá-lo não pode somar com o que já está no banco.
    const rows = await api.pull('');
    if (rows.some((r) => r.kind === 'entries' && !r.deleted)) {
      const known = new Set(rows.map((r) => r.id));
      const st = load();
      const kept = st.entries.filter((e) => e.type !== 'ajuste' || known.has(e.id));
      if (kept.length !== st.entries.length) { st.entries = kept; save(st); touched = true; }
    }
  }
  const { fresh, changed } = changes(load(), meta.shadow, role);
  for (const [list, keepExisting] of [[fresh, true], [changed, false]]) {
    if (!list.length) continue;
    await api.push(list, { keepExisting });
    list.forEach((r) => { meta.shadow[r.id] = mark(r); });
  }
  const rows = await api.pull(meta.cursor);
  const st = load();
  if (apply(st, rows, meta.shadow, role)) { save(st); touched = true; }
  for (const r of rows) if (r.updated_at > meta.cursor) meta.cursor = r.updated_at;
  return touched;
}
