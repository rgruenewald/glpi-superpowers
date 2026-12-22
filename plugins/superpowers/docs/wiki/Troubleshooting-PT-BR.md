# Solução de problemas

[Home](https://github.com/rgruenewald/glpi-superpowers/wiki/Home) · [Guia do administrador](https://github.com/rgruenewald/glpi-superpowers/wiki/Administrator-Guide-PT-BR)

[English](https://github.com/rgruenewald/glpi-superpowers/wiki/Troubleshooting-EN) · [Deutsch](https://github.com/rgruenewald/glpi-superpowers/wiki/Fehlerbehebung-DE) · [Français](https://github.com/rgruenewald/glpi-superpowers/wiki/Troubleshooting-FR) · [Español](https://github.com/rgruenewald/glpi-superpowers/wiki/Troubleshooting-ES) · [Italiano](https://github.com/rgruenewald/glpi-superpowers/wiki/Troubleshooting-IT)

## Primeiro, confirme o resultado do envio

Verifique as duas colunas do **Registro de envios de e-mail**. Um erro no navegador ou a falta de um acompanhamento não prova que o SMTP falhou. Nem **Nota interna** nem **Somente no chamado** geram uma entrada no registro de envios. Após uma interrupção, verifique a linha do tempo e, no caso de **Solucionado**, a solução antes de salvar novamente.

| Envio (SMTP) | Linha do tempo | Próxima etapa |
| --- | --- | --- |
| Não confirmado | Pendente | Investigue com um administrador antes de tentar novamente. |
| Falha | Não registrado | Examine o erro de envio e corrija a causa. |
| Enviado | Registrado | O servidor de e-mail aceitou a mensagem. Se apareceu um aviso de status, confira separadamente o status do chamado. |
| Enviado | Pendente ou falha | **Não reenvie.** Verifique a linha do tempo e os documentos do chamado. |

O sucesso no SMTP significa que o serviço de transporte aceitou a mensagem. Não garante a entrega na caixa de entrada nem confirma a leitura. Após uma falha do sistema, uma solicitação interrompida ou um resultado de envio ambíguo, confira os registros do sistema de e-mail antes de tentar de novo manualmente. O Ticketmailer não repete o envio automaticamente em caso de falha parcial.

Com **Novo e-mail**, o chamado pode já existir mesmo que o envio não tenha começado. Primeiro, confira o ID do chamado ou pesquise pelo assunto e horário de abertura. Não crie outro chamado enquanto houver dúvida sobre o resultado. A ausência de uma entrada no registro, por si só, não esclarece o que aconteceu.

## Ação de resposta ausente ou acesso negado

1. Confirme se o GLPI Superpowers e o módulo Ticketmailer estão ativos e são compatíveis com o GLPI 12.0.x, PHP ≥ 8.3 e os requisitos do ambiente do GLPI.
2. Verifique a interface central, a permissão UPDATE para chamados no perfil ativo, o acesso à entidade, as permissões para ler e atualizar este chamado e a permissão para adicionar um acompanhamento.
3. Verifique a política de resposta da entidade e do perfil e a visibilidade global dos botões. A ação nativa Responder, quando destacada ou redirecionada, pode substituir o acesso separado.
4. Recarregue a página após mudanças nas permissões ou na configuração. Alterar a visibilidade não dispensa as permissões.

Para enviar uma solução por e-mail, escolha **Status após a ação → Solucionado** no painel. Não há um botão Solução separado do Ticketmailer. Se **Solucionado** estiver indisponível, verifique as permissões de transição de status, os campos obrigatórios e se o chamado já foi solucionado ou fechado. Não altere as permissões do perfil apenas para contornar uma restrição válida do ciclo de vida.

## Criar chamado abre o e-mail ou bloqueia a abertura

Verifique **Abertura de chamados** para a entidade e o perfil ativos, não a política de resposta. No modo **Somente Ticketmailer**, comece por **Criar chamado**, não por um item vinculado ou pelo Kanban. Confira o remetente, o endereço em Para e os campos obrigatórios em **Detalhes do chamado**. Se não for possível aplicar o modelo, peça a um administrador que confira a categoria e o modelo. Após um erro de SMTP, procure o chamado existente antes de tentar novamente.

## Formulário rejeitado antes do envio

- **Destinatário inválido:** use endereços válidos e os separadores indicados na documentação. Uma entrada malformada causa a rejeição de toda a solicitação, em vez de ser ignorada. Limite os campos Para, Cc e Cco a 50 entradas no total.
- **Sem destinatário:** respostas a chamados aceitam Para, Cc ou Cco. Novas conversas exigem um destinatário em Para.
- **Assunto ou corpo obrigatório:** escreva um assunto significativo e preencha a mensagem. Campos ocultos também precisam de valores válidos.
- **Origem do acompanhamento indisponível:** selecione uma origem ativa que permita acompanhamentos ou limpe a seleção opcional.
- **Status do chamado alterado:** recarregue o formulário, confira o estado atual e reaplique a transição desejada. Formulários desatualizados não são enviados.
- **Aviso de caixa de e-mail:** confira o login do coletor ativo correspondente. Confirme a exceção apenas se realmente quiser enviar a mensagem a esse coletor.
- **Anexo muito grande ou inacessível:** reduza o tamanho total, confira os limites de upload do GLPI e do PHP e verifique o acesso ao documento selecionado. Documentos removidos ou ilegíveis não podem ser reutilizados.

## O SMTP falha ou a mensagem não chega

Confira o servidor SMTP, a porta, o TLS e a autenticação no GLPI e a configuração do remetente da entidade. O Ticketmailer não tem credenciais próprias. Use o erro registrado na auditoria e os logs do GLPI e do servidor de e-mail para distinguir problemas de conexão, autenticação, política de remetente e filtragem posterior.

Não publique credenciais, tokens, mensagens completas de clientes ou listas de destinatários sem ocultar os dados em um relato de problema. Um envio aceito pelo SMTP e depois filtrado como spam ou devolvido não equivale a uma falha no envio por SMTP.

## Mensagem enviada, mas chamado incompleto

Selecione o assunto no registro de envios e confira os **Detalhes técnicos**:

- **Criação do acompanhamento:** a mensagem foi enviada mesmo que não haja uma entrada na linha do tempo.
- **Vinculação de documentos:** o acompanhamento pode já existir. Desde a versão 2.6.2, o link para ele na auditoria é mantido mesmo quando a vinculação de documentos falha.
- **Mudança de status:** o envio ou a criação da nota pode ter funcionado mesmo que a transição solicitada tenha falhado. Confira o status atual do chamado e as permissões do ciclo de vida.

Corrija ou documente o que falta no GLPI pelos procedimentos autorizados habituais. **Não clique novamente em Enviar só para criar um acompanhamento, vincular um documento ou mudar o status.** No caso de uma nova conversa, confira também se o novo chamado já existe antes de iniciar outro.

## Anexo enviado não aparece em uma resposta posterior

Desde a versão 2.6.2, novos arquivos carregados são salvos após o envio como documentos selecionáveis do chamado. As atualizações não recuperam arquivos antigos retroativamente. Confira o acesso ao documento, se é possível ler o arquivo e o link do acompanhamento no registro de envios.

## Conteúdo, status ou notificações inesperados

- Confira os padrões da entidade e as preferências pessoais de modelo, assinatura e status Pendente.
- Se **Pendente** estiver pré-selecionado, escolha **Sem alteração** para manter o status atual.
- Sem uma transição explícita, a versão 2.6.1 e as posteriores mantêm o status nas respostas e notas. Versões anteriores podem se comportar de outra forma.
- Um modelo de solução insere texto na posição do cursor. Só **Status após a ação → Solucionado** solicita a mudança de status.
- Acompanhamentos de e-mail suprimem o envio de notificações nativas. Notas internas ainda podem gerar notificações nativas de acompanhamentos privados.
- A exibição completa dos endereços em Cco na linha do tempo e na auditoria é intencional. Consulte a [política de privacidade](https://github.com/rgruenewald/glpi-superpowers/wiki/Administrator-Guide-PT-BR#privacidade-retenção-e-desinstalação).

## Relatar um erro

Informe as versões do plugin, do GLPI e do PHP, o perfil e a entidade ativos, os passos para reproduzir o problema com dados fictícios, os resultados esperado e obtido, o ID e o status da auditoria e se houve envio por SMTP. Use o [GitHub Issues](https://github.com/rgruenewald/glpi-superpowers/issues). Para questões de segurança, siga a [política de segurança](https://github.com/rgruenewald/glpi-superpowers/blob/main/SECURITY.md) em vez de publicar detalhes confidenciais.
