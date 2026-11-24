'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { normalize, selectAnswer, safeLinkHref } = require('../institutional_site/assets/assistant.js');

const knowledge = {
  faqs: [
    { question: 'Este site é da Receita Federal?', answer: 'Não. O QG RENDA é um portal independente e não representa a Receita Federal, o gov.br ou qualquer órgão público.', links: [] },
    { question: 'Posso consultar CPF, restituições ou declaração de Imposto de Renda aqui?', answer: 'Não. Esses serviços devem ser realizados nos canais oficiais.', links: [{ href: 'https://www.gov.br/receitafederal/pt-br', label: 'Receita Federal' }] },
    { question: 'As atividades pagam dinheiro?', answer: 'Não. O portal não oferece Pix, carteira, saque, prêmios ou promessas de renda.', links: [] },
    { question: 'Preciso criar uma conta ou enviar meus documentos?', answer: 'Não. O acesso é aberto e não pede CPF, documentos, fotos, senhas nem dados bancários.', links: [] },
    { question: 'O que é atualizado automaticamente?', answer: 'O sistema confere os links e renova os títulos, resumos disponíveis e datas de verificação das fontes. Os passos escritos pelo QG RENDA mantêm a data de revisão editorial indicada em cada guia.', links: [] },
    { question: 'Como funciona o atendimento automático?', answer: 'O assistente consulta os guias e as perguntas frequentes para oferecer orientações. Se não encontrar uma resposta, indica o contato do responsável. As consultas não são enviadas a serviços externos de atendimento.', links: [{ href: '#assistente', label: 'Assistente do portal' }, { href: '#contato', label: 'Contato do responsável' }] }
  ],
  guides: [
    { id: 'guia-seguranca', title: 'Segurança na internet', intro: 'Cuide das suas contas e arquivos.', steps: ['Confira o endereço.', 'Use senhas diferentes.', 'Mantenha cópias dos arquivos.'], links: [{ href: 'https://cartilha.cert.br/fasciculos/', label: 'CERT.br' }] },
    { id: 'guia-planejamento', title: 'Planeje seu orçamento', intro: 'Organize receitas e despesas no seu próprio caderno.', steps: ['Defina o objetivo.', 'Registre e agrupe os valores.', 'Compare o previsto com o realizado.'], links: [{ href: 'https://www.bcb.gov.br/cidadaniafinanceira', label: 'Banco Central' }], liveInfo: 'Fonte verificada em 14/11/2026.' },
    { id: 'guia-missoes', title: 'Uma ideia para sua comunidade', intro: 'Organize sua proposta.', steps: ['Identifique o órgão.', 'Escreva de forma objetiva.', 'Guarde o protocolo.'], links: [{ href: 'https://www.gov.br/ouvidorias/pt-br/falabr', label: 'Fala.BR' }] },
    { id: 'guia-fontes', title: 'Encontre o serviço oficial', intro: 'Consulte a instituição responsável.', steps: ['Pesquise o serviço.', 'Leia os requisitos.', 'Confira o endereço.'], links: [{ href: 'https://www.gov.br/pt-br/servicos', label: 'Catálogo gov.br' }] },
    { id: 'guia-acessibilidade', title: 'Ferramentas de leitura', intro: 'Ajuste a exibição neste dispositivo.', steps: ['Use Texto maior.', 'Experimente o zoom.', 'Consulte outras ferramentas.'], links: [{ href: 'https://www.gov.br/governodigital/pt-br/acessibilidade-e-usuario/acessibilidade-digital', label: 'Acessibilidade Digital' }] }
  ],
  contact: { email: 'contato@example.com', href: 'mailto:contato@example.com?subject=Contato%20pelo%20portal%20QG%20RENDA' },
  about: ['O QG RENDA é uma iniciativa informativa e educativa.', 'O acesso é gratuito e exclusivamente digital.']
};

test('normalização trata acentos, caixa e espaços sem alterar o conteúdo de origem', () => {
  assert.equal(normalize('  ORÇAMENTO  e SEGURANÇA\n'), 'orcamento e seguranca');
  assert.equal(normalize(null), '');
});

