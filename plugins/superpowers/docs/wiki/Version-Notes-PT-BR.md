# Notas de versão

[Home](https://github.com/rgruenewald/glpi-superpowers/wiki/Home) · [Versões publicadas](https://github.com/rgruenewald/glpi-superpowers/releases) · [Histórico completo de alterações](https://github.com/rgruenewald/glpi-superpowers/blob/main/plugins/superpowers/CHANGELOG.md)

[English](https://github.com/rgruenewald/glpi-superpowers/wiki/Version-Notes-EN) · [Deutsch](https://github.com/rgruenewald/glpi-superpowers/wiki/Versionshinweise-DE) · [Français](https://github.com/rgruenewald/glpi-superpowers/wiki/Version-Notes-FR) · [Español](https://github.com/rgruenewald/glpi-superpowers/wiki/Version-Notes-ES) · [Italiano](https://github.com/rgruenewald/glpi-superpowers/wiki/Version-Notes-IT)

Estas notas explicam o que mudou para usuários e administradores desde a versão anterior da wiki, que descrevia a versão 2.4.0. Não substituem os arquivos das versões publicadas nem o histórico completo de alterações. Confira a versão instalada antes de contar com um recurso ainda não lançado.

## GLPI Superpowers 4.2.0

Os filtros rápidos e a ordenação atualizam a lista de chamados sem recarregar a página sempre que possível. Após salvar, a visualização do chamado solicita apenas os novos registros do histórico. Após atualizar da versão 4.1.0, recarregue as abas abertas. As configurações são mantidas.

## GLPI Superpowers 4.1.0

A lista de trabalho e o editor de e-mail usam os mesmos ícones para os estados dos chamados. Os interruptores têm mais contraste nos temas claros e escuros. Após atualizar a partir da versão 4.0.0, recarregue as abas abertas. As configurações são mantidas.

## GLPI Superpowers 3.4.0

O módulo opcional protege a data de abertura e controla respostas de observadores, fechamento e recusa de soluções. Ticket Workspace oferece ações rápidas opcionais, destinos favoritos e sugestões de solicitantes que exigem confirmação.

A proteção opcional contra spam coloca as mensagens bloqueadas em quarentena. Ela filtra apenas os coletores com Superpowers IMAP. Liberar uma mensagem não remove o bloqueio.

## Ainda não lançado: respostas no painel do chamado

E-mails e notas privadas nativas usam o mesmo painel, mas mantêm textos separados. Selecione **Somente no chamado** em vez de **E-mail** e confirme a resposta pública ou a solução. Escolha o status separadamente. Para enviar uma solução, escolha **Solucionado** no modo E-mail em vez de procurar um botão Solução do Ticketmailer.

## GLPI Superpowers 3.0.0

O GLPI Superpowers exige GLPI 12.0.x e PHP 8.3 ou posterior dentro da faixa de versões compatíveis com o GLPI. O Ticketmailer é um dos cinco módulos, todos desativados em uma nova instalação.

As notas a seguir descrevem versões anteriores do Ticketmailer.

## 2.11.0: abertura manual de chamados

Os administradores podem direcionar a abertura manual de chamados ao Ticketmailer por entidade e perfil da interface central. O padrão continua sendo o do GLPI. O editor agora inclui os detalhes do chamado e verifica os modelos de chamado do GLPI. Não é preciso migrar o esquema do banco de dados.

## Código-fonte da versão 2.9.0: carregamento sob demanda e editor lateral

Consulte **Versões publicadas** para ver os pacotes disponíveis. O código-fonte da versão 2.9.0 inclui estas alterações:

- Ao abrir um chamado, apenas o formulário de e-mail é pré-carregado, se disponível. A solução, a nota interna e os respectivos editores são carregados sob demanda. Por isso, pode haver uma espera no primeiro clique.
- Se você começar com uma nota interna, os destinatários do e-mail só serão validados quando você mudar para E-mail.
- Em telas largas, o editor de e-mail fica ao lado da linha do tempo. Mova o divisor arrastando-o ou usando as setas. Para restaurar a posição, clique duas vezes ou pressione Enter. Em telas estreitas, alterne entre Linha do tempo e Rascunho. Layouts incompatíveis usam a caixa de diálogo.
- Ocultar editor e Descartar alterações só se aplicam à página atual. Não criam rascunhos permanentes.
- O registro de envios distingue o envio por SMTP do registro na linha do tempo. Não reenvie um e-mail já enviado para corrigir a falta de uma entrada na linha do tempo.

## 2.8.0: permissões de envio e destinatários

O envio exige um perfil da interface central com permissão para atualizar chamados. A interface de autoatendimento mantém as respostas nativas. Os campos Para, Cc e Cco aceitam até 50 entradas no total. Em telas pequenas, as ações do chamado ficam agrupadas.

## 2.7.x: GLPI 12 e novos chamados

O GLPI 12 passou a ser a plataforma principal na versão 2.7.0. A versão 2.7.1 corrige um erro de carregamento no GLPI 11. Desde a versão 2.7.2, **Novo e-mail** preenche a descrição com um único ponto final para atender às regras de descrição obrigatória. O corpo da mensagem fica na linha do tempo.

## 2.6.2: anexos enviados

Novos arquivos carregados em envios bem-sucedidos tornam-se documentos reutilizáveis do chamado. Os documentos existentes não são duplicados e os arquivos antigos não são vinculados retroativamente. A vinculação automática de documentos suprime as notificações nativas. Se a vinculação falhar, a referência existente no acompanhamento será mantida e o envio por SMTP não será repetido.

## 2.6.1: manutenção do status e verificações do ciclo de vida

- Respostas e notas internas mantêm o status do chamado, a menos que você selecione uma transição explicitamente. Isso também vale para chamados solucionados ou fechados nos quais o GLPI permite a comunicação.
- Antes do envio por SMTP ou da criação da nota, são validados os direitos nativos de acompanhamento, as transições do ciclo de vida e os campos obrigatórios para a solução.
- A opção Solucionado continua visível, mas fica desabilitada quando indisponível. Formulários baseados em um status desatualizado do chamado são rejeitados.
- Se uma mudança de status falhar após o envio, o sistema informa a falha sem reenviar o e-mail.

## 2.6.0: mais recursos no editor de notas internas

As notas internas podem incluir anexos, origem do acompanhamento e ações explícitas de mudança de status, conforme as permissões nativas. O editor oferece modelos de acompanhamento, tarefa e solução. Inserir o texto de um modelo não cria uma tarefa nem soluciona o chamado. As notificações nativas de acompanhamentos privados continuam separadas do envio dos e-mails redigidos no editor.

## 2.5.0: configuração da interface

Os administradores podem configurar rótulos, ícones, dicas e visibilidade dos botões e campos do editor. A ação nativa Responder pode direcionar ao Ticketmailer. As configurações de visibilidade não dispensam as verificações de permissões e a validação no servidor.

## 2.4.0: versão de referência da documentação

Os exemplos das capturas de tela existentes são desta geração do editor. Os controles exibidos podem não refletir as permissões, a validação de status e o armazenamento de anexos atuais. Em caso de divergência, prevalece o texto destas páginas.
