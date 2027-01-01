// Ajuda do app: respostas prontas, procuradas por palavras-chave. Não usa inteligência artificial.
import { plain } from './parse.js';

export const TOPICS = [
  { q: 'Como falar ou escrever um lançamento?', keys: ['voz', 'falar', 'microfone', 'comando', 'lancar', 'anotar', 'gasto', 'frase'],
    steps: ['Toque na bolinha amarela com o microfone, no canto de baixo à direita, e diga a frase.', 'O app mostra o que entendeu. Confira e toque em "Confirmar".', 'Se a voz falhar, escreva no campo "Frase" e toque em "Entender".'],
    say: ['Gastei 85 reais no mercado', 'Gastei 300 no cartão em 3 vezes', 'Conta de luz de 200 reais vence dia 10', 'Tenho a receber 2 mil do cliente Silva dia 20', 'Paguei a conta de luz', 'Recebemos 3 mil de salário', 'Vamos receber 2 mil dia 20/1', 'Meta de 150 reais por mês para o filho', 'Guardei 200 para a viagem', 'Meu saldo é 3 mil', 'Apagar o último lançamento'] },
  { q: 'Como corrigir um lançamento errado?', keys: ['corrigir', 'errado', 'errei', 'editar', 'arrumar', 'mudar', 'alterar', 'trocar'],
    steps: ['Toque na aba "Histórico".', 'Ache o lançamento e toque em "Corrigir ou excluir".', 'Mude o que estiver errado e toque em "Salvar correção".', 'Para uma conta ainda não paga, faça o mesmo na aba "Contas".'] },
  { q: 'Como excluir alguma coisa?', keys: ['excluir', 'apagar', 'remover', 'cancelar', 'deletar', 'botao'],
    steps: ['Abra a aba "Histórico": lá estão as metas, as contas em aberto e o que entrou e saiu.', 'Toque em "Corrigir ou excluir" no item e depois em "Excluir".', 'O mesmo botão também está nas abas "Contas" e "Metas".', 'Se o item repete todo mês, escolha "em diante (todos)" para parar de vez.', 'Acabou de salvar algo errado? Toque em "Desfazer" no aviso amarelo.'] },
  { q: 'Como desfazer um pagamento marcado por engano?', keys: ['desfazer', 'pagamento', 'paguei', 'engano', 'recebi'],
    steps: ['Vá em "Contas" e desça até "Já pagas e recebidas".', 'Toque em "Desfazer pagamento". A conta volta para a lista de abertas e o dinheiro volta ao saldo.'] },
  { q: 'Como lançar uma conta que vai vencer?', keys: ['conta', 'pagar', 'vencer', 'vencimento', 'boleto', 'prazo'],
    steps: ['Vá em "Contas" e toque em "+ Conta a pagar".', 'Preencha valor, nome e vencimento. Marque "Repete todo mês" se for fixa.', 'Toque em "Confirmar". Quando pagar, toque em "Já paguei".'] },
  { q: 'Como lançar dinheiro que entrou ou que vai entrar?', keys: ['receber', 'recebemos', 'recebi', 'cliente', 'recebimento', 'entrada', 'salario'],
    steps: ['Dinheiro que já entrou: diga "recebemos 3 mil". Ao confirmar, ele soma no saldo.', 'Dinheiro que vai entrar: diga "vamos receber 2 mil dia 20/1". Ele fica em "A receber", fora do saldo.', 'No dia, quando o dinheiro cair, vá em "Contas" e toque em "Já recebi". Aí ele soma no saldo.', 'O dinheiro entra na aba em que você está: Casa ou a empresa.'],
    say: ['Recebemos 3 mil de salário', 'Vamos receber 2 mil dia 20/1'] },
  { q: 'Como funcionam o cartão e as parcelas?', keys: ['cartao', 'fatura', 'parcela', 'credito'],
    steps: ['Ao lançar o gasto, marque "Foi no cartão de crédito" e o número de parcelas.', 'Em "Ajustes", informe o dia em que a fatura fecha e o do vencimento.', 'Quando pagar a fatura, vá em "Contas" e toque em "Paguei a fatura".'] },
  { q: 'Como criar uma meta e guardar dinheiro?', keys: ['meta', 'guardar', 'investir', 'investimento', 'filho', 'viagem', 'juntar', 'poupar', 'economizar'],
    steps: ['Vá em "Metas" e, em "Nova meta", escolha o nome.', 'Informe um valor fixo por mês, ou o total e o prazo.', 'Cada vez que guardar, informe o valor e toque em "Guardar".'] },
  { q: 'Como o app calcula quanto podemos gastar?', keys: ['quanto', 'posso gastar', 'disponivel', 'calculo', 'numero', 'previsao', 'sobra'],
    steps: ['Saldo de hoje, mais o que há a receber no período.', 'Menos contas a pagar, cartão, mercado e combustível previstos, reserva e metas.', 'O período vai até o fim do mês. Faltando menos de 10 dias, vai até o fim do mês seguinte.', 'No Início, o quadro "Como chegamos nesse número" mostra cada parte.'] },
  { q: 'Como informar o saldo, a reserva e o mercado do mês?', keys: ['saldo', 'reserva', 'mercado', 'ajustes', 'configurar', 'comecar'],
    steps: ['Vá em "Ajustes".', 'Preencha o saldo de hoje, a reserva e o gasto mensal com mercado e combustível.', 'Toque em "Salvar". A Casa e a empresa têm ajustes separados: escolha no alto.'] },
  { q: 'Como mudar os nomes e o da empresa?', keys: ['nome', 'empresa', 'pessoa', 'trocar nome'],
    steps: ['Vá em "Ajustes", no quadro "Quem usa".', 'Escreva os nomes, o nome da empresa e de quem é este celular.', 'Toque em "Salvar".'] },
  { q: 'O app avisa antes de uma conta vencer?', keys: ['lembrete', 'aviso', 'avisa', 'agenda', 'notificacao', 'alarme'],
    steps: ['O app mostra as cores e um alerta quando você o abre. Ele ainda não envia notificação sozinho.', 'Para ser avisado, vá em "Contas" e toque em "Lembrar na agenda". O Google Agenda avisa você.'] },
  { q: 'O que é o quadro de competência?', keys: ['competencia', 'falta pagar', 'saldo do mes', 'devemos', 'devendo'],
    steps: ['É o primeiro quadro do Início. Ele olha um mês só.', '"Falta pagar" são as contas e faturas desse mês que ainda não foram pagas.', '"Saldo do mês" é o que entra menos o que sai no mês.', 'Use "Mês anterior" e "Mês seguinte" para ver outros meses.'] },
  { q: 'Como agendar um pagamento?', keys: ['agendar', 'agendei', 'programar', 'futuro', 'pagamento', 'parcela da moto', 'moto'],
    steps: ['Diga o que é, o valor e o dia. O app entende que é uma conta a pagar.', 'Se tiver parcelas, diga "em 12 vezes": o valor é o de cada parcela.', 'Quando pagar, vá em "Contas" e toque em "Já paguei".'],
    say: ['Parcela da moto 700 reais dia 26 em 12 vezes', 'Vou pagar 200 do seguro do carro dia 10 de março'] },
  { q: 'Como funcionam as categorias e subcategorias?', keys: ['categoria', 'categorias', 'subcategoria', 'subpasta', 'pasta', 'tipo'],
    steps: ['Ao falar, o app escolhe sozinho. "Gastei 120 de internet" vira Moradia, subcategoria Internet.', 'Antes de confirmar, dá para trocar a categoria e a subcategoria.', 'Para mudar depois, vá em "Histórico" e toque em "Corrigir ou excluir".'],
    say: ['Gastei 120 reais de internet', 'Gastei 40 na padaria', 'Gastei 90 de gasolina'] },
  { q: 'O que é o DRE?', keys: ['dre', 'resultado', 'lucro', 'prejuizo', 'demonstrativo', 'relatorio financeiro'],
    steps: ['Toque na aba "Gráficos". O DRE é o primeiro quadro.', 'Ele mostra o que entrou no mês, o que saiu por categoria e subcategoria e o que sobrou.', 'Use "Mês anterior" para ver meses passados. A Casa e a empresa têm cada uma o seu.'] },
  { q: 'Onde estão os gráficos?', keys: ['grafico', 'graficos', 'dashboard', 'painel', 'relatorio'],
    steps: ['Toque na aba "Gráficos".', 'Escolha Casa ou a empresa no alto da tela.', 'Lá aparecem para onde vai o dinheiro, os gastos por categoria, o que entrou e saiu e as metas.'] },
  { q: 'O que significam as cores?', keys: ['cor', 'cores', 'vermelho', 'verde', 'amarelo', 'laranja', 'cinza'],
    steps: ['Verde: faltam mais de 10 dias.', 'Amarelo: faltam de 4 a 10 dias.', 'Laranja: vence hoje ou em até 3 dias.', 'Vermelho: vencida. Cinza: já paga.'] },
  { q: 'Como fazer uma cópia de segurança?', keys: ['copia', 'backup', 'seguranca', 'perder', 'perdi', 'restaurar', 'trocar de celular'],
    steps: ['Vá em "Ajustes" e toque em "Baixar cópia". Guarde o arquivo num lugar seguro.', 'Para recuperar, toque em "Restaurar uma cópia" e escolha o arquivo.', 'Sem entrar em "Os dois celulares", os dados ficam só neste aparelho.'] },
  { q: 'Os dois celulares mostram os mesmos dados?', keys: ['compartilhar', 'outro celular', 'dois celulares', 'sincronizar', 'juntos', 'esposa', 'marido', 'senha', 'entrar', 'ligar'],
    steps: ['Vá em "Ajustes". No quadro "Os dois celulares", entre com o seu e-mail e senha.', 'No outro celular, faça o mesmo com o e-mail e a senha da outra pessoa.', 'Sem internet, o app guarda o lançamento e envia depois.', 'Quem não administra consulta a empresa, mas só lança na Casa.'] }
];

/** Assuntos mais parecidos com a pergunta. */
export function searchHelp(text) {
  const t = ' ' + plain(text).replace(/[^a-z0-9]+/g, ' ') + ' ';
  return TOPICS.map((topic) => ({ topic, score: topic.keys.reduce((n, k) => n + (t.includes(' ' + k) ? (k.length > 5 ? 3 : 2) : 0), 0) }))
    .filter((x) => x.score > 0).sort((a, b) => b.score - a.score).slice(0, 3).map((x) => x.topic);
}
