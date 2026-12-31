// Entende frases simples em português, sem inteligência artificial paga.
import { addDays, addMonths, dayInMonth, daysBetween, daysInMonth, monthOf, toNumber } from './calc.js';

export const plain = (s) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

const NUM = '(\\d{1,3}(?:\\.\\d{3})+(?:,\\d{1,2})?|\\d+(?:[.,]\\d{1,2})?)';
const MONTHS = ['janeiro', 'fevereiro', 'marco', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];

const expandThousands = (s) => s.replace(/(?:(\d+)\s*)?\bmil\b(?:\s+e\s+(\d{1,3})\b(?!\s*centavos))?/g,
  (_, a, b) => String(Number(a || 1) * 1000 + Number(b || 0)));

function money(s) {
  const cents = s.match(/(\d+) reais e (\d{1,2}) centavos/);
  if (cents) return Number(cents[1]) + Number(cents[2]) / 100;
  const marked = s.match(new RegExp('r\\$\\s*' + NUM)) || s.match(new RegExp(NUM + '\\s*(?:reais|real|conto)'));
  if (marked) return toNumber(marked[1]);
  const all = s.match(new RegExp(NUM, 'g'));
  return all && all.length === 1 ? toNumber(all[0]) : NaN;
}

/** Devolve { date, rest } ou { error }. future: data sem mês/ano aponta para a frente. */
function findDate(s, today, future) {
  const word = s.match(/\b(depois de amanha|anteontem|ontem|hoje|amanha)\b/);
  const full = s.match(new RegExp('(?:\\bdia\\s+)?\\b(\\d{1,2})\\s*(?:/|\\bde\\s+)\\s*(' + MONTHS.join('|') + '|\\d{1,2}\\b)(?:\\s*(?:/|\\bde\\s+)\\s*(\\d{4}))?'));
  const only = s.match(/\bdia\s+(\d{1,2})\b/);
  const cut = (m) => s.replace(m[0], ' ');
  if (full) {
    const day = Number(full[1]);
    const month = isNaN(Number(full[2])) ? MONTHS.indexOf(full[2]) + 1 : Number(full[2]);
    let year = full[3] ? Number(full[3]) : Number(today.slice(0, 4));
    if (month < 1 || month > 12) return { error: 'Essa data não existe.' };
    let ym = `${year}-${String(month).padStart(2, '0')}`;
    if (day < 1 || day > daysInMonth(ym)) return { error: 'Essa data não existe. Confira o dia e o mês.' };
    let date = dayInMonth(ym, day);
    if (!full[3]) {
      const diff = daysBetween(today, date);
      if (future && diff < -60) date = dayInMonth(addMonths(ym, 12), day);
      if (!future && diff > 30) date = dayInMonth(addMonths(ym, -12), day);
    }
    return { date, rest: cut(full) };
  }
  if (only) {
    const day = Number(only[1]);
    if (day < 1 || day > 31) return { error: 'Essa data não existe.' };
    let ym = monthOf(today);
    if (future && dayInMonth(ym, day) < today) ym = addMonths(ym, 1);
    if (!future && dayInMonth(ym, day) > today) ym = addMonths(ym, -1);
    return { date: dayInMonth(ym, day), rest: cut(only) };
  }
  if (word) {
    const n = { anteontem: -2, ontem: -1, hoje: 0, amanha: 1, 'depois de amanha': 2 }[word[1]];
    return { date: addDays(today, n), rest: cut(word) };
  }
  return { date: null, rest: s };
}

const CAT_WORDS = [
  ['Mercado', /mercado|supermercado|feira|padaria|acougue|hortifruti/],
  ['Combustível', /combustivel|gasolina|\bposto\b|etanol|alcool|diesel|abasteci/],
  ['Farmácia', /farmacia|remedio/],
  ['Alimentação fora', /restaurante|lanche|pizza|ifood|almoco|jantar|cafe/],
  ['Moradia', /aluguel|condominio|\bluz\b|\bagua\b|internet|\bgas\b/],
  ['Transporte', /uber|onibus|estacionamento|pedagio|oficina|\b99\b/],
  ['Saúde', /medico|consulta|exame|dentista/],
  ['Lazer', /cinema|passeio|viagem|presente|show/]
];
const NAMES = [['agua', 'Conta de água'], ['luz', 'Conta de luz'], ['internet', 'Internet'], ['aluguel', 'Aluguel'], ['condominio', 'Condomínio'], ['telefone', 'Telefone'], ['celular', 'Celular'], ['escola', 'Escola'], ['contador', 'Contador'], ['imposto', 'Imposto']];

const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

export function parse(raw, today) {
  let s = expandThousands(plain(raw));
  if (/\bguardei\b|\binvesti\b|\bapliquei\b/.test(s)) return { error: 'Para guardar dinheiro numa meta, use o botão "Guardar" na aba Metas.' };

  let parcels = 1;
  const p = s.match(/\b(?:em\s+)?(\d{1,2})\s*(?:x\b|vezes|parcelas)/);
  if (p) { parcels = Number(p[1]); s = s.replace(p[0], ' '); }

  const isReceive = !/\brecebi\b/.test(s) && /\breceber\b|recebimento|vai (me )?pagar/.test(s);
  const isBill = !isReceive && /\bvenc|\ba pagar\b|tenho que pagar|preciso pagar/.test(s);
  const received = /\brecebi\b/.test(s);
  const future = isReceive || isBill;

  const found = findDate(s, today, future);
  if (found.error) return { error: found.error };
  const value = money(found.rest);
  const hasValue = value > 0;

  if (future) {
    if (!found.date) return { error: 'Diga o dia. Exemplo: "vence dia 22 de janeiro".' };
    if (!hasValue) return { error: 'Diga também o valor. Exemplo: "112 reais".' };
    let name;
    if (isReceive) {
      const c = s.match(/\b(?:do|da|cliente)\s+(?:cliente\s+)?(?!dia\b|de\b|vence)([a-z]{2,})/);
      name = c ? cap(c[1]) : 'Recebimento';
    } else {
      const hit = NAMES.find(([k]) => new RegExp('\\b' + k + '\\b').test(s));
      name = hit ? hit[1] : 'Conta';
    }
    return { kind: isReceive ? 'receipt' : 'bill', name, value, date: found.date, parcels, repeat: /todo mes|mensal/.test(s) };
  }

  const date = found.date || today;
  // "Paguei a conta de luz" e "recebi do cliente": o app procura o item em aberto.
  if (received) return { kind: 'received', value: hasValue ? value : null, date, text: s };
  const paid = /\bpaguei\b/.test(s);
  const hit = CAT_WORDS.find(([, re]) => re.test(s));
  if (!hasValue) {
    if (paid) return { kind: 'paid', value: null, date, text: s };
    return { error: 'Não entendi o valor. Diga um valor só. Exemplo: "gastei 85 reais no mercado".' };
  }
  return {
    kind: 'expense', value, date, parcels, paid, text: s,
    cat: hit ? hit[0] : 'Outros',
    card: /cartao|no credito/.test(s) || parcels > 1
  };
}

const STOP = new Set(['conta', 'de', 'da', 'do', 'das', 'dos', 'para', 'com', 'cliente', 'parcela', 'recebimento']);
/** Procura, entre os itens em aberto, o que a frase menciona. */
export function matchItem(list, text) {
  return list.find((item) => plain(item.name).split(/[^a-z0-9]+/)
    .some((w) => w.length >= 3 && !STOP.has(w) && new RegExp('\\b' + w + '\\b').test(text))) || null;
}
