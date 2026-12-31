// Categorias, subcategorias e as palavras que levam a cada uma. Sem inteligência artificial.
// "Mercado" e "Combustível" mantêm o nome: o previsto do mês depende deles.

export const TREE = {
  casa: {
    'Moradia': ['Aluguel', 'Condomínio', 'Energia', 'Água', 'Internet', 'Telefone', 'Gás', 'IPTU', 'Diarista', 'Manutenção e reforma', 'Móveis e eletrodomésticos', 'Outros'],
    'Mercado': ['Compras do mês', 'Padaria', 'Açougue', 'Feira e hortifruti', 'Bebidas', 'Limpeza e higiene', 'Outros'],
    'Combustível': ['Gasolina', 'Etanol', 'Diesel', 'GNV', 'Outros'],
    'Transporte': ['Aplicativo e táxi', 'Ônibus e metrô', 'Estacionamento', 'Pedágio', 'Oficina', 'Lavagem', 'Seguro e IPVA', 'Prestação do veículo', 'Outros'],
    'Alimentação fora': ['Restaurante', 'Lanche', 'Delivery', 'Café', 'Outros'],
    'Saúde': ['Consulta', 'Exames', 'Dentista', 'Plano de saúde', 'Terapia', 'Outros'],
    'Farmácia': ['Remédios', 'Outros'],
    'Cuidados pessoais': ['Salão e barbearia', 'Cosméticos', 'Academia', 'Outros'],
    'Vestuário': ['Roupas', 'Calçados', 'Acessórios', 'Outros'],
    'Educação': ['Escola', 'Faculdade', 'Cursos', 'Livros e material', 'Outros'],
    'Lazer': ['Cinema e shows', 'Passeios', 'Viagem', 'Assinaturas', 'Presentes', 'Outros'],
    'Filhos': ['Enxoval e fraldas', 'Brinquedos', 'Outros'],
    'Pets': ['Ração', 'Veterinário', 'Banho e tosa', 'Outros'],
    'Impostos e taxas': ['Impostos', 'Tarifas bancárias', 'Juros e multas', 'Cartório', 'Outros'],
    'Dívidas': ['Empréstimo', 'Financiamento', 'Outros'],
    'Doações': ['Dízimo e ofertas', 'Outros'],
    'Outros': ['Outros']
  },
  mag: {
    'Impostos': ['Simples Nacional (DAS)', 'ISS', 'INSS e FGTS', 'Outros impostos'],
    'Taxas e órgãos': ['GRU do INPI', 'Cartório', 'Outras taxas'],
    'Pessoal': ['Salários', 'Pró-labore', 'Comissões', 'Benefícios', 'Freelancers', 'Treinamento', 'Outros'],
    'Escritório': ['Aluguel', 'Condomínio', 'Energia', 'Água', 'Internet', 'Telefone', 'Material de escritório', 'Limpeza', 'Manutenção', 'Móveis', 'Outros'],
    'Marketing': ['Anúncios', 'Design e mídia', 'Eventos', 'Brindes', 'Outros'],
    'Sistemas': ['Software e assinaturas', 'Site e domínio', 'Equipamentos', 'Outros'],
    'Serviços': ['Contador', 'Advogado', 'Consultoria', 'Correios e entregas', 'Outros'],
    'Financeiro': ['Tarifas bancárias', 'Juros e multas', 'Empréstimos', 'Outros'],
    'Transporte': ['Aplicativo e táxi', 'Ônibus e metrô', 'Estacionamento', 'Pedágio', 'Oficina', 'Outros'],
    'Combustível': ['Gasolina', 'Etanol', 'Diesel', 'GNV', 'Outros'],
    'Alimentação fora': ['Restaurante', 'Lanche', 'Delivery', 'Café', 'Outros'],
    'Mercado': ['Copa e limpeza', 'Outros'],
    'Outros': ['Outros']
  }
};

const office = (sub) => [['Moradia', sub], ['Escritório', sub]];