test('perguntas de afiliação nunca atribuem condição governamental ao projeto', () => {
  for (const question of ['O QG RENDA é do governo?', 'O site é oficial?', 'É da Receita Federal?', 'O portal já foi aprovado pelo governo?', 'governo?', 'Não é oficial?', 'É governamental?', 'É um órgão público?']) {
    const answer = selectAnswer(question, knowledge);
    assert.equal(answer.kind, 'faq', question);
    assert.match(answer.paragraphs.join(' '), /Não|independente/);
    assert.match(answer.title, /independente/);
  }
});

test('Pix, saques e promessas de renda recebem a resposta negativa publicada', () => {
  for (const question of ['Como ganhar dinheiro no QG RENDA?', 'Vocês pagam Pix?', 'Como sacar meu saldo?', 'Tem prêmio?']) {
    const answer = selectAnswer(question, knowledge);
    assert.match(answer.paragraphs.join(' '), /não oferece Pix/);
    assert.equal(answer.steps.length, 0);
  }
});

test('organização financeira usa o guia com os passos e a fonte atuais', () => {
  for (const question of ['Como organizar meu dinheiro?', 'Preciso de ajuda com orçamento', 'Como planejar minhas despesas?']) {
    const answer = selectAnswer(question, knowledge);
    assert.equal(answer.kind, 'guide');
    assert.equal(answer.title, 'Planeje seu orçamento');
    assert.deepEqual(answer.steps, knowledge.guides[1].steps);
    assert.equal(answer.links[0].href, 'https://www.bcb.gov.br/cidadaniafinanceira');
    assert.match(answer.paragraphs.join(' '), /Fonte verificada/);
  }
});

test('uma atualização do conteúdo de origem é usada na próxima resposta', () => {
  const updated = structuredClone(knowledge);
  updated.guides[1].steps[0] = 'Escolha o próximo período do orçamento.';
  updated.guides[1].liveInfo = 'Fonte verificada em 15/11/2026.';
  const answer = selectAnswer('orçamento', updated);
  assert.equal(answer.steps[0], updated.guides[1].steps[0]);
  assert.match(answer.paragraphs.join(' '), /15\/11\/2026/);
});

test('contato apresenta somente o endereço publicado, sem enviar mensagem', () => {
  const answer = selectAnswer('Como falar com o responsável?', knowledge);
  assert.equal(answer.kind, 'contact');
  assert.match(answer.paragraphs[0], /contato@example.com/);
  assert.equal(answer.links[0].href, knowledge.contact.href);
});

test('CPF e restituição apontam para a Receita Federal, sem consulta de documentos', () => {
  for (const question of ['Quero consultar CPF', 'Como receber restituição de imposto?', 'Declaração de imposto de renda']) {
    const answer = selectAnswer(question, knowledge);
    assert.match(answer.paragraphs[0], /^Não\./);
    assert.ok(answer.links.some(link => link.href === 'https://www.gov.br/receitafederal/pt-br'));
  }
});

test('participação e acessibilidade localizam os guias certos', () => {
  assert.equal(selectAnswer('Como acompanhar meu protocolo no Fala.BR?', knowledge).title, 'Uma ideia para sua comunidade');
  assert.equal(selectAnswer('Quero aumentar a letra', knowledge).title, 'Ferramentas de leitura');
  assert.equal(selectAnswer('Como evitar golpes e proteger senha?', knowledge).title, 'Segurança na internet');
});

test('autoatualização explica os dados renovados sem fingir revisão autoral dos passos', () => {
  for (const question of ['O site atualiza sozinho?', 'O que é atualizado automaticamente?', 'Como funciona o sistema automático?', 'Como é o monitoramento dos links?']) {
    const answer = selectAnswer(question, knowledge);
    assert.equal(answer.kind, 'faq', question);
    assert.equal(answer.title, 'Atualização automática das fontes', question);
    assert.match(answer.paragraphs.join(' '), /títulos, resumos disponíveis e datas/);
    assert.match(answer.paragraphs.join(' '), /passos escritos.*revisão editorial/);
    assert.ok(answer.links.some(link => link.href === '#automacao'));
  }
});

test('atendimento automático informa suas fontes e o processamento local', () => {
  for (const question of ['Como funciona atendimento automático?', 'Quem responde no assistente?', 'O atendimento automático é uma pessoa?']) {
    const answer = selectAnswer(question, knowledge);
    assert.equal(answer.kind, 'faq', question);
    assert.equal(answer.title, 'Como funciona o atendimento automático');
    assert.match(answer.paragraphs.join(' '), /guias e as perguntas frequentes/);
    assert.match(answer.paragraphs.join(' '), /não são enviadas a serviços externos/);
  }
  assert.match(selectAnswer('O site virou oficial com atualização automática?', knowledge).title, /independente/);
});

