<!-- markdownlint-disable MD013 -->

# Guia do usuário: e-mails e notas internas (Ticketmailer)

[Home](https://github.com/rgruenewald/glpi-superpowers/wiki/Home) · [Área de trabalho de chamados](https://github.com/rgruenewald/glpi-superpowers/wiki/Ticketworkspace-PT-BR) · [Solução de problemas](https://github.com/rgruenewald/glpi-superpowers/wiki/Troubleshooting-PT-BR)

[English](https://github.com/rgruenewald/glpi-superpowers/wiki/User-Guide-EN) · [Deutsch](https://github.com/rgruenewald/glpi-superpowers/wiki/Benutzerhandbuch-DE) · [Français](https://github.com/rgruenewald/glpi-superpowers/wiki/User-Guide-FR) · [Español](https://github.com/rgruenewald/glpi-superpowers/wiki/User-Guide-ES) · [Italiano](https://github.com/rgruenewald/glpi-superpowers/wiki/User-Guide-IT)

Com o **Ticketmailer**, você pode responder aos clientes por e-mail, iniciar uma nova conversa por e-mail ou escrever uma nota interna para a equipe sem sair do GLPI.

> **Bom saber:** os botões e as opções disponíveis dependem das suas permissões e de como o administrador configurou o GLPI Superpowers.

## Início rápido: responder a um chamado

1. Abra um chamado e clique em **Responder** (ou **Responder por e-mail** / **Resposta**).
2. Confira os destinatários (**Para**, **Cc**, **Cco**) e o **Assunto**.
3. Escreva a mensagem e anexe os arquivos necessários para o destinatário.
4. Confira o **Status após a ação**. Por exemplo, mantenha o status atual, defina como **Pendente** ou marque como **Solucionado**.
5. Clique uma vez em **Enviar**. O e-mail enviado aparece na conversa do chamado.

> **Importante sobre Cco:** os endereços em **Cco** não aparecem no e-mail recebido pelos destinatários, **mas qualquer pessoa da sua organização que possa abrir este chamado verá a lista completa de Cco** na linha do tempo e no registro de envios. Não use Cco para endereços que precisam ficar ocultos de colegas com acesso ao chamado.

---

## Marcar como spam

No Ticketmailer ou pela ação rápida opcional do Ticket Workspace, confira o chamado e o remetente. As duas opções disponíveis vêm marcadas. Desmarque uma para mover apenas este chamado para a lixeira ou bloquear apenas o endereço exato em todos os coletores filtrados. Confirme. Os outros chamados não mudam. Confira From antes de confirmar. Em encaminhamentos é o endereço de quem encaminhou, não o citado no texto.

Selecione até 50 chamados por vez.

Filtre por nome. Os links abrem usuários e entidades conforme as permissões. A quarentena mostra assunto e data de exclusão. A prévia de texto não carrega imagens nem anexos e não libera a mensagem. Pode faltar para mensagens grandes ou danificadas.

Clique no título da coluna para ordenar. Combine filtros pelos funis. Redefinir limpa os filtros da aba.

![Marcar como spam](https://raw.githubusercontent.com/wiki/rgruenewald/glpi-superpowers/images/v3/spam-mark-en.png)

Em **Assistência → Proteção antispam**, os agentes podem bloquear ou desbloquear qualquer endereço. Pesquise por endereço ou domínio, filtre por agente, entidade ou data e consulte ocorrências, histórico e bloqueios removidos. O desbloqueio vale só para novos e-mails. Uma mensagem bloqueada não gera chamado nem resposta automática. Com acesso à entidade e a todos os seus chamados, libere uma mensagem uma vez. O GLPI aplica as regras e cria um chamado ou adiciona uma resposta autorizada a um chamado aberto. Casos incertos ficam em quarentena. O bloqueio permanece. Os limites de anexos do GLPI continuam valendo.

## Publicar sem enviar e-mail

Se **Resposta pública sem e-mail** estiver ativa, abra **Responder** e escolha **E-mail** (padrão) ou **Somente no chamado**. Os dois modos compartilham o texto e os novos arquivos carregados. Os destinatários, o assunto, as opções de envio, o histórico e os arquivos do chamado selecionados só se aplicam ao e-mail e são mantidos quando você volta a esse modo. Remova as imagens incorporadas antes de publicar. Confira o status e escolha **Publicar sem enviar e-mail**. Com **Solucionado**, escolha **Salvar solução pública sem enviar e-mail**. Isso registra uma solução, não uma segunda resposta.

O texto fica **visível para quem pode ler o chamado**. Não há envio de e-mail nem entrada no registro de envios. Para informações privadas, use **Nota interna**. A ação **Enviar** continua exigindo um destinatário. Se houver uma interrupção, confira o chamado antes de tentar novamente.

## 1. Escrever uma resposta por e-mail

Ao clicar em **Responder**, você abre o editor de e-mail no próprio chamado e pode ler a conversa enquanto escreve.

![Editor de e-mail do Ticketmailer no painel de um chamado do GLPI com Para, Cc, Cco, identificador do assunto, editor de texto formatado, anexos, modelos e Status após a ação](https://raw.githubusercontent.com/wiki/rgruenewald/glpi-superpowers/images/v3/ticketmailer-reply-en.png)

- Precisa de mais espaço? Arraste o divisor ou use **−** para minimizar o editor enquanto consulta outra informação na mesma página do chamado.
- Clique em **×** (ou em **Descartar alterações**) e confirme para apagar a mensagem inacabada.
- **Atenção:** mensagens não enviadas não são salvas como rascunhos. Se você recarregar ou sair da página antes do envio, perderá o texto digitado.

### Escolher destinatários

- **Para** é preenchido automaticamente com os requerentes do chamado.
- **Cc** é preenchido automaticamente com os observadores do chamado.
- Os técnicos atribuídos **não** são adicionados automaticamente.
- Clique em **+ Cc** ou **+ Cco** para adicionar outros destinatários.

Você pode incluir até **50 destinatários** no total, somando Para, Cc e Cco:

- **Colegas e usuários do GLPI:** digite pelo menos duas letras do nome, login ou endereço de e-mail e escolha uma das sugestões.
- **Pessoas externas:** digite ou cole o endereço de e-mail diretamente. Separe vários endereços com vírgulas, pontos e vírgulas ou quebras de linha.
- Clique no **×** de um endereço para removê-lo.

Se houver um erro de digitação em um endereço, o GLPI vai destacá-lo e pedir a correção antes do envio. Nenhum endereço é descartado sem aviso.

### Assunto e encaminhamento das respostas ao chamado correto

Ao lado do campo de assunto, aparece um pequeno identificador, como **`[GLPI #123]`**. Ele ajuda o coletor de e-mail do GLPI a associar as respostas recebidas a este chamado. O próprio Ticketmailer não busca os e-mails recebidos.

Só ative **Opções de envio → Enviar sem o ID do chamado** se quiser iniciar uma conversa de e-mail separada. **As respostas a essa mensagem podem abrir um novo chamado.**

### Usar modelos e artigos da base de conhecimento

Posicione o cursor na resposta ou nota privada e abra **Modelos e conhecimento**. A opção **Todos** pesquisa ao mesmo tempo modelos de resposta, modelos de solução e artigos da base de conhecimento. Sem um termo de pesquisa, o GLPI sugere artigos com base no título do chamado. Se houver apenas uma fonte disponível, não será necessário filtrar. Um sinal de mais após a contagem indica que há mais resultados para carregar.

O termo de pesquisa é mantido ao filtrar. Clique em um resultado ou use as setas para ver a prévia. **Esc** fecha o seletor sem alterar nada. Só **Inserir** adiciona texto na posição do cursor. Essa ação não muda o status do chamado. Antes de enviar, confira se o conteúdo é adequado ao destinatário.

Os resultados são agrupados por fonte. A prévia mostra a entidade quando o GLPI fornece essa informação. Para modelos com nomes idênticos, a entidade também aparece na lista.

**Criar conteúdo:** **+ Novo** lista apenas as ações permitidas. Se houver uma única ação, o formulário se abrirá diretamente. Para modelos, selecione a entidade e informe um título e um texto. Quando possível, a entidade do chamado já vem selecionada. **Salvar** apenas cria o modelo. **Salvar e inserir** também insere o conteúdo na posição do cursor. Nenhuma das ações altera o status ou envia mensagens.

Escolha **A partir da resposta atual** ou **A partir da nota privada atual** para começar com seu rascunho. Essa opção não aparece se o rascunho estiver vazio. Se você destacou um trecho antes de abrir o seletor, escolha um tipo de modelo ou artigo em **Seleção**, **Resposta inteira** ou **Nota privada inteira**. Notas privadas exigem confirmação. Revise o texto simples e remova informações confidenciais e dados pessoais. **Salvar** cria o modelo sem inserir o texto novamente. **Voltar à pesquisa** retorna aos resultados anteriores.

Os **artigos da base de conhecimento** são salvos sem público definido e não são marcados como FAQ. Use **Abrir artigo** para gerenciar a visibilidade no GLPI. Dependendo das permissões, a prévia permite editar o artigo em uma nova aba ou **Relatar um erro** salvando um comentário no artigo. Leitores com acesso aos comentários podem vê-lo. Isso não abre um chamado nem garante o envio de uma notificação.

---

## 2. Anexar arquivos e incluir o histórico do chamado

Os novos arquivos pertencem apenas a esta resposta. Após 24 horas da abertura da resposta, a próxima limpeza remove os arquivos não utilizados. Os anexos enviados continuam disponíveis.

A prévia e o e-mail omitem as cópias do histórico marcadas automaticamente nas respostas anteriores. As citações manuais, os textos antigos sem marcação e as mensagens completas do chamado são preservados.

### Adicionar novos arquivos ou capturas de tela

- Clique em **Anexar arquivos** ou arraste e solte os arquivos na área de upload.
- Para inserir uma imagem diretamente no texto, cole uma captura de tela ou use o botão de imagem do editor.
- Após o envio, os arquivos carregados são salvos automaticamente no chamado para que você ou um colega possa reutilizá-los em outras respostas.

### Reutilizar arquivos que já estão no chamado

Em **Arquivos do chamado**, passe o ponteiro do mouse sobre um arquivo de texto simples ou uma imagem compatível, ou use o teclado para colocar o foco no arquivo e ver a prévia. Selecione os arquivos e pressione **Esc** para fechar o seletor.

Use **Arquivos do chamado** para anexar arquivos que já foram carregados neste chamado ou em respostas públicas. Arquivos de notas internas privadas **nunca** aparecem aqui, o que evita enviá-los a clientes por engano.

### Incluir a conversa anterior

Ative **Incluir histórico** para citar a conversa pública anterior abaixo da sua mensagem.

- Notas internas privadas e seus anexos **nunca** são incluídos.
- Mesmo assim, revise a conversa antes de ativar a opção. Uma resposta pública anterior pode conter detalhes que você não queira compartilhar com novos destinatários.

---

## 3. Escrever uma nota interna

Quer deixar uma nota que só a equipe possa ver? Clique em **Nota interna** na parte inferior do chamado ou mude para **Nota interna** no editor.

![Editor de nota interna no painel de um chamado do GLPI com aviso de privacidade e botão Adicionar nota interna](https://raw.githubusercontent.com/wiki/rgruenewald/glpi-superpowers/images/v3/ticketmailer-note-en.png)

- Notas internas **não têm campos de destinatários de e-mail** e **nunca são enviadas a clientes**.
- Uma faixa amarela lembra que só usuários autorizados podem ver a nota.
- Você pode alternar entre **E-mail** e **Nota interna** enquanto o chamado estiver aberto. Os dois textos permanecem separados.
- Clique em **Adicionar nota interna** para salvá-la na linha do tempo.

> **Observação:** as notas internas seguem as regras habituais de notas privadas do GLPI. Dependendo das configurações do GLPI na sua empresa, os colegas que acompanham o chamado ainda podem receber uma notificação padrão do GLPI sobre a nota.

---

## 4. Escolher o status do chamado

Antes de clicar em **Enviar** ou **Adicionar nota interna**, confira o **Status após a ação**:

- **Status atual / Sem alteração:** mantém o chamado no status atual.
- **Pendente:** útil quando você aguarda uma resposta do cliente. O administrador pode deixar esta opção pré-selecionada para e-mails.
- **Em atendimento:** coloca o chamado em atendimento ativo, se você tiver permissão.
- **Solucionado:** no caso de e-mail, o Ticketmailer só salva a solução depois de enviar a mensagem e registrá-la na linha do tempo. Se o GLPI informar que a mudança de status falhou, verifique e corrija o status do chamado separadamente. **Não reenvie o e-mail.**

Se outra pessoa atualizar o status do chamado enquanto você escreve, o GLPI pedirá que você recarregue a página primeiro para não sobrescrever a alteração.

---

## 5. Aviso sobre a própria caixa de e-mail do GLPI

O Ticketmailer avisa quando um destinatário corresponde ao endereço de e-mail usado como login de um coletor ativo do GLPI. Uma mensagem para essa caixa pode voltar ao GLPI e gerar um ciclo. A verificação não detecta apelidos, encaminhamentos ou caixas cujo login não é um endereço de e-mail.

1. Confira o endereço e remova-o se tiver sido adicionado por engano.
2. Só confirme a exceção e envie se realmente quiser mandar um e-mail para esse endereço.

---

## 6. Verificar se o e-mail foi enviado

Clique uma vez em **Enviar** e aguarde a confirmação. O envio é imediato. Não há novas tentativas automáticas em segundo plano.

Se tiver dúvidas sobre o envio de uma mensagem, abra a guia **Registro de envios de e-mail** do chamado:

| Resultado | Significado | O que fazer |
| --- | --- | --- |
| **Não confirmado** | O envio não foi confirmado. | Consulte o administrador antes de tentar novamente. |
| **Enviado / Registrado** | O e-mail foi entregue ao servidor de e-mail e adicionado à linha do tempo do chamado. | Se apareceu um aviso de status, confira separadamente o status do chamado. |
| **Falha** | Não foi possível enviar o e-mail. | Confira a mensagem de erro ou peça ajuda ao administrador. |
| **Enviado / Pendente** ou **Enviado / Falha** | O servidor de e-mail aceitou a mensagem, mas a entrada na linha do tempo ainda está pendente ou incompleta. | **Não clique novamente em Enviar**, ou o cliente receberá o e-mail duas vezes. Peça ao administrador para verificar o chamado. |

---

## 7. Iniciar uma conversa por e-mail sem um chamado existente

Precisa entrar em contato com alguém por e-mail e abrir um chamado ao mesmo tempo?

![Página Novo e-mail do GLPI com seleção da entidade remetente, campos Para, Cc e Cco, assunto, editor de texto formatado e área de upload de anexos](https://raw.githubusercontent.com/wiki/rgruenewald/glpi-superpowers/images/v3/ticketmailer-new-email-en.png)

1. Clique em **Novo e-mail** na barra de navegação superior ou em **Assistência → Novo e-mail**. *(Se o administrador ativou **Somente Ticketmailer**, basta clicar em **Criar chamado**.)*
2. Escolha o **Remetente**, ou seja, o departamento ou a entidade em nome de quem você escreve.
3. Informe pelo menos um destinatário em **Para**, escreva o assunto e a mensagem e anexe os arquivos necessários.
4. Confira a assinatura e clique uma vez em **Criar chamado e enviar**.

O GLPI cria o chamado automaticamente, vincula os destinatários de **Para** como requerentes e os de **Cc** como observadores e envia seu e-mail como primeira mensagem. A qualquer momento antes do envio, clique em **Cancelar** para sair sem criar um chamado.

---

## Precisa de ajuda?

- [Guia da Área de trabalho de chamados](https://github.com/rgruenewald/glpi-superpowers/wiki/Ticketworkspace-PT-BR): trabalhar com filas, filtros, lista de trabalho, tarefas e documentos
- [Notificações para agentes](https://github.com/rgruenewald/glpi-superpowers/wiki/Agentnotifications-PT-BR): ativar alertas pessoais por e-mail sobre atividades nos chamados
- [Solução de problemas](https://github.com/rgruenewald/glpi-superpowers/wiki/Troubleshooting-PT-BR): o que fazer se um botão não aparecer ou o envio falhar
- [Guia do administrador](https://github.com/rgruenewald/glpi-superpowers/wiki/Administrator-Guide-PT-BR): referência de configuração para administradores de TI
