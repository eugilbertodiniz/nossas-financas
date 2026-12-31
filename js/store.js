// Onde os dados ficam. Por enquanto, só neste aparelho.
// A ligação com o banco de dados online vai substituir load() e save().
import { emptyState } from './calc.js';

const KEY = 'financeiro.v1';
const ME = 'financeiro.eu';

const valid = (s) => s && s.version === 1 && s.settings && ['entries', 'bills', 'receipts', 'series', 'goals'].every((k) => Array.isArray(s[k]));

export function load() {
  const raw = localStorage.getItem(KEY);
  if (!raw) return emptyState();
  const data = JSON.parse(raw);
  if (!valid(data)) throw new Error('Os dados salvos estão em um formato desconhecido.');
  return data;
}

export const save = (state) => localStorage.setItem(KEY, JSON.stringify(state));
export const me = () => (localStorage.getItem(ME) === '1' ? 1 : 0);
export const setMe = (i) => localStorage.setItem(ME, String(i));

export function parseBackup(text) {
  const data = JSON.parse(text);
  if (!valid(data)) throw new Error('Este arquivo não é uma cópia deste app.');
  return data;
}