test('consultas desconhecidas e vazias não geram informações inventadas', () => {
  assert.equal(selectAnswer('Qual a previsão do tempo em uma cidade amanhã?', knowledge).kind, 'fallback');
  assert.equal(selectAnswer('', knowledge).kind, 'empty');
  assert.equal(selectAnswer('  ', knowledge).kind, 'empty');
  assert.equal(selectAnswer('x'.repeat(50000), knowledge).kind, 'fallback');
});

test('fontes maliciosas e esquemas ativos não viram links nas respostas', () => {
  for (const url of ['javascript:alert(1)', 'data:text/html,<script>alert(1)</script>', 'https://evil.test/', 'https://www.gov.br@evil.test/', 'http://www.gov.br/', 'https://www.gov.br:444/', 'mailto:a@example.com?subject=Oi%0Abcc=evil@example.com']) {
    assert.equal(safeLinkHref(url), null, url);
  }
  assert.equal(safeLinkHref('#guia-fontes'), '#guia-fontes');
  assert.equal(safeLinkHref('https://www.gov.br/pt-br/servicos'), 'https://www.gov.br/pt-br/servicos');
});

test('entradas com HTML não são transformadas em comandos ou conteúdo de resposta', () => {
  const answer = selectAnswer('<img src=x onerror=alert(1)>', knowledge);
  assert.equal(answer.kind, 'fallback');
  assert.doesNotMatch(JSON.stringify(answer), /onerror|<img/);
  const poisoned = structuredClone(knowledge);
  poisoned.guides[0].links.push({ href: 'javascript:alert(1)', label: 'Clique' });
  assert.ok(selectAnswer('senha', poisoned).links.every(link => !link.href.startsWith('javascript:')));
});

test('sem conteúdo no DOM, as invariantes críticas ainda são negativas e seguras', () => {
  assert.match(selectAnswer('O site é do governo?', {}).paragraphs[0], /Não é um órgão público/);
  assert.match(selectAnswer('Tem Pix?', {}).paragraphs[0], /Não oferece Pix/);
  assert.equal(selectAnswer('qual a temperatura?', {}).kind, 'fallback');
});

const { planSupportAction, applySupportAction, containsPersonalData, conversationReply, shouldUseAI, respond } = require('../institutional_site/assets/assistant.js');

function fakeControls(options = {}) {
  const classes = new Set(options.large ? ['large'] : []);
  if (options.contrast) classes.add('high-contrast');
  const state = { query: options.query || '', filter: options.filter || 'todos', events: 0, allClicks: 0, largeClicks: 0, contrastClicks: 0 };
  const cards = Array.from({ length: 6 }, () => ({ hidden: Boolean(state.query) || state.filter !== 'todos' }));
  function updateCards() { cards.forEach(card => { card.hidden = Boolean(state.query) || state.filter !== 'todos'; }); }
  const search = { get value() { return state.query; }, set value(value) { state.query = value; }, dispatchEvent(event) { assert.equal(event.type, 'input'); state.events++; updateCards(); } };
  const all = { getAttribute() { return String(state.filter === 'todos'); }, click() { state.filter = 'todos'; state.allClicks++; updateCards(); } };
  const buttons = {
    'larger-text': { click() { state.largeClicks++; classes.has('large') ? classes.delete('large') : classes.add('large'); } },
    contrast: { click() { state.contrastClicks++; classes.has('high-contrast') ? classes.delete('high-contrast') : classes.add('high-contrast'); } }
  };
  return { state, classes, doc: {
    defaultView: { Event: class { constructor(type) { this.type = type; } } },
    documentElement: { classList: { contains: value => classes.has(value) } },
    getElementById: id => id === 'busca' ? search : buttons[id] || null,
    querySelector: selector => selector === '[data-filter="todos"]' ? all : null,
    querySelectorAll: selector => selector === '#cards article' ? cards : []
  } };
}

