# Notificações para agentes

[Home](https://github.com/rgruenewald/glpi-superpowers/wiki/Home) · [Área de trabalho de chamados](https://github.com/rgruenewald/glpi-superpowers/wiki/Ticketworkspace-PT-BR) · [Guia do administrador](https://github.com/rgruenewald/glpi-superpowers/wiki/Administrator-Guide-PT-BR)

[English](https://github.com/rgruenewald/glpi-superpowers/wiki/Agentnotifications-EN) · [Deutsch](https://github.com/rgruenewald/glpi-superpowers/wiki/Agentnotifications-DE) · [Français](https://github.com/rgruenewald/glpi-superpowers/wiki/Agentnotifications-FR) · [Español](https://github.com/rgruenewald/glpi-superpowers/wiki/Agentnotifications-ES) · [Italiano](https://github.com/rgruenewald/glpi-superpowers/wiki/Agentnotifications-IT)

Com as **Notificações para agentes**, cada agente de suporte escolhe quando receber um breve alerta por e-mail sobre atividades nos chamados, como a abertura de um chamado, uma resposta do cliente ou uma nova atribuição.

---

## Para agentes: como ativar os alertas por e-mail

Todas as notificações ficam **desativadas por padrão**. Você só recebe os alertas que ativar.

1. Clique no seu avatar no canto superior direito e abra **Preferências** (configurações pessoais).
2. Abra a guia **Notificações de chamados**.
3. Para cada entidade (departamento), ative os alertas desejados:
   - **Novos chamados**: um chamado foi aberto.
   - **Respostas a chamados não atribuídos**: um cliente respondeu a um chamado que ainda não foi atribuído a uma pessoa.
   - **Respostas a chamados atribuídos**: um cliente respondeu a um chamado atribuído a você.
   - **Atribuições de chamados**: um chamado acabou de ser atribuído a você.

As alterações entram em vigor imediatamente. As subentidades herdam automaticamente as configurações da entidade superior, a menos que você defina outras configurações para elas.

Se você alterar opções diferentes em várias janelas, ambas as alterações serão mantidas. Em caso de conflito, nenhuma alteração dessa tentativa será salva. Recarregue a página e confira as configurações antes de tentar novamente.

**Alterar várias entidades:** o número ao lado de cada entidade indica quantos dos quatro alertas estão ativos. Abra **Alterar notificações de várias entidades**, selecione as entidades e escolha uma predefinição. Só a ação **Aplicar predefinição** substitui as quatro opções. Escolha entre suas atribuições e respostas ou novos chamados e respostas a chamados não atribuídos. **Usar configurações herdadas** remove sua configuração específica. Se não houver configuração na entidade superior, os alertas ficarão desativados. A opção **TODAS** desativa os alertas de todas as entidades listadas, mesmo sem seleção. As regras nativas do GLPI não mudam.

![Guia pessoal Notificações de chamados nas preferências do GLPI, com as quatro opções de notificação por entidade](https://raw.githubusercontent.com/wiki/rgruenewald/glpi-superpowers/images/v3/agent-notifications-prefs-en.png)

**O que você vai receber:**
- A mensagem padrão contém um breve alerta e um link para o chamado. A redação depende do modelo. O módulo **não fornece o texto do chamado nem anexos**.
- O módulo exclui suas próprias ações, notas privadas e respostas de pessoas com permissão para atualizar chamados ou com um perfil de agente habilitado na entidade do chamado.
- Para receber alertas de atribuições pessoais e de respostas de clientes aos seus chamados, você também precisa ter as notificações ativadas na sua atribuição no chamado. Uma atribuição silenciada continua sendo uma atribuição. Para os alertas de respostas de clientes, chamados atribuídos apenas a um grupo contam como **não atribuídos**.

---

## Para administradores

O módulo Notificações para agentes usa a **fila de notificações nativa do GLPI** e nunca envia e-mails redigidos no Ticketmailer.

### 1. Ativar o módulo e selecionar perfis
1. Verifique a configuração de e-mail do GLPI e a tarefa cron ou ação automática das notificações em fila.
2. Com permissão para atualizar a configuração, acesse **Configurar → Plugins → GLPI Superpowers**.
3. Abra o cartão **Notificações para agentes** e selecione apenas perfis da interface central autorizados a ver os chamados recebidos.
4. Aguarde a indicação **Salvo**, ative o módulo **Notificações para agentes**, recarregue as páginas abertas e, se necessário, reinicie os processos de longa duração.

Ao selecionar um perfil, você disponibiliza a guia **Notificações de chamados** nas preferências desses usuários sem inscrevê-los automaticamente. As preferências existentes são preservadas se você desabilitar temporariamente um perfil ou desativar o módulo.

> **Atenção a conflitos:** o módulo Notificações para agentes funciona independentemente das regras de notificação nativas do GLPI e nunca as modifica. Se essas regras enviarem e-mails para os mesmos eventos, os agentes que ativaram os alertas poderão recebê-los em duplicidade. Revise as regras existentes antes da implantação.

### 2. Personalizar modelos de e-mail
O GLPI Superpowers cria quatro modelos de notificação de chamados no GLPI, um por evento. Em cada evento, escolha um modelo e clique em **Editar modelo** para personalizar no GLPI as traduções do assunto, do texto simples e do HTML.

- **Variáveis aceitas:** `##ticket.id##` e `##ticket.url##` (ou nenhuma). Por definição, esses modelos nunca recebem o texto do chamado, notas ou anexos.
- **Idioma:** os alertas seguem o idioma de cada destinatário no GLPI. Os modelos fornecidos incluem inglês (EN), alemão (DE), francês (FR), espanhol (ES), italiano (IT) e português do Brasil (PT-BR). Uma tradução regional personalizada tem prioridade, por exemplo, o francês do Canadá antes do francês da França. Se não houver tradução correspondente, vale o idioma padrão do modelo, que nos modelos fornecidos é o inglês. Sem um modelo utilizável, o destinatário recebe um aviso breve com um link para o chamado.
- **Modelos compartilhados:** editar um modelo usado também pelas regras nativas do GLPI afeta ambos os usos. Clone o modelo antes de editá-lo se quiser personalizar apenas um evento.
- **Atualização e desinstalação:** as atualizações preservam as alterações nos modelos. A desativação mantém as configurações e preferências. A desinstalação remove as configurações do plugin e as preferências dos usuários, mas mantém os modelos do GLPI e as mensagens já enfileiradas.
