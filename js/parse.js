// Entende frases simples em português, sem inteligência artificial paga.
import { addDays, addMonths, dayInMonth, daysBetween, daysInMonth, monthOf, toNumber } from './calc.js';
import { classify, label } from './cats.js';

export const plain = (s) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

const NUM = '(\\d{1,3}(?:\\.\\d{3})+(?:,\\d{1,2})?|\\d+(?:[.,]\\d{1,2})?)';
const MONTHS = ['janeiro', 'fevereiro', 'marco', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];

const expandThousands = (s) => s.replace(/(?:(\d+)\s*)?\bmil\b(?:\s+e\s+(\d{1,3})\b(?!\s*centavos))?/g,
  (_, a, b) => String(Number(a || 1) * 1000 + Number(b || 0)));

const UNITS = { um: 1, uma: 1, dois: 2, duas: 2, tres: 3, quatro: 4, cinco: 5, seis: 6, sete: 7, oito: 8, nove: 9, dez: 10, onze: 11, doze: 12, treze: 13, quatorze: 14, catorze: 14, quinze: 15, dezesseis: 16, dezessete: 17, dezoito: 18, dezenove: 19, vinte: 20, trinta: 30, quarenta: 40, cinquenta: 50, sessenta: 60, setenta: 70, oitenta: 80, noventa: 90, cem: 100, cento: 100, duzentos: 200, trezentos: 300, quatrocentos: 400, quinhentos: 500, seiscentos: 600, setecentos: 700, oitocentos: 800, novecentos: 900 };
const WORD = '(?:' + Object.keys(UNITS).join('|') + ')';
/** "cento e cinquenta reais" vira "150 reais". Só antes de "reais", para não confundir "um lanche". */
const spelled = (s) => s.replace(new RegExp(`\\b(${WORD}(?:\\s+e\\s+${WORD})*)(?=\\s+(?:reais|real|conto))`, 'g'),
  (m) => String(m.split(/\s+e\s+/).reduce((t, w) => t + UNITS[w], 0)));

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
  const full = s.match(new RegExp('(?:\\bdia\\s+)?\\b(\\d{1,2})\\s*(?:/|\\bde\\s+)\\s*(' + MONTHS.join('|') + '|\\d{1,2}\\b)(?:\\s*(?:/|\\bde\\s+)\\s*(\\d{4})\\b|/(\\d{2})\\b)?'));
  const only = s.match(/\bdia\s+(\d{1,2})\b/);
  const cut = (m) => s.replace(m[0], ' ');
  if (full) {
    const day = Number(full[1]);
    const month = isNaN(Number(full[2])) ? MONTHS.indexOf(full[2]) + 1 : Number(full[2]);
    const typed = full[3] || (full[4] && '20' + full[4]);
    let year = Number(typed || today.slice(0, 4));
    if (month < 1 || month > 12) return { error: 'Essa data não existe.' };
    let ym = `${year}-${String(month).padStart(2, '0')}`;
    if (day < 1 || day > daysInMonth(ym)) return { error: 'Essa data não existe. Confira o dia e o mês.' };
    let date = dayInMonth(ym, day);
    if (!typed) {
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

const NAMES = [['agua', 'Conta de água'], ['luz', 'Conta de luz'], ['internet', 'Internet'], ['aluguel', 'Aluguel'], ['condominio', 'Condomínio'], ['telefone', 'Telefone'], ['celular', 'Celular'], ['escola', 'Escola'], ['contador', 'Contador'], ['imposto', 'Imposto']];

const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

// Dinheiro entrando. Contas ("vence", "boleto", "conta de luz") ficam de fora.
const BILL_WORDS = /\bvenc|\ba pagar\b|boleto|fatura|\bconta de\b/;
const WILL_RECEIVE = /\breceber(emos|ei|a|ao)?\b|recebimento|(?<!a gente )\b(vai|vao) (me |nos )?pagar\b|\b(vai|vao) (entrar|cair)\b|\b(vamos|vou|vai) ganhar\b|\b(entra|cai) (no )?dia\b/;
const GOT = /\b(recebi|recebemos|recebeu|receberam|recebo|recebe|ganhei|ganhamos|ganhou|entrou|entraram|caiu|cairam)\b|\b(me|nos) (pagou|pagaram)\b|\bpagou a gente\b/;
// Gasto que ainda vai acontecer vira conta a pagar.
const DUE_WORDS = /\bvenc|\ba pagar\b|tenho que pagar|preciso pagar/;
const SCHEDULE = /\b(vou|vamos|vai|iremos) pagar\b|\bagend|\bprogramar?\b|lembr\w* de pagar|todo mes|todo dia \d|todos os meses|mensal|cada mes|\bprestacao\b|\bparcela\b|\bboleto\b/;
const ALREADY = /\b(gastei|gastamos|gastou|paguei|pagou|comprei|compramos|comprou|abasteci|abastecemos|ontem|anteontem)\b/;
const SOURCES = [['salario', 'Salário'], ['aluguel', 'Aluguel'], ['comissao', 'Comissão'], ['pro[- ]?labore', 'Pró-labore']];
function incomeName(s) {
  const hit = SOURCES.find(([k]) => new RegExp('\\b' + k + '\\b').test(s));
  if (hit) return hit[1];
  const c = s.match(/\b(?:do|da|cliente)\s+(?:cliente\s+)?(?!(?:dia|de|vence|mes|valor|conta|nosso|nossa|meu|minha|saldo)\b)([a-z]{2,})/);
  return c ? cap(c[1]) : 'Recebimento';
}

export function parse(raw, today, scope = 'casa') {
  let s = expandThousands(spelled(plain(raw))).trim();
  if (/^(como|onde|o que|por que|para que|posso|da para|consigo|ajuda|me ajud|me explic|explic|quero saber)/.test(s) || s.endsWith('?')) return { kind: 'help', text: s };
  if (/\b(apag(ar|a|ue)|exclu(ir|i|a)|cancel(ar|a|e)|desfaz(er)?|desfaca|remov(er|e|a)|corrig(ir|e)|corrija|errei)\b/.test(s)) {
    return { kind: 'delete', text: s, target: /\bmeta\b/.test(s) ? 'goal' : /\bconta\b|boleto|receb/.test(s) ? 'due' : 'entry' };
  }
  const aboutBill = BILL_WORDS.test(s);
  const willReceive = !aboutBill && WILL_RECEIVE.test(s);
  const got = !aboutBill && !willReceive && GOT.test(s);
  // "Recebemos 3 mil, entra no saldo" é dinheiro que entrou, não um saldo novo.
  if ((/\bsaldo\b/.test(s) && !willReceive && !got) || /^(a )?(minha |nossa )?reserva\b/.test(s)) {
    const value = money(s);
    if (!(value >= 0)) return { error: 'Diga o valor. Exemplo: "meu saldo é 3.000 reais".' };
    return { kind: /\bsaldo\b/.test(s) ? 'balance' : 'reserve', value };
  }
  if (/\bmetas?\b|\bguard(ar|ei|amos|a|e)\b|\binvest(i|ir|imos|e)\b|\bapliqu|\bjuntar\b|\beconomiz|\bpoup(ar|ei)\b/.test(s)) return parseGoal(s, today);

  let parcels = 1;
  const p = s.match(/\b(?:em\s+)?(\d{1,3})\s*(?:x\b|vezes|parcelas)/);
  if (p) { parcels = Number(p[1]); s = s.replace(p[0], ' '); }

  // "Recebemos" serve para ontem e para o dia 20: quem decide é a data.
  const later = got && /\breceb(o|e|emos|em)\b/.test(s) && findDate(s, today, true).date > today;
  const isReceive = willReceive || later;
  const received = got && !later;
  const isBill = !isReceive && (DUE_WORDS.test(s) || (!received && !ALREADY.test(s) && !/cartao|no credito/.test(s)
    && (SCHEDULE.test(s) || findDate(s, today, true).date > today)));
  const future = isReceive || isBill;

  const found = findDate(s, today, future);
  if (found.error) return { error: found.error };
  const value = money(found.rest);
  const hasValue = value > 0;

  if (future) {
    if (!found.date) return { error: isReceive ? 'Diga o dia. Exemplo: "vamos receber 2 mil dia 20 de janeiro".' : 'Diga o dia. Exemplo: "vence dia 22 de janeiro".' };
    if (!hasValue) return { error: 'Diga também o valor. Exemplo: "112 reais".' };
    const out = { kind: isReceive ? 'receipt' : 'bill', name: isReceive ? incomeName(s) : '', value, date: found.date, parcels, repeat: /todo mes|todo dia \d|todos os meses|mensal|cada mes/.test(s) };
    if (!isReceive) {
      const { cat, sub } = classify(found.rest, scope);
      const hit = NAMES.find(([k]) => new RegExp('\\b' + k + '\\b').test(s));
      Object.assign(out, { cat, sub, name: hit && cat !== 'Moto' && cat !== 'Carro' ? hit[1] : cat === 'Outros' ? 'Conta' : label(cat, sub) });
    }
    return out;
  }

  const date = found.date || today;
  // "Paguei a conta de luz" e "recebi do cliente": o app procura o item em aberto.
  if (received) return { kind: 'received', name: incomeName(s), value: hasValue ? value : null, date, text: s };
  const paid = /\bpaguei\b/.test(s);
  if (!hasValue) {
    if (paid) return { kind: 'paid', value: null, date, text: s };
    return { error: 'Não entendi o valor. Diga um valor só. Exemplo: "gastei 85 reais no mercado".' };
  }
  return {
    kind: 'expense', value, date, parcels, paid, text: s,
    ...classify(found.rest, scope),
    card: /cartao|no credito/.test(s) || parcels > 1
  };
}

const GOAL_NAMES = [[/filh|bebe|crianca/, 'Nosso filho'], [/viagem|viajar/, 'Viagem'], [/casa|imovel|apartamento/, 'Outra casa'], [/\bacoes\b|\bacao\b|bolsa/, 'Ações'], [/carro|veiculo/, 'Carro'], [/emergencia/, 'Emergência'], [/casamento/, 'Casamento']];

function goalDeadline(s, today) {
  const span = s.match(/\b(daqui(?: a)?|em|durante|por)\s+(\d{1,2})\s+(anos?|meses|mes)\b/);
  if (span) {
    const months = Number(span[2]) * (span[3].startsWith('ano') ? 12 : 1);
    // "durante 2 anos" e "por 2 anos": guardar o valor todo mês por esse tempo.
    return { deadline: addMonths(monthOf(today), months), months, during: /durante|por/.test(span[1]), rest: s.replace(span[0], ' ') };
  }
  const until = s.match(new RegExp('\\bate\\s+(?:o fim de\\s+)?(' + MONTHS.join('|') + ')?(?:\\s*(?:de\\s+)?(\\d{4}))?'));
  if (until && (until[1] || until[2])) {
    const month = until[1] ? MONTHS.indexOf(until[1]) + 1 : 12;
    let ym = `${until[2] || today.slice(0, 4)}-${String(month).padStart(2, '0')}`;
    if (!until[2] && ym < monthOf(today)) ym = addMonths(ym, 12);
    return { deadline: ym, rest: s.replace(until[0], ' ') };
  }
  return { deadline: '', rest: s };
}

function parseGoal(s, today) {
  const { deadline, months, during, rest } = goalDeadline(s, today);
  const value = money(rest);
  const known = GOAL_NAMES.find(([re]) => re.test(rest));
  let name = known ? known[1] : '';
  if (!name) {
    const m = rest.match(/\b(?:meta|para|pra)\s+(?:(?:de|do|da|para|pra|o|a|nosso|nossa)\s+)*(?!r\$|\d|de\b|reais)([a-z]{3,})/);
    if (m) name = cap(m[1]);
  }
  const mode = /guardei|\binvesti\b|apliquei|poupei|economizei|guardamos/.test(s) ? 'deposit'
    : during || /por mes|todo mes|mensal|cada mes/.test(s) ? 'monthly'
      : deadline || /juntar|total|alvo/.test(s) || value >= 3000 ? 'target' : 'monthly';
  return { kind: 'goal', name, value: value > 0 ? value : null, mode, deadline, months: months || null };
}

const STOP = new Set(['conta', 'de', 'da', 'do', 'das', 'dos', 'para', 'com', 'cliente', 'parcela', 'recebimento']);
/** Procura, entre os itens em aberto, o que a frase menciona. */
export function matchItem(list, text) {
  return list.find((item) => plain(item.name).split(/[^a-z0-9]+/)
    .some((w) => w.length >= 3 && !STOP.has(w) && new RegExp('\\b' + w + '\\b').test(text))) || null;
}
