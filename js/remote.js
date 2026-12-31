// Conversa com o banco (Supabase). A senha não é guardada, só a autorização que o banco devolve.
import { SUPABASE_URL, SUPABASE_KEY } from './config.js';

const SESSION = 'financeiro.sessao';
export const session = () => JSON.parse(localStorage.getItem(SESSION) || 'null');
export const signOut = () => localStorage.removeItem(SESSION);
const keep = (s) => localStorage.setItem(SESSION, JSON.stringify(s));

async function call(path, { method = 'GET', body, token, prefer } = {}) {
  const headers = { apikey: SUPABASE_KEY, 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  if (prefer) headers.Prefer = prefer;
  const res = await fetch(SUPABASE_URL + path, { method, headers, body: body && JSON.stringify(body), cache: 'no-store' });
  const text = await res.text();
  const data = text ? JSON.parse(text) : null;
  if (!res.ok) throw Object.assign(new Error(data?.error_description || data?.msg || data?.message || `Erro ${res.status}`), { status: res.status });
  return data;
}

async function auth(grant, body) {
  const d = await call(`/auth/v1/token?grant_type=${grant}`, { method: 'POST', body });
  return { token: d.access_token, refresh: d.refresh_token, until: Date.now() + d.expires_in * 1000, email: d.user.email };
}

export async function signIn(email, password) {
  const s = await auth('password', { email, password });
  const [me] = await call('/rest/v1/membros?select=papel', { token: s.token });
  if (!me) throw new Error('Este e-mail ainda não tem acesso.');
  keep({ ...s, role: me.papel });
}

async function token() {
  let s = session();
  if (!s) throw Object.assign(new Error('Entre de novo.'), { status: 401 });
  if (s.until - 60000 < Date.now()) {
    try {
      s = { ...s, ...(await auth('refresh_token', { refresh_token: s.refresh })) };
      keep(s);
    } catch (e) {
      if (e.status >= 400 && e.status < 500) { signOut(); e.status = 401; }
      throw e;
    }
  }
  return s.token;
}

export const api = {
  async push(records, { keepExisting }) {
    const body = records.map(({ id, kind, scope, data, deleted }) => ({ id, kind, scope, data, deleted: !!deleted }));
    await call('/rest/v1/registros?on_conflict=id', { method: 'POST', body, token: await token(), prefer: `resolution=${keepExisting ? 'ignore' : 'merge'}-duplicates,return=minimal` });
  },
  async pull(since) {
    // Dois minutos de folga para não perder gravações feitas ao mesmo tempo.
    const filter = since ? `&updated_at=gt.${encodeURIComponent(new Date(Date.parse(since) - 120000).toISOString())}` : '';
    const rows = [];
    for (;;) {
      const page = await call(`/rest/v1/registros?select=*&order=updated_at,id&limit=1000&offset=${rows.length}${filter}`, { token: await token() });
      rows.push(...page);
      if (page.length < 1000) return rows;
    }
  }
};