test('busca sem resultados é restaurada por eventos e filtro Todos sem alternar estado indevidamente', () => {
  const controls = fakeControls({ query: 'nenhumresultado', filter: 'organizar' });
  const plan = planSupportAction('A busca não encontra nada');
  assert.equal(plan.type, 'reset-search');
  const first = applySupportAction(plan, controls.doc);
  assert.equal(first.changed, true);
  assert.equal(controls.state.query, '');
  assert.equal(controls.state.filter, 'todos');
  assert.equal(controls.state.events, 1);
  assert.equal(controls.state.allClicks, 1);
  assert.match(first.paragraphs.join(' '), /6 recursos estão disponíveis/);
  const second = applySupportAction(plan, controls.doc);
  assert.equal(second.changed, false);
  assert.equal(controls.state.allClicks, 1);
  assert.equal(second.followUps.length, 2);
});

test('Texto maior e contraste são ativados e desativados idempotentemente', () => {
  const controls = fakeControls();
  const turnOn = planSupportAction('Ative texto maior e contraste');
  assert.equal(turnOn.settings.length, 2);
  assert.equal(applySupportAction(turnOn, controls.doc).changed, true);
  assert.equal(controls.classes.has('large'), true);
  assert.equal(controls.classes.has('high-contrast'), true);
  assert.equal(applySupportAction(turnOn, controls.doc).changed, false);
  assert.equal(controls.state.largeClicks, 1);
  assert.equal(controls.state.contrastClicks, 1);
  const turnOff = planSupportAction('Desative texto maior e contraste');
  assert.equal(applySupportAction(turnOff, controls.doc).changed, true);
  assert.equal(applySupportAction(turnOff, controls.doc).changed, false);
  assert.equal(controls.classes.size, 0);
  assert.equal(controls.state.largeClicks, 2);
  assert.equal(planSupportAction('Como ativar texto maior?'), null);
  assert.equal(planSupportAction('Não desative o contraste'), null);
  const mixed = planSupportAction('Desative contraste e ative texto maior');
  assert.equal(mixed.type, 'reading-clarify');
  assert.equal(applySupportAction(mixed, controls.doc).changed, false);
  assert.equal(controls.classes.size, 0);
});

test('suporte reconhece acompanhamento e não afirma correção quando o controle não existe', () => {
  assert.equal(planSupportAction('não', { followup: true }).type, 'handoff');
  assert.equal(planSupportAction('sim', { followup: true }).type, 'resolved');
  assert.equal(planSupportAction('não'), null);
  const result = applySupportAction({ type: 'reset-search' }, { getElementById: () => null, querySelector: () => null });
  assert.equal(result.changed, false);
  assert.match(result.title, /Não encontrei/);
  assert.ok(result.links.some(link => link.href === '#contato'));
});

test('pedidos negados não alteram texto ou contraste e pedidos de ajuda para ler continuam válidos', () => {
  for (const question of ['Não reduza o contraste', 'Não quero diminuir texto maior',
    'Não quero que você diminua a letra', 'Nunca restaure o texto normal', 'Jamais volte o texto ao normal',
    'Não tire o contraste', 'Não remova o texto maior', 'Não quero desligar o contraste',
    'Não quero aumentar o texto maior', 'Não coloque texto maior', 'Não deixe o texto normal',
    'Não ligue novamente o contraste', 'Não desligue de novo o contraste', 'Não quero que você reduza o contraste']) {
    const controls = fakeControls({ large: true, contrast: true });
    const plan = planSupportAction(question);
    assert.equal(plan, null, question);
    assert.equal(applySupportAction(plan, controls.doc), null);
    assert.equal(controls.classes.has('large'), true);
    assert.equal(controls.classes.has('high-contrast'), true);
    assert.equal(controls.state.largeClicks + controls.state.contrastClicks, 0);
  }
  for (const question of ['Não consigo ler, aumente a letra']) {
    assert.deepEqual(planSupportAction(question).settings, [{ control: 'large', enabled: true }], question);
  }
  assert.deepEqual(planSupportAction('Não quero texto maior').settings, [{ control: 'large', enabled: false }]);
});

