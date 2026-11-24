(function (root, factory) {
  'use strict';
  var api = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  } else {
    root.QGRendaAssistant = api;
    if (root.document.readyState === 'loading') {
      root.document.addEventListener('DOMContentLoaded', function () { api.mount(root.document); });
    } else {
      api.mount(root.document);
    }
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var SOURCE_HOSTS = new Set(['www.gov.br', 'gov.br', 'www.bcb.gov.br', 'bcb.gov.br', 'cartilha.cert.br', 'www.cert.br', 'cert.br']);
  var STOP_WORDS = new Set(('a ao aos as com como da das de do dos e em entre essa esse esta este eu me meu minha minhas meus na nas no nos o os ou para pelo pela pelos pelas por qual quais que quem se sem seu sua seus suas sobre tem ter um uma uns umas voce voces aqui site portal projeto qg renda quero queria preciso duvida duvidas favor pode posso fazer saber gostaria sao ser ja onde quando isso dessa desse essa esse').split(' '));
  var GUIDE_TOPICS = {
    'guia-seguranca': /\b(seguranc\w*|senha\w*|golpe\w*|phishing|backup\w*|fraude\w*|2fa|duas etapas|link suspeito|atualizar aplicativos|conta (foi )?(invadida|hackeada)|recuperar (a |minha )?conta|fui enganad\w*)\b/,
    'guia-planejamento': /\b(orcament\w*|financ\w*|despesa\w*|receitas|gasto\w*|economiz\w*|planej\w*|metas|contas (do mes|mensais)|fim do mes|sobrar dinheiro|dinheiro acaba|controlar (o |meu )?dinheiro|organizar (o |meu |seu )?dinheiro|organizo (o |meu )?dinheiro)\b/,
    'guia-missoes': /\b(comunidade|bairro|particip\w*|sugest\w*|reclam\w*|denunci\w*|manifest\w*|protocolo|fala[ .]*br|falabr|proposta\w*|buraco na rua|iluminacao publica)\b/,
    'guia-fontes': /\b(servico\w*|documentacao|canal oficial|canais oficiais|fontes oficiais|atendimento publico)\b/,
    'guia-acessibilidade': /\b(acessibil\w*|contraste|zoom|texto maior|leitura|teclado|tab|letra pequena|dificuldade para ler|nao consigo enxergar|navegar sem mouse|tamanho (do |da )?(texto|letra)|aumentar (o |a )?(texto|letra))\b/
  };

  function normalize(value) {
    return String(value == null ? '' : value).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
  }

  function queryText(value) {
    var corrections = { orcamneto: 'orcamento', orsamento: 'orcamento', finansas: 'financas', seguransa: 'seguranca', acessibiliade: 'acessibilidade', acessiblidade: 'acessibilidade', reclamassao: 'reclamacao', pesquiza: 'pesquisa' };
    return normalize(value).replace(/\b[a-z]+\b/g, function (word) { return corrections[word] || word; });
  }

  function words(value) {
    return Array.from(new Set(normalize(value).split(/[^a-z0-9]+/).filter(function (word) {
      return word.length > 2 && !STOP_WORDS.has(word);
    })));
  }

  function cleanText(value, limit) {
    return String(value == null ? '' : value).replace(/\s+/g, ' ').trim().slice(0, limit || 2000);
  }

  function safeLinkHref(value) {
    if (typeof value !== 'string') return null;
    var href = value.trim();
    if (/^#[A-Za-z][\w:-]*$/.test(href)) return href;
    if (/^mailto:[^\s@?]+@[^\s@?]+\.[^\s@?]+(?:\?subject=[^#\r\n]*)?$/i.test(href)) {
      try { return /[\r\n]/.test(decodeURIComponent(href)) ? null : href; } catch (_) { return null; }
    }
    try {
      var url = new URL(href);
      return url.protocol === 'https:' && SOURCE_HOSTS.has(url.hostname) && !url.username && !url.password && (!url.port || url.port === '443') ? url.href : null;
    } catch (_) {
      return null;
    }
  }

  function sanitizeLinks(links) {
    var seen = new Set();
    return (Array.isArray(links) ? links : []).reduce(function (result, link) {
      var href = safeLinkHref(link && link.href);
      if (href && !seen.has(href)) {
        seen.add(href);
        result.push({ href: href, label: cleanText(link.label || 'Abrir referência', 180) });
      }
      return result;
    }, []);
  }

  function readLinks(node) {
    return sanitizeLinks(Array.from(node.querySelectorAll('a[href]')).map(function (link) {
      return { href: link.getAttribute('href'), label: link.textContent };
    }));
  }

  function buildKnowledge(doc) {
    var faqs = Array.from(doc.querySelectorAll('#perguntas details')).map(function (detail, index) {
      var question = detail.querySelector('summary');
      return {
        id: 'faq-' + index,
        question: cleanText(question && question.textContent),
        answer: Array.from(detail.querySelectorAll('p')).map(function (p) { return cleanText(p.textContent); }).join(' '),
        links: readLinks(detail)
      };
    });
    var guides = Array.from(doc.querySelectorAll('article[id^="guia-"]')).map(function (guide) {
      var title = guide.querySelector('h3');
      var intro = Array.from(guide.children).find(function (child) { return child.tagName === 'P'; });
      var details = guide.querySelector('details.guide-steps');
      var liveInfo = guide.querySelector('[data-source-update], .source-update, .source-info');
      return {
        id: guide.id,
        title: cleanText(title && title.textContent),
        intro: cleanText(intro && intro.textContent),
        steps: Array.from(guide.querySelectorAll('details.guide-steps ol li')).map(function (li) { return cleanText(li.textContent); }),
        links: details ? readLinks(details) : [],
        liveInfo: cleanText(liveInfo && liveInfo.textContent, 700)
      };
    });
    var contactNode = doc.querySelector('#contato a[href^="mailto:"]');
    var contactName = doc.querySelector('#sobre .project-facts dd');
    var aboutNode = doc.querySelector('#sobre .about-text');
    return {
      faqs: faqs,
      guides: guides,
      contact: contactNode ? { email: cleanText(contactNode.textContent), href: safeLinkHref(contactNode.getAttribute('href')) } : null,
      contactName: cleanText(contactName && contactName.textContent, 180),
      about: aboutNode ? Array.from(aboutNode.querySelectorAll('p')).map(function (p) { return cleanText(p.textContent); }).slice(0, 2) : []
    };
  }

  function findFaq(knowledge, expression) {
    return (knowledge.faqs || []).find(function (faq) { return expression.test(normalize(faq.question)); });
  }

  function faqAnswer(faq, title, fallback, extraLinks) {
    return {
      kind: 'faq', title: title,
      paragraphs: [faq && faq.answer ? cleanText(faq.answer) : fallback],
      steps: [], links: sanitizeLinks((faq && faq.links || []).concat(extraLinks || []))
    };
  }

  function guideAnswer(guide) {
    var paragraphs = [cleanText(guide.intro)];
    if (guide.liveInfo) paragraphs.push(cleanText(guide.liveInfo, 700));
    return {
      kind: 'guide', guideId: guide.id, title: cleanText(guide.title), paragraphs: paragraphs.filter(Boolean),
      steps: (guide.steps || []).slice(0, 6).map(function (step) { return cleanText(step); }),
      links: sanitizeLinks((guide.links || []).concat([{ href: '#' + guide.id, label: 'Ver o guia no portal' }]))
    };
  }

  function fallbackAnswer(empty) {
    return {
      kind: empty ? 'empty' : 'fallback',
      title: empty ? 'Qual é a sua dúvida?' : 'Não encontrei essa resposta no portal',
      paragraphs: [empty ? 'Escreva uma pergunta sobre os guias, os recursos ou o contato do QG RENDA.' : 'Posso localizar orientações sobre segurança na internet, orçamento, participação cidadã, serviços oficiais e acessibilidade. Para outros assuntos, fale com o responsável pelo projeto.'],
      steps: [],
      links: [{ href: '#servicos', label: 'Explorar os recursos' }, { href: '#contato', label: 'Contato do projeto' }]
    };
  }

  function selectAnswer(value, knowledge) {
    knowledge = knowledge || {};
    var query = queryText(String(value == null ? '' : value).slice(0, 300));
    if (!query) return fallbackAnswer(true);

    var affiliation = /\b(governo|governamental\w*|gov[ .]*br|oficial|orgao publico|receita federal)\b/.test(query);
    var asksAboutPortal = /\b(qg|site|portal|voces|projeto|pertence|representa|vinculo|afiliacao|credenciamento|credenciado|reconhecimento|aprovad\w*|parceria)\b/.test(query);
    if ((affiliation && asksAboutPortal) || /^(nao )?(e |eh |do |da )?(um |uma )?(do |da )?(governo|governamental|gov[ .]*br|oficial|receita federal|orgao publico)[?!. ]*$/.test(query)) {
      return faqAnswer(findFaq(knowledge, /este site.*receita federal|site.*governo/), 'O QG RENDA é independente', 'O QG RENDA é um portal cívico independente. Não é um órgão público, não integra o gov.br e não representa o governo.', [{ href: '#sobre', label: 'Sobre o projeto' }]);
    }

    if (/\b(contato|e[ -]?mail|responsavel|david|falar com|entrar em contato)\b/.test(query)) {
      var contact = knowledge.contact || {};
      return {
        kind: 'contact', title: 'Contato do QG RENDA',
        paragraphs: [contact.email ? 'Você pode falar com o responsável pelo projeto pelo e-mail ' + cleanText(contact.email, 180) + '. O contato é para dúvidas e sugestões sobre o portal.' : 'Use a seção Contato para falar com o responsável pelo projeto sobre dúvidas ou sugestões.'],
        steps: [], links: sanitizeLinks([{ href: contact.href, label: contact.email || 'Enviar e-mail' }, { href: '#contato', label: 'Ver os detalhes de contato' }])
      };
    }

    var fiscal = /\b(cpf|restituic\w*|imposto\w*|irpf|declaracao|receita federal)\b/.test(query);
    var budget = GUIDE_TOPICS['guia-planejamento'].test(query);
    var payments = /\b(pix|saque\w*|sacar|carteira|premio\w*|recompensa\w*|ganhar|ganho\w*|renda extra|receber dinheiro|pagam|paga|pagamento\w*|saldo)\b/.test(query);
    if (payments && !fiscal && (!budget || /\b(pix|sacar|saque\w*|ganhar|premio\w*|recompensa\w*)\b/.test(query))) {
      return faqAnswer(findFaq(knowledge, /pagam dinheiro|pagamento/), 'O portal não oferece pagamentos', 'O QG RENDA é informativo. Não oferece Pix, carteira, saque, prêmios ou promessas de renda.', [{ href: '#perguntas', label: 'Ler as perguntas frequentes' }]);
    }

    if (fiscal) {
      return faqAnswer(findFaq(knowledge, /consultar cpf|restituic/), 'Use os canais oficiais para esses serviços', 'O QG RENDA não consulta CPF nem realiza serviços fiscais. Procure o canal oficial da instituição responsável.', [{ href: 'https://www.gov.br/receitafederal/pt-br', label: 'Receita Federal — canal oficial' }, { href: '#guia-fontes', label: 'Guia para encontrar o serviço oficial' }]);
    }

    if (/\b(cadastro|cadastrar|login|criar (uma )?conta|enviar (meus |os )?documentos|dados bancarios)\b/.test(query)) {
      return faqAnswer(findFaq(knowledge, /criar.*conta|enviar.*documentos/), 'O acesso ao portal é aberto', 'O QG RENDA não exige conta, CPF, documentos, fotos, senhas ou dados bancários para consultar os conteúdos.', [{ href: '#sobre', label: 'Como o projeto funciona' }]);
    }

    var automatic = /\b(automatic\w*|sozinh\w*|automacao|automatizacao)\b/.test(query);
    if ((automatic && /\b(atualiz\w*|renov\w*|verific\w*|monitor\w*|manutencao|sistema|fontes|links)\b/.test(query)) || /\b(verificacao|monitoramento|manutencao) (das |dos |de )?(fontes|links)\b/.test(query)) {
      return faqAnswer(findFaq(knowledge, /atualizado automaticamente/), 'Atualização automática das fontes', 'O sistema confere os links e renova os títulos, resumos disponíveis e datas de verificação das fontes. Os passos escritos pelo QG RENDA mantêm a data de revisão editorial indicada em cada guia.', [{ href: '#automacao', label: 'Ver o acompanhamento das fontes' }]);
    }
    if (/\b(atendiment\w*|assistente|suporte|respost\w*|chatbot|robo|ia|inteligencia artificial)\b/.test(query) && (automatic || /\b(como funciona|como responde|quem responde|ia|inteligencia artificial|openai|privacidade|humano|pessoa)\b/.test(query))) {
      return faqAnswer(findFaq(knowledge, /como funciona.*(atendimento|suporte)|suporte.*ia/), 'Como funciona o atendimento automático', 'O atendimento gratuito consulta os guias e perguntas do portal neste navegador, sem enviar sua pergunta a uma IA externa. Pode conduzir um guia passo a passo e corrigir dificuldades conhecidas na busca e na leitura. Usa os conteúdos publicados e não gera respostas livres sobre outros assuntos.', [{ href: '#assistente', label: 'Consultar o assistente do portal' }]);
    }

    var guides = knowledge.guides || [];
    var topicIds = ['guia-acessibilidade', 'guia-seguranca', 'guia-planejamento', 'guia-missoes', 'guia-fontes'];
    var matchedGuides = topicIds.filter(function (id) { return GUIDE_TOPICS[id].test(query); }).map(function (id) { return guides.find(function (guide) { return guide.id === id; }); }).filter(Boolean);
    if (matchedGuides.length > 1) return topicChoice(knowledge, 'Sua pergunta menciona mais de um tema. Qual guia você quer seguir primeiro?', matchedGuides);
    if (matchedGuides.length) return guideAnswer(matchedGuides[0]);

    if (/\b(o que e|como funciona|como (usar|uso|utilizar)|quais (recursos|guias)|sobre o qg|finalidade|objetivo)\b/.test(query) || /^(ola|oi|bom dia|boa tarde|boa noite)[!?. ]*$/.test(query)) {
      var paragraphs = (knowledge.about || []).slice(0, 2).map(function (p) { return cleanText(p); });
      return { kind: 'about', title: 'Como usar o QG RENDA', paragraphs: paragraphs.length ? paragraphs : ['Consulte os guias gratuitos, encontre fontes oficiais e use o contato para enviar dúvidas sobre o projeto. O QG RENDA é um portal independente.'], steps: [], links: [{ href: '#servicos', label: 'Explorar recursos' }, { href: '#sobre', label: 'Sobre o projeto' }] };
    }

    var queryWords = words(query);
    var best = null;
    var candidates = (knowledge.faqs || []).map(function (faq) { return { entry: faq, type: 'faq', title: faq.question, text: faq.answer }; }).concat(guides.map(function (guide) { return { entry: guide, type: 'guide', title: guide.title, text: guide.intro + ' ' + (guide.steps || []).join(' ') }; }));
    candidates.forEach(function (candidate) {
      var titleWords = words(candidate.title), textWords = words(candidate.text);
      var hits = queryWords.filter(function (word) { return titleWords.includes(word) || textWords.includes(word); });
      var score = hits.reduce(function (sum, word) { return sum + (titleWords.includes(word) ? 3 : 1); }, 0);
      if (hits.length >= 2 && (!best || score > best.score)) best = { entry: candidate.entry, type: candidate.type, score: score };
    });
    if (best) return best.type === 'guide' ? guideAnswer(best.entry) : faqAnswer(best.entry, cleanText(best.entry.question), '', [{ href: '#perguntas', label: 'Ver perguntas frequentes' }]);
    return fallbackAnswer(false);
  }

  function planSupportAction(value, state) {
    var query = queryText(String(value == null ? '' : value).slice(0, 300));
    if (!query) return null;
    if (/\b(ainda preciso de ajuda|nao resolveu|nao funcionou|continua (o |com )?problema|continuo com problema)\b/.test(query) || (state && state.followup && /^(nao|ainda nao|continua)[.!? ]*$/.test(query))) return { type: 'handoff' };
    if (/\b(resolveu|funcionou|deu certo)\b/.test(query) || (state && state.followup && /^(sim|sim obrigado|obrigado|obrigada)[.!? ]*$/.test(query))) return { type: 'resolved' };
    if (/\b(busca|buscar|pesquisa|pesquisar|resultado\w*|filtro\w*)\b/.test(query) && /\b(nao (encontra|encontro|encontrou|aparece|mostra|funciona)|sem resultado\w*|nenhum resultado|nao tem nada|nada|limp\w*|reset\w*|restaur\w*|zer\w*)\b/.test(query)) return { type: 'reset-search' };
    var text = /\b(texto maior|fonte|letra\w*|tamanho (do |da )?(texto|letra)|texto (normal|menor))\b/.test(query);
    var contrast = /\b(contraste)\b/.test(query);
    var request = /\b(ativ\w*|desativ\w*|lig\w*|deslig\w*|aument\w*|diminu\w*|reduz\w*|remov\w*|tire|tirar|coloque|deixe|quero|preciso|volte|voltar|restaur\w*|normal|nao consigo ler|dificil de ler)\b/.test(query);
    var negatedReading = /\b(?:nao|nunca|jamais)\s+(?:(?:quero|queria|desejo|preciso)\s+)?(?:que\s+)?(?:voce\s+)?(?:ativ\w*|desativ\w*|lig\w*|deslig\w*|aument\w*|diminu\w*|reduz\w*|remov\w*|tire|tirar|coloque|colocar|deixe|deixar|restaur\w*|volte|voltar)\b/.test(query);
    if ((text || contrast) && request && !/^(como|onde|qual|o que)\b/.test(query) && !negatedReading) {
      if (text && contrast && /\b(ative|ativar|ligue|ligar|aumente|aumentar)\b/.test(query) && /\b(desative|desativar|desligue|desligar|reduza|reduzir|diminuir|diminua|remova|remover)\b/.test(query)) return { type: 'reading-clarify' };
      var off = /\b(desativ\w*|deslig\w*|diminu\w*|reduz\w*|remov\w*|tire|tirar|volte|voltar|restaur\w*|normal)\b/.test(query) || /\bnao quero\b/.test(query);
      var settings = [];
      if (text) settings.push({ control: 'large', enabled: !off });
      if (contrast) settings.push({ control: 'high-contrast', enabled: !off });
      return { type: 'set-reading', settings: settings };
    }
    if (/\b(link\w*|fonte\w*|pagina\w*|site)\b/.test(query) && /\b(quebrad\w*|nao abre|nao abrem|nao funciona|erro\w*|indispon\w*|fora do ar|falh\w*|problema\w*|verific\w*)\b/.test(query)) return { type: 'check-links', query: query };
    return null;
  }

  function supportAnswer(title, paragraphs, links, changed) {
    return { kind: 'support', title: title, paragraphs: paragraphs, steps: [], links: sanitizeLinks(links || []), changed: changed === true, followUps: [{ label: 'Resolveu', question: 'Resolveu, obrigado' }, { label: 'Ainda preciso de ajuda', question: 'Ainda preciso de ajuda' }] };
  }

  function checkedDate(value) {
    if (typeof value !== 'string' || !Number.isFinite(Date.parse(value))) return '';
    return new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short', timeZone: 'America/Belem' }).format(new Date(value)) + ' (UTC−3)';
  }

  function diagnoseLinks(plan, snapshot) {
    var data = snapshot && (snapshot.snapshot || snapshot);
    var sources = data && Array.isArray(data.sources) ? data.sources.slice(0, 20).filter(function (source) { return source && safeLinkHref(source.url) && String(source.url).startsWith('https://'); }) : [];
    if (!sources.length) return supportAnswer('Ainda não há uma verificação disponível', ['O acompanhamento das fontes ainda não forneceu dados para esta página. Os links originais continuam nos guias.', 'Consulte o acompanhamento das fontes ou tente o canal oficial diretamente. Isso ajuda a acessar o que você precisa?'], [{ href: '#automacao', label: 'Ver acompanhamento das fontes' }, { href: '#canais-oficiais', label: 'Abrir canais oficiais' }], false);
    var queryURLs = (String(plan.query).match(/https?:\/\/[^\s<>"']+/gi) || []).map(function (value) {
      try { return new URL(value.replace(/[).,;!?]+$/, '')); } catch (_) { return null; }
    }).filter(Boolean);
    var matchedURLs = sources.map(function (source) {
      var known = new URL(source.url), knownPath = normalize(known.pathname).replace(/\/$/, '') || '/';
      var matches = queryURLs.some(function (input) {
        var inputPath = input.pathname.replace(/\/$/, '') || '/';
        return input.hostname === known.hostname && input.port === known.port &&
          (inputPath === knownPath || (knownPath !== '/' && inputPath.startsWith(knownPath + '/')));
      });
      return { source: source, specificity: matches ? knownPath.length : 0 };
    });
    var maximum = Math.max.apply(null, matchedURLs.map(function (match) { return match.specificity; }));
    var terms = words(plan.query).filter(function (word) { return !/^(link|links|fonte|fontes|pagina|paginas|site|portal|nao|http|https|www|gov|br|pt|funciona|funcionam|abre|abrem|erro|problema|problemas|quebrado|quebrados|verificar|indisponivel)$/.test(word); });
    var targeted = maximum > 0 ? matchedURLs.filter(function (match) { return match.specificity === maximum; }).map(function (match) { return match.source; }) : sources.filter(function (source) {
      var corpus = normalize(source.id + ' ' + source.name + ' ' + source.url);
      return terms.some(function (term) { return corpus.includes(term); });
    });
    if (!targeted.length && /\bgov[ .]*br\b/.test(plan.query)) targeted = sources.filter(function (source) { return source.id === 'govbr'; });
    var selected = targeted.length ? targeted : sources.filter(function (source) { return source.status === 'unavailable'; });
    if (!selected.length) selected = sources.slice(0, 2);
    var paragraphs = selected.slice(0, 3).map(function (source) {
      var availability = source.status === 'ok' ? 'estava acessível' : source.status === 'unavailable' ? 'não pôde ser confirmada' : 'ainda aguarda confirmação';
      var when = checkedDate(source.checked_at);
      return cleanText(source.name || source.title || 'Fonte', 180) + ': ' + availability + ' na última verificação' + (when ? ' de ' + when : '') + '.';
    });
    paragraphs.push('Esse diagnóstico usa a última verificação do portal. Ele não altera o site externo nem confirma como a fonte está respondendo no seu dispositivo. Tente o endereço original abaixo. Isso resolveu o acesso?');
    return supportAnswer('Diagnóstico dos links', paragraphs, selected.slice(0, 3).map(function (source) { return { href: source.url, label: 'Abrir ' + cleanText(source.name || 'fonte original', 160) }; }).concat([{ href: '#automacao', label: 'Ver todas as verificações' }]), false);
  }

  function applySupportAction(plan, doc, snapshot) {
    if (!plan) return null;
    if (plan.type === 'check-links') return diagnoseLinks(plan, snapshot);
    if (plan.type === 'handoff') return { kind: 'support', title: 'Vamos continuar pelo contato do projeto', paragraphs: ['Descreva ao responsável qual página ou recurso apresenta o problema e o que aconteceu ao tentar usá-lo. O contato está disponível na seção abaixo.'], steps: [], links: [{ href: '#contato', label: 'Contato do responsável' }], changed: false, followUps: [] };
    if (plan.type === 'resolved') return { kind: 'support', title: 'Orientação concluída', paragraphs: ['Você pode continuar usando os recursos e os guias do portal. Se surgir outra dificuldade, descreva o que aconteceu no suporte.'], steps: [], links: [{ href: '#servicos', label: 'Voltar aos recursos' }], changed: false, followUps: [] };
    if (plan.type === 'reading-clarify') return { kind: 'support', title: 'Vamos ajustar uma opção por vez', paragraphs: ['Sua mensagem pede ativação e desativação de opções diferentes. Para confirmar cada ajuste, escolha a opção desejada ou escreva um pedido por vez.'], steps: [], links: [{ href: '#guia-acessibilidade', label: 'Ferramentas de leitura' }], changed: false, followUps: [{ label: 'Ativar texto maior', question: 'Ative texto maior' }, { label: 'Desativar texto maior', question: 'Desative texto maior' }, { label: 'Ativar contraste', question: 'Ative contraste' }, { label: 'Desativar contraste', question: 'Desative contraste' }] };
    if (plan.type === 'reset-search') {
      var search = doc.getElementById('busca');
      var all = doc.querySelector('[data-filter="todos"]');
      if (!search || !all) return supportAnswer('Não encontrei os controles da busca', ['Não consegui aplicar o ajuste nesta página. Abra a área de recursos ou entre em contato com o responsável.'], [{ href: '#servicos', label: 'Abrir recursos' }, { href: '#contato', label: 'Contato' }], false);
      var changed = Boolean(search.value) || all.getAttribute('aria-pressed') !== 'true';
      search.value = '';
      var EventType = doc.defaultView && doc.defaultView.Event || Event;
      search.dispatchEvent(new EventType('input', { bubbles: true }));
      if (all.getAttribute('aria-pressed') !== 'true') all.click();
      var visible = Array.from(doc.querySelectorAll('#cards article')).filter(function (card) { return !card.hidden; }).length;
      return supportAnswer('Busca e filtros conferidos', [changed ? 'Limpei o texto da busca e restabeleci o filtro Todos.' : 'A busca já estava vazia e o filtro Todos já estava selecionado.', visible + ' recurso' + (visible === 1 ? ' está disponível' : 's estão disponíveis') + ' agora. Isso resolveu a dificuldade para encontrar os conteúdos?'], [{ href: '#servicos', label: 'Ver os recursos' }], changed);
    }
    if (plan.type === 'set-reading') {
      var anyChanged = false;
      var results = (plan.settings || []).slice(0, 2).map(function (setting) {
        var id = setting.control === 'large' ? 'larger-text' : setting.control === 'high-contrast' ? 'contrast' : '';
        var label = setting.control === 'large' ? 'Texto maior' : 'Mais contraste';
        var button = id && doc.getElementById(id);
        if (!button) return 'Não encontrei o controle ' + label + ' nesta página.';
        var before = doc.documentElement.classList.contains(setting.control);
        if (before !== setting.enabled) button.click();
        var after = doc.documentElement.classList.contains(setting.control);
        anyChanged = anyChanged || before !== after;
        return after === setting.enabled ? label + (before === after ? ' já estava ' : ' foi ') + (after ? 'ativado.' : 'desativado.') : 'Não consegui confirmar o ajuste de ' + label + '.';
      });
      results.push('O ajuste vale para a exibição neste navegador. Isso resolveu a leitura?');
      return supportAnswer('Ajustes de leitura', results, [{ href: '#guia-acessibilidade', label: 'Ver ferramentas de leitura' }], anyChanged);
    }
    return null;
  }

  function containsPersonalData(value, knowledge) {
    var text = cleanText(value, 4000);
    var query = normalize(text);
    if (/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i.test(text) || /(?:\d[\s().+\-]*){8,}/.test(text) || /\b(meu nome e|me chamo|minha senha|senha e|meu endereco|moro na|moro em|meu telefone|meu celular|meu cpf|meu rg)\b/.test(query) || /[?&](token|key|api_key|password|senha|auth|code|cpf|email)=/i.test(text)) return true;
    var name = knowledge && (knowledge.contactName || knowledge.contact && knowledge.contact.name);
    return words(name || '').filter(function (word) { return word.length > 3; }).some(function (word) { return new RegExp('\\b' + word + '\\b').test(query); });
  }

  function topicChoice(knowledge, message, guides) {
    guides = guides || knowledge.guides || [];
    return {
      kind: 'choices', title: 'Escolha um tema para continuar',
      paragraphs: [message || 'Posso conduzir você por um dos guias publicados, um passo por vez. Qual tema você quer consultar?'],
      steps: [], links: [{ href: '#orientacoes', label: 'Ver todos os guias' }],
      followUps: guides.slice(0, 5).map(function (guide) { return { label: cleanText(guide.title, 100), question: 'Consultar o guia: ' + cleanText(guide.title, 150) }; })
    };
  }

  function currentGuide(knowledge, session) {
    if (!session || typeof session.guideId !== 'string') return null;
    var guide = (knowledge.guides || []).find(function (entry) { return entry.id === session.guideId; });
    return guide && Array.isArray(guide.steps) && guide.steps.length ? guide : null;
  }

  function guidedAnswer(guide, stepIndex, action) {
    var steps = guide.steps.slice(0, 6).map(function (step) { return cleanText(step); });
    var index = Math.min(Math.max(Number.isInteger(stepIndex) ? stepIndex : 0, 0), steps.length - 1);
    var answer = guideAnswer(guide);
    answer.kind = 'guided';
    answer.title = cleanText(guide.title) + ' — passo ' + (index + 1) + ' de ' + steps.length;
    answer.stepNumber = index + 1;
    answer.steps = [steps[index]];
    if (action === 'explain') {
      answer.title = 'Vamos rever o passo ' + (index + 1) + ' — ' + cleanText(guide.title);
      answer.paragraphs.unshift('Vamos ler este passo em partes, usando o texto publicado no guia.');
      answer.steps = steps[index].split(/(?<=[.!?])\s+(?=[A-ZÀ-Ý])|;\s+/).filter(Boolean).slice(0, 6);
      answer.stepNumber = 1;
    }
    if (action === 'summary') {
      answer.title = 'Visão geral — ' + cleanText(guide.title);
      answer.steps = steps;
      answer.stepNumber = 1;
    }
    if (action === 'end') answer.paragraphs.unshift('Este é o último passo publicado neste guia. Você pode rever o conteúdo ou escolher outro tema.');
    if (action === 'first') answer.paragraphs.unshift('Você está no primeiro passo deste guia.');
    answer.followUps = [];
    if (index > 0) answer.followUps.push({ label: 'Passo anterior', question: 'Voltar um passo' });
    if (index < steps.length - 1) answer.followUps.push({ label: 'Próximo passo', question: 'Próximo passo' });
    answer.followUps.push({ label: 'Explique este passo', question: 'Explique melhor' });
    if (action !== 'summary') answer.followUps.push({ label: 'Ver resumo', question: 'Resumir o guia' });
    answer.followUps.push({ label: 'Recomeçar o guia', question: 'Recomeçar este guia' });
    answer.followUps.push({ label: 'Escolher outro tema', question: 'Outro assunto' });
    return { answer: answer, session: { guideId: guide.id, stepIndex: index } };
  }

  function conversationReply(value, knowledge, session) {
    knowledge = knowledge || {};
    var query = queryText(cleanText(value, 300));
    var guide = currentGuide(knowledge, session);
    if (/^(reiniciar (a )?conversa|limpar (a )?conversa|comecar de novo|recomecar|novo assunto|outro assunto|escolher outro tema)[.!? ]*$/.test(query)) {
      return { answer: topicChoice(knowledge, 'A orientação anterior foi encerrada. Escolha um tema para começar.'), session: null };
    }
    var action = null;
    if (/^(e depois|depois|proxim[oa]( passo| etapa)?|prossiga|avancar|avance|continuar|continue|sim)[.!? ]*$/.test(query)) action = 'next';
    else if (/^(voltar( um passo)?|volte( um passo)?|anterior|passo anterior|etapa anterior)[.!? ]*$/.test(query)) action = 'back';
    else if (/^(recomecar (este |o )?guia|reiniciar (este |o )?guia|primeiro passo|voltar ao inicio)[.!? ]*$/.test(query)) action = 'restart';
    else if (/^(explique( melhor| este passo)?|nao entendi|repita( este passo)?|repetir( este passo)?)[.!? ]*$/.test(query)) action = 'explain';
    else if (/^(resuma|resumir( o guia)?|resumo( do guia)?|ver resumo)[.!? ]*$/.test(query)) action = 'summary';
    if (action) {
      if (!guide) return { answer: topicChoice(knowledge, 'Para continuar passo a passo, primeiro escolha um dos temas abaixo.'), session: null };
      var maximum = Math.min(guide.steps.length, 6) - 1;
      var index = Math.min(Math.max(Number.isInteger(session.stepIndex) ? session.stepIndex : 0, 0), maximum);
      if (action === 'next') return guidedAnswer(guide, Math.min(index + 1, maximum), index === maximum ? 'end' : 'next');
      if (action === 'back') return guidedAnswer(guide, Math.max(index - 1, 0), index === 0 ? 'first' : 'back');
      return guidedAnswer(guide, action === 'restart' ? 0 : index, action);
    }
    var selected = selectAnswer(query, knowledge);
    if (selected.kind === 'guide') {
      guide = (knowledge.guides || []).find(function (entry) { return entry.id === selected.guideId; });
      if (guide && Array.isArray(guide.steps) && guide.steps.length) return guidedAnswer(guide, 0, 'start');
    }
    if (selected.kind === 'fallback') {
      selected.followUps = topicChoice(knowledge).followUps;
    }
    return { answer: selected, session: null };
  }

  function shouldUseAI() { return false; }

  async function respond(value, knowledge, options) {
    options = options || {};
    var result = options.localAnswer ? { answer: options.localAnswer, session: null } : conversationReply(value, knowledge, options.session);
    return { answer: result.answer, session: result.session, mode: 'local', history: [], reason: 'local' };
  }

  function mount(doc) {
    var input = doc.getElementById('assistant-question');
    var send = doc.getElementById('assistant-send');
    var messages = doc.getElementById('assistant-messages');
    var status = doc.getElementById('assistant-status');
    if (!input || !send || !messages || !status || messages.dataset.assistantMounted === 'true') return false;
    messages.dataset.assistantMounted = 'true';
    var view = doc.defaultView;
    var modeStatus = doc.getElementById('assistant-mode-status');
    var privacy = doc.getElementById('assistant-privacy-note');
    var session = null, busy = false, supportFollowup = false;
    if (modeStatus) modeStatus.textContent = 'Atendimento gratuito no navegador.';
    if (privacy) privacy.textContent = 'O atendimento consulta os conteúdos do portal neste navegador. Sua pergunta não é enviada a uma IA externa. A orientação guarda apenas o tema e o passo atual enquanto esta página está aberta.';

    function addText(parent, tag, text) {
      var node = doc.createElement(tag); node.textContent = text; parent.appendChild(node); return node;
    }
    function trimMessages() {
      while (messages.children.length > 8) {
        messages.removeChild(messages.firstElementChild);
        if (messages.firstElementChild && messages.firstElementChild.classList.contains('assistant-answer')) messages.removeChild(messages.firstElementChild);
      }
    }
    function renderAnswer(answer) {
      var node = doc.createElement('div'); node.className = 'assistant-message assistant-answer';
      addText(node, 'h3', answer.title);
      addText(node, 'small', 'Atendimento automático gratuito');
      (answer.paragraphs || []).forEach(function (paragraph) { addText(node, 'p', paragraph); });
      if (answer.steps && answer.steps.length) {
        var list = doc.createElement('ol');
        if (Number.isInteger(answer.stepNumber) && answer.stepNumber > 0) list.start = answer.stepNumber;
        answer.steps.forEach(function (step) { addText(list, 'li', step); }); node.appendChild(list);
      }
      if (answer.links && answer.links.length) {
        var links = doc.createElement('div'); links.className = 'guide-actions';
        sanitizeLinks(answer.links).forEach(function (link) {
          var anchor = addText(links, 'a', link.label); anchor.setAttribute('href', link.href);
          if (link.href.startsWith('https://')) { anchor.setAttribute('target', '_blank'); anchor.setAttribute('rel', 'noopener noreferrer'); }
          else if (link.href.startsWith('#guia-')) anchor.addEventListener('click', function () { var target = doc.getElementById(link.href.slice(1)); var details = target && target.querySelector('details.guide-steps'); if (details) details.open = true; });
        }); node.appendChild(links);
      }
      if (answer.followUps && answer.followUps.length) {
        var actions = doc.createElement('div'); actions.className = 'guide-actions';
        answer.followUps.forEach(function (item) { var button = addText(actions, 'button', item.label); button.type = 'button'; button.className = 'assistant-followup'; button.addEventListener('click', function () { submit(item.question); }); }); node.appendChild(actions);
      }
      messages.appendChild(node); trimMessages(); messages.scrollTop = messages.scrollHeight;
    }
    function submit(value) {
      if (busy) return;
      var question = cleanText(value, 300);
      if (!question) { status.textContent = 'Escreva uma dúvida antes de consultar.'; input.focus(); return; }
      busy = true; send.disabled = true; input.value = '';
      messages.querySelectorAll('.assistant-followup').forEach(function (button) { button.disabled = true; });
      var queryNode = doc.createElement('div'); queryNode.className = 'assistant-message assistant-question'; addText(queryNode, 'strong', 'Sua pergunta'); addText(queryNode, 'p', question); messages.appendChild(queryNode); trimMessages();
      try {
        var knowledge = buildKnowledge(doc), plan = planSupportAction(question, { followup: supportFollowup });
        var result;
        if (plan) { result = { answer: applySupportAction(plan, doc, view && view.QGRendaAutomation), session: null }; }
        else result = conversationReply(question, knowledge, session);
        session = result.session;
        supportFollowup = result.answer.kind === 'support' && Boolean(result.answer.followUps && result.answer.followUps.length);
        renderAnswer(result.answer);
        status.textContent = result.answer.kind === 'fallback' ? 'Escolha um dos temas publicados ou fale com o contato do projeto.' : result.answer.kind === 'guided' ? 'Use os botões ou escreva próximo passo, voltar, resumir ou explique melhor.' : 'Orientação concluída no atendimento gratuito.';
      } finally { busy = false; send.disabled = false; input.focus(); }
    }
    send.addEventListener('click', function () { submit(input.value); });
    input.addEventListener('keydown', function (event) { if (event.key === 'Enter' && !event.isComposing) { event.preventDefault(); submit(input.value); } });
    doc.querySelectorAll('[data-assistant-question]').forEach(function (button) { button.addEventListener('click', function () { submit(button.getAttribute('data-assistant-question') || button.textContent); }); });
    return true;
  }

  return { normalize: normalize, safeLinkHref: safeLinkHref, buildKnowledge: buildKnowledge, selectAnswer: selectAnswer, planSupportAction: planSupportAction, applySupportAction: applySupportAction, containsPersonalData: containsPersonalData, conversationReply: conversationReply, shouldUseAI: shouldUseAI, respond: respond, mount: mount };
});