// A primeira regra que combina vence, por isso as mais específicas vêm antes.
// Cada regra: [palavras, destino na Casa, destino na empresa]; null = não vale naquele lado.
const RULES = [
  [/plano de saude|convenio/, ['Saúde', 'Plano de saúde'], ['Pessoal', 'Benefícios']],
  [/\bgru\b|\binpi\b/, ['Impostos e taxas', 'Outros'], ['Taxas e órgãos', 'GRU do INPI']],
  [/cartorio/, ['Impostos e taxas', 'Cartório'], ['Taxas e órgãos', 'Cartório']],
  [/contador|contabilidade/, null, ['Serviços', 'Contador']],
  [/advogad|honorario/, null, ['Serviços', 'Advogado']],
  [/consultoria|correspondente/, null, ['Serviços', 'Consultoria']],
  [/simples nacional|\b[od]o das\b|imposto das\b/, ['Impostos e taxas', 'Impostos'], ['Impostos', 'Simples Nacional (DAS)']],
  [/\biss\b/, ['Impostos e taxas', 'Impostos'], ['Impostos', 'ISS']],
  [/\binss\b|\bfgts\b/, ['Impostos e taxas', 'Impostos'], ['Impostos', 'INSS e FGTS']],
  [/\biptu\b/, ['Moradia', 'IPTU'], ['Impostos', 'Outros impostos']],
  [/\bipva\b|seguro (do|da) (carro|moto)|licenciamento/, ['Transporte', 'Seguro e IPVA'], ['Impostos', 'Outros impostos']],
  [/(parcela|prestacao|financiamento) (do|da) (carro|moto)/, ['Transporte', 'Prestação do veículo'], ['Financeiro', 'Empréstimos']],
  [/racao/, ['Pets', 'Ração'], null],
  [/veterinari/, ['Pets', 'Veterinário'], null],
  [/banho e tosa/, ['Pets', 'Banho e tosa'], null],
  [/pet ?shop|cachorro|\bgat[oa]\b/, ['Pets', 'Outros'], null],
  [/diarista|faxin|empregada/, ['Moradia', 'Diarista'], ['Escritório', 'Limpeza']],
  [/padaria|\bpao\b/, ['Mercado', 'Padaria'], ['Mercado', 'Copa e limpeza']],
  [/acougue|\bcarne\b/, ['Mercado', 'Açougue'], ['Mercado', 'Outros']],
  [/hortifruti|verdura|fruta|sacolao|(?<!(segunda|terca|quarta|quinta|sexta)[- ])\bfeira\b/, ['Mercado', 'Feira e hortifruti'], ['Mercado', 'Outros']],
  [/limpeza|detergente|sabao/, ['Mercado', 'Limpeza e higiene'], ['Escritório', 'Limpeza']],
  [/\bbebidas?\b|cerveja|refrigerante/, ['Mercado', 'Bebidas'], ['Mercado', 'Copa e limpeza']],
  [/mercado/, ['Mercado', 'Compras do mês'], ['Mercado', 'Copa e limpeza']],
  [/gasolina/, ['Combustível', 'Gasolina'], ['Combustível', 'Gasolina']],
  [/etanol|\balcool\b/, ['Combustível', 'Etanol'], ['Combustível', 'Etanol']],
  [/diesel/, ['Combustível', 'Diesel'], ['Combustível', 'Diesel']],
  [/\bgnv\b/, ['Combustível', 'GNV'], ['Combustível', 'GNV']],
  [/combustivel|\bposto\b|abasteci/, ['Combustível', 'Outros'], ['Combustível', 'Outros']],
  [/farmacia|remedio|medicamento/, ['Farmácia', 'Remédios'], ['Outros', 'Outros']],
  [/dentista/, ['Saúde', 'Dentista'], null],
  [/exame|laboratorio|ultrassom/, ['Saúde', 'Exames'], null],
  [/terapia|psicolog/, ['Saúde', 'Terapia'], null],
  [/medico|\bconsultas?\b|pre[- ]natal/, ['Saúde', 'Consulta'], null],
  [/salao|barbe|cabelo|manicure|\bunhas?\b/, ['Cuidados pessoais', 'Salão e barbearia'], null],
  [/academia|crossfit|pilates/, ['Cuidados pessoais', 'Academia'], null],
  [/perfume|cosmetico|maquiagem/, ['Cuidados pessoais', 'Cosméticos'], null],
  [/sapato|\btenis\b|sandalia|calcado/, ['Vestuário', 'Calçados'], null],
  [/roupa|camis(a|eta)|\bcalca\b|vestido|blusa|bermuda/, ['Vestuário', 'Roupas'], null],
  [/relogio|oculos|\bbolsa\b/, ['Vestuário', 'Acessórios'], null],
  [/enxoval|fralda/, ['Filhos', 'Enxoval e fraldas'], null],
  [/brinquedo/, ['Filhos', 'Brinquedos'], null],
  [/material de escritorio|papelaria|toner|impressora/, ['Educação', 'Livros e material'], ['Escritório', 'Material de escritório']],
  [/faculdade|universidade/, ['Educação', 'Faculdade'], ['Pessoal', 'Treinamento']],
  [/escola|colegio/, ['Educação', 'Escola'], null],
  [/\bcursos?\b|treinamento/, ['Educação', 'Cursos'], ['Pessoal', 'Treinamento']],
  [/\blivros?\b|caderno/, ['Educação', 'Livros e material'], ['Escritório', 'Material de escritório']],
  [/anuncio|trafego|google ads|marketing|publicidade|impulsion/, null, ['Marketing', 'Anúncios']],
  [/design|\barte\b|edicao de video/, null, ['Marketing', 'Design e mídia']],
  [/brinde/, ['Lazer', 'Presentes'], ['Marketing', 'Brindes']],
  [/\bevento/, ['Lazer', 'Passeios'], ['Marketing', 'Eventos']],
  [/netflix|spotify|streaming|prime video|disney|youtube|assinatura|software|sistema|licenca/, ['Lazer', 'Assinaturas'], ['Sistemas', 'Software e assinaturas']],
  [/dominio|\bsite\b|hospedagem de site/, ['Lazer', 'Assinaturas'], ['Sistemas', 'Site e domínio']],
  [/computador|notebook|monitor/, ['Moradia', 'Móveis e eletrodomésticos'], ['Sistemas', 'Equipamentos']],
  [/pro[- ]?labore/, null, ['Pessoal', 'Pró-labore']],
  [/comissao/, null, ['Pessoal', 'Comissões']],
  [/freela/, null, ['Pessoal', 'Freelancers']],
  [/vale[- ](transporte|refeicao|alimentacao)|beneficio/, null, ['Pessoal', 'Benefícios']],
  [/salario|funcionari|folha de pagamento/, null, ['Pessoal', 'Salários']],
  [/emprestimo/, ['Dívidas', 'Empréstimo'], ['Financeiro', 'Empréstimos']],
  [/financiamento/, ['Dívidas', 'Financiamento'], ['Financeiro', 'Empréstimos']],
  [/\bjuros\b|\bmulta\b/, ['Impostos e taxas', 'Juros e multas'], ['Financeiro', 'Juros e multas']],
  [/tarifa|anuidade|taxa (do|de) (banco|conta|cartao)/, ['Impostos e taxas', 'Tarifas bancárias'], ['Financeiro', 'Tarifas bancárias']],
  [/dizimo|doacao|doei|igreja/, ['Doações', 'Dízimo e ofertas'], ['Outros', 'Outros']],
  [/imposto/, ['Impostos e taxas', 'Impostos'], ['Impostos', 'Outros impostos']],
  [/\btaxas?\b/, ['Impostos e taxas', 'Outros'], ['Taxas e órgãos', 'Outras taxas']],
  [/aluguel/, ...office('Aluguel')],
  [/condominio/, ...office('Condomínio')],
  [/\bluz\b|energia|eletricidade/, ...office('Energia')],
  [/\bagua\b/, ...office('Água')],
  [/internet|wi[- ]?fi|banda larga/, ...office('Internet')],
  [/telefone|celular|recarga|\bchip\b/, ...office('Telefone')],
  [/\bgas\b/, ['Moradia', 'Gás'], ['Escritório', 'Outros']],
  [/uber|\btaxi\b|\b(de|no|pelo|um) 99\b(?! (reais|real|conto))/, ['Transporte', 'Aplicativo e táxi'], ['Transporte', 'Aplicativo e táxi']],
  [/onibus|\bmetro\b/, ['Transporte', 'Ônibus e metrô'], ['Transporte', 'Ônibus e metrô']],
  [/estacionamento/, ['Transporte', 'Estacionamento'], ['Transporte', 'Estacionamento']],
  [/pedagio/, ['Transporte', 'Pedágio'], ['Transporte', 'Pedágio']],
  [/oficina|mecanico|pneu|troca de oleo/, ['Transporte', 'Oficina'], ['Transporte', 'Oficina']],
  [/lava[- ]?(jato|rapido)|lavagem/, ['Transporte', 'Lavagem'], ['Transporte', 'Outros']],
  [/correios|motoboy|\bfrete\b/, ['Outros', 'Outros'], ['Serviços', 'Correios e entregas']],
  [/encanador|eletricista|pintor|reforma|conserto|manutencao|\bobra\b/, ['Moradia', 'Manutenção e reforma'], ['Escritório', 'Manutenção']],
  [/\bmove(l|is)\b|sofa|geladeira|fogao|televisao|maquina de lavar|eletrodomestico/, ['Moradia', 'Móveis e eletrodomésticos'], ['Escritório', 'Móveis']],
  [/delivery|ifood/, ['Alimentação fora', 'Delivery'], ['Alimentação fora', 'Delivery']],
  [/restaurante|almoco|jantar/, ['Alimentação fora', 'Restaurante'], ['Alimentação fora', 'Restaurante']],
  [/lanche|pizza|hamburguer|sorvete|\bacai\b/, ['Alimentação fora', 'Lanche'], ['Alimentação fora', 'Lanche']],
  [/\bcafe\b/, ['Alimentação fora', 'Café'], ['Alimentação fora', 'Café']],
  [/cinema|\bshows?\b|teatro|ingresso/, ['Lazer', 'Cinema e shows'], null],
  [/viagem|hotel|pousada|passagem|hospedagem/, ['Lazer', 'Viagem'], null],
  [/passeio|parque|\bclube\b/, ['Lazer', 'Passeios'], null],
  [/presente/, ['Lazer', 'Presentes'], ['Marketing', 'Brindes']]
];

const plain = (s) => String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

/** Devolve { cat, sub } pelas palavras do texto. */
export function classify(text, scope = 'casa') {
  const t = plain(text);
  const side = scope === 'mag' ? 2 : 1;
  const hit = RULES.find((r) => r[side] && r[0].test(t));
  return hit ? { cat: hit[side][0], sub: hit[side][1] } : { cat: 'Outros', sub: 'Outros' };
}

export const rules = RULES;