test('diagnóstico de links usa só o snapshot e não confunde falha de verificação com conserto externo', () => {
  const result = applySupportAction(planSupportAction('O link da Receita não abre'), null, {
    sources: [
      { id: 'receita', name: 'Receita Federal', url: 'https://www.gov.br/receitafederal/pt-br', status: 'unavailable', http_status: 403, checked_at: '2026-11-15T03:00:00Z' },
      { id: 'evil', name: '<img onerror=alert(1)>', url: 'javascript:alert(1)', status: 'ok' }
    ]
  });
  assert.equal(result.changed, false);
  assert.match(result.paragraphs[0], /não pôde ser confirmada/);
  assert.match(result.paragraphs.join(' '), /não altera o site externo/);
  assert.equal(result.links[0].href, 'https://www.gov.br/receitafederal/pt-br');
  assert.equal(result.links.length, 2);
  const pending = applySupportAction(planSupportAction('Tem um link quebrado'), null, null);
  assert.match(pending.title, /não há uma verificação/);
});

test('diagnóstico identifica a fonte pedida sem confundir o domínio gov.br com suas subpáginas', () => {
  const sources = require('../institutional_site/data/automation_sources.json').map(source => ({ ...source, status: 'ok' }));
  for (const [question, id] of [
    ['O site gov.br não abre', 'govbr'],
    ['O link https://www.gov.br/ não abre', 'govbr'],
    ['O link https://www.gov.br/receitafederal/pt-br não abre', 'receita'],
    ['O site do Banco Central não abre', 'planejamento'],
    ['O link da Fala.BR não abre', 'participacao']
  ]) {
    const result = applySupportAction(planSupportAction(question), null, { sources });
    assert.deepEqual(result.links.filter(link => link.href.startsWith('https://')).map(link => link.href),
      [sources.find(source => source.id === id).url], question);
  }
  sources.find(source => source.id === 'acessibilidade').status = 'unavailable';
  const generic = applySupportAction(planSupportAction('Um link não abre'), null, { sources });
  assert.deepEqual(generic.links.filter(link => link.href.startsWith('https://')).map(link => link.href),
    [sources.find(source => source.id === 'acessibilidade').url]);
});

test('guia gratuito avança por etapas sem ultrapassar o conteúdo publicado', () => {
  let result = conversationReply('Ajude com as contas do mês', knowledge);
  assert.equal(result.answer.kind, 'guided');
  assert.deepEqual(result.session, { guideId: 'guia-planejamento', stepIndex: 0 });
  assert.deepEqual(result.answer.steps, [knowledge.guides[1].steps[0]]);
  result = conversationReply('e depois?', knowledge, result.session);
  assert.equal(result.session.stepIndex, 1);
  assert.equal(result.answer.stepNumber, 2);
  assert.deepEqual(result.answer.steps, [knowledge.guides[1].steps[1]]);
  result = conversationReply('próximo passo', knowledge, result.session);
  assert.equal(result.session.stepIndex, 2);
  result = conversationReply('próximo passo', knowledge, result.session);
  assert.equal(result.session.stepIndex, 2);
  assert.match(result.answer.paragraphs[0], /último passo publicado/);
  assert.equal(result.answer.followUps.some(item => item.label === 'Próximo passo'), false);
});

test('voltar, recomeçar, resumo e explicação mantêm contexto mínimo e usam o texto autoral', () => {
  let result = conversationReply('segurança', knowledge);
  result = conversationReply('voltar', knowledge, result.session);
  assert.equal(result.session.stepIndex, 0);
  assert.match(result.answer.paragraphs[0], /primeiro passo/);
  result = conversationReply('continue', knowledge, result.session);
  result = conversationReply('resumir', knowledge, result.session);
  assert.equal(result.session.stepIndex, 1);
  assert.deepEqual(result.answer.steps, knowledge.guides[0].steps);
  result = conversationReply('não entendi', knowledge, result.session);
  assert.match(result.answer.title, /rever o passo 2/);
  assert.deepEqual(result.answer.steps, [knowledge.guides[0].steps[1]]);
  result = conversationReply('Recomeçar este guia', knowledge, result.session);
  assert.equal(result.session.stepIndex, 0);
  assert.deepEqual(Object.keys(result.session).sort(), ['guideId', 'stepIndex']);
  result = conversationReply('começar de novo', knowledge, result.session);
  assert.equal(result.session, null);
  assert.equal(result.answer.kind, 'choices');
});

