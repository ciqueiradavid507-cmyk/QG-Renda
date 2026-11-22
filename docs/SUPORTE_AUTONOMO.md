# Suporte autônomo gratuito do QG RENDA

O atendimento atual funciona no navegador, com os guias, perguntas frequentes e estados das fontes do próprio portal. Não depende de assinatura, conta de IA, cartão, créditos, chave de API, instalação ou download de modelo. A opção de IA externa foi retirada da interface após a decisão do responsável de manter o atendimento sem pagamento.

O sistema oferece conversa guiada e respostas construídas a partir de conteúdo publicado. Não é um modelo generativo de linguagem nem promete responder sobre assuntos que não constam no portal. O QG RENDA continua sendo um projeto cívico independente: não representa órgãos públicos, não consulta cadastros pessoais, não movimenta dinheiro e não realiza procedimentos administrativos em nome do visitante.

## Conversa e correções locais

O visitante escolhe um assunto ou escreve uma dúvida. O atendimento localiza orientações sobre segurança na internet, planejamento do orçamento, participação cidadã, serviços oficiais e acessibilidade.

Durante um guia, comandos como “próximo passo”, “voltar”, “explique melhor”, “resumir” e “recomeçar” permitem continuar a orientação. O estado da navegação contém apenas a identificação do guia e a etapa atual, em memória. As próximas respostas consultam novamente o conteúdo presente na página; alterações publicadas nos guias não exigem reescrever respostas separadas.

As correções automáticas são restritas a controles conhecidos do próprio portal: limpar a busca e restaurar o filtro Todos, ajustar o tamanho do texto e o contraste, além de interpretar o estado mais recente da verificação de fontes. Uma falha de verificação não significa que o assistente consertou um site externo.

Perguntas sobre identidade, pagamentos, serviços fiscais ou contato mantêm as orientações específicas do portal. Assuntos sem resposta conhecida recebem uma indicação de temas ou do contato do responsável. O sistema não inventa aprovação governamental, andamento de protocolo, serviços ou resultados.

## Privacidade e ausência de chamadas pagas

As perguntas são processadas no dispositivo. A interface do atendimento não envia mensagens a serviços de IA nem depende de consultar uma API para conversar. Ela não grava perguntas nos caches de fontes, no relatório mensal, em banco de dados ou em logs da aplicação. A conversa visível e o estado do guia não são persistidos depois de recarregar a página.

Os links e as informações públicas das fontes continuam sendo consultados pela automação do portal. Essa manutenção não recebe o texto das perguntas. O visitante deve evitar escrever senhas, CPF, documentos ou dados bancários no atendimento.

No servidor, `QG_AI_DAILY_LIMIT=0` bloqueia o acesso ao provedor externo, inclusive quando uma chave antiga ainda estiver configurada. O padrão da integração também é `0`. A presença de `OPENAI_API_KEY` sozinha não ativa a IA e não exige que o responsável adicione créditos.

O módulo de integração externa permanece no código por compatibilidade e para conservar suas verificações de segurança, mas fica desativado na configuração atual. Reativar chamadas externas exigiria uma decisão posterior do responsável e uma alteração explícita dessa configuração; não faz parte da operação gratuita.

## Estado do servidor

- `GET /api/support/config`: retorna o booleano `ai_available`, que deve permanecer `false` na configuração gratuita.
- `GET /api/support/status`: informa o mesmo estado e uma categoria fixa de diagnóstico. Não retorna chave, trecho, tamanho ou valor de variáveis.
- `POST /api/support/respond`: a integração externa continua bloqueada pelo limite zero. O atendimento gratuito do navegador não usa essa rota para enviar perguntas.

Os motivos de configuração incluem `key_missing`, `key_invalid`, `model_invalid`, `ai_disabled` e `usage_unavailable`, conforme a validação aplicável. Uma variável ausente pode ser indicada antes do bloqueio por limite zero; isso não exige configurar uma chave para usar o suporte gratuito.

## Atualização das fontes e hospedagem

A rotina de fontes é programada para cada seis horas. Ela confere endereços permitidos e renova títulos, resumos disponíveis e datas de verificação. Os passos escritos pelo QG RENDA conservam a revisão editorial indicada em cada guia; não há reescrita automática do código nem de orientações autorais.

O workflow de manutenção no GitHub também verifica as fontes e produz um relatório mensal. O agendamento do GitHub Actions funciona conforme a disponibilidade da plataforma e pode sofrer atrasos. As rotinas e seus limites estão descritos em [AUTOMACAO_PORTAL.md](AUTOMACAO_PORTAL.md).

O serviço usa o plano gratuito existente do Render, sem criar um serviço pago. Esse plano pode suspender a aplicação por inatividade e demorar para atender a primeira visita seguinte. Disponibilidade, cotas e gratuidade da hospedagem dependem das regras dos provedores; não há garantia de operação contínua ou gratuita por prazo indeterminado. O atendimento local funciona depois que a página e seus arquivos necessários forem carregados; não há promessa de funcionamento offline completo.

## Verificação da operação gratuita

Uma revisão deve confirmar que o controle de IA externa não aparece, que nenhuma pergunta gera POST ou chamada a provedor e que a navegação por etapas usa os textos atuais do guia. Também deve verificar que as correções locais são idempotentes, os links permanecem permitidos e não há alegação de vínculo governamental.

Documentação atualizada em **20 de novembro de 2026**.