test('continuação lê atualizações do guia e não mantém cópia dos textos ou das perguntas', () => {
  const first = conversationReply('orçamento', knowledge);
  const updated = structuredClone(knowledge);
  updated.guides[1].steps[1] = 'Agrupe os valores do período escolhido, sem informar dados no portal.';
  updated.guides[1].liveInfo = 'Fonte verificada em 20/11/2026.';
  const next = conversationReply('e depois?', updated, { ...first.session, rawQuestion: 'não guardar' });
  assert.deepEqual(next.answer.steps, [updated.guides[1].steps[1]]);
  assert.match(next.answer.paragraphs.join(' '), /20\/11\/2026/);
  assert.deepEqual(next.session, { guideId: 'guia-planejamento', stepIndex: 1 });
});

test('tema novo e invariantes de identidade, documentos, pagamentos e contato precedem contexto', () => {
  const session = conversationReply('orçamento', knowledge).session;
  for (const question of ['O QG RENDA é do governo?', 'Posso consultar CPF?', 'Tem Pix?', 'Como falar com responsável?']) {
    const answer = conversationReply(question, knowledge, session);
    assert.notEqual(answer.answer.kind, 'guided', question);
    assert.equal(answer.session, null);
  }
  const changed = conversationReply('Quero proteger minha conta invadida', knowledge, session);
  assert.deepEqual(changed.session, { guideId: 'guia-seguranca', stepIndex: 0 });
  assert.equal(conversationReply('Qual a temperatura amanhã?', knowledge, session).session, null);
});

test('sem contexto válido a navegação oferece temas, com índices limitados ao guia', () => {
  for (const session of [null, { guideId: 'guia-inexistente', stepIndex: 999 }]) {
    const answer = conversationReply('próximo passo', knowledge, session);
    assert.equal(answer.answer.kind, 'choices');
    assert.equal(answer.session, null);
    assert.equal(answer.answer.followUps.length, 5);
  }
  const result = conversationReply('voltar', knowledge, { guideId: 'guia-planejamento', stepIndex: 999 });
  assert.deepEqual(result.session, { guideId: 'guia-planejamento', stepIndex: 1 });
  const noGuide = structuredClone(knowledge);
  noGuide.guides[1].steps = [];
  assert.equal(conversationReply('próximo passo', noGuide, { guideId: 'guia-planejamento', stepIndex: 1 }).session, null);
});

test('linguagem natural, erros comuns e temas ambíguos usam somente guias existentes', () => {
  const questions = [
    ['Como cuidar das contas do mês?', 'guia-planejamento'], ['Me ajuda com orsamento', 'guia-planejamento'],
    ['Minha conta foi hackeada', 'guia-seguranca'], ['Quero seguransa na internet', 'guia-seguranca'],
    ['Tem buraco na rua', 'guia-missoes'], ['Preciso de atendimento público', 'guia-fontes'],
    ['Como navegar sem mouse?', 'guia-acessibilidade']
  ];
  for (const [question, guideId] of questions) assert.equal(conversationReply(question, knowledge).session?.guideId, guideId, question);
  const ambiguous = conversationReply('Orçamento e segurança na internet', knowledge);
  assert.equal(ambiguous.session, null);
  assert.equal(ambiguous.answer.kind, 'choices');
  assert.equal(ambiguous.answer.followUps.length, 2);
});

test('compatibilidade nunca chama API paga mesmo com opções de IA antigas ou dados pessoais', async () => {
  let requests = 0;
  for (const question of ['Como organizar metas?', 'Meu CPF é 123.456.789-00', 'teste@example.com', 'O site é do governo?']) {
    assert.equal(shouldUseAI(question, { aiEnabled: true, aiAvailable: true }), false);
    const result = await respond(question, knowledge, { aiEnabled: true, aiAvailable: true,
      history: [{ role: 'user', content: 'dado que não deve ser guardado' }],
      fetchImpl: async () => { requests++; throw new Error('nenhuma chamada permitida'); } });
    assert.equal(result.mode, 'local');
    assert.deepEqual(result.history, []);
  }
  assert.equal(requests, 0);
});

test('resposta sem conteúdo não inventa etapas e descrição livre não promete IA externa', () => {
  const result = conversationReply('próximo passo', {});
  assert.equal(result.session, null);
  assert.equal(result.answer.steps.length, 0);
  assert.equal(result.answer.followUps.length, 0);
  const explanation = selectAnswer('Como funciona a IA?', {});
  assert.match(explanation.paragraphs[0], /gratuito.*navegador/);
  assert.match(explanation.paragraphs[0], /não gera respostas livres/);
  assert.doesNotMatch(explanation.paragraphs[0], /enviados.*OpenAI|modo IA é opcional/);
});
