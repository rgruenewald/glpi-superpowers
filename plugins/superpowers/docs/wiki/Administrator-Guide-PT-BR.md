# Guia do administrador

[Home](https://github.com/rgruenewald/glpi-superpowers/wiki/Home) · [Instalação](https://github.com/rgruenewald/glpi-superpowers/wiki/Installation-PT-BR) · [Guia do usuário](https://github.com/rgruenewald/glpi-superpowers/wiki/User-Guide-PT-BR) · [Solução de problemas](https://github.com/rgruenewald/glpi-superpowers/wiki/Troubleshooting-PT-BR)

[English](https://github.com/rgruenewald/glpi-superpowers/wiki/Administrator-Guide-EN) · [Deutsch](https://github.com/rgruenewald/glpi-superpowers/wiki/Administratorhandbuch-DE) · [Français](https://github.com/rgruenewald/glpi-superpowers/wiki/Administrator-Guide-FR) · [Español](https://github.com/rgruenewald/glpi-superpowers/wiki/Administrator-Guide-ES) · [Italiano](https://github.com/rgruenewald/glpi-superpowers/wiki/Administrator-Guide-IT)

Referência técnica de configuração para administradores que usam o **GLPI Superpowers 4.x** no GLPI 12.0.x (PHP ≥ 8.3).

---

O plugin segue o idioma definido nas preferências do usuário do GLPI. Estão disponíveis inglês (EN), alemão (DE), francês (FR), espanhol (ES), italiano (IT) e português do Brasil (PT-BR). Para outros idiomas, o plugin usa o inglês. Não é preciso configurar o idioma do plugin separadamente.

## Configurar módulos

Com permissão de atualização (`UPDATE`) da configuração, acesse **Configurar → Plugins → GLPI Superpowers** (`front/config.php`). Em uma nova instalação, os **oito módulos** começam **desativados**.

![Sete módulos, apenas Ticket Workspace ativo](https://raw.githubusercontent.com/wiki/rgruenewald/glpi-superpowers/images/v3/module-hub-en.png)

- Clique em um cartão para configurar suas opções. Use o botão no cartão para ativar ou desativar o módulo imediatamente.
- Desativar um módulo suspende seus hooks e sua interface, mas preserva todas as configurações. Recarregue as páginas abertas no navegador após alterar os módulos.
- **Configuração necessária** indica que o módulo está desativado. Ativar uma visualização, um recurso de navegação ou uma identidade visual personalizada ativa o módulo correspondente se todos os requisitos forem atendidos.
- Basta ativar o minipainel para ativar a Área de trabalho de chamados. Desativar o módulo na visão geral não altera a configuração global do painel do GLPI.
- Alterar recursos existentes ou perfis, por si só, não ativa um módulo. Use o botão na visão geral dos módulos. Nas páginas de detalhes, você também pode selecionar **Ativo** ou **Inativo** ao lado do título para mudar o estado do módulo.
- Ao selecionar um recurso sem perfis atribuídos, a lista se abre. A seleção do primeiro perfil salva as duas escolhas juntas. Para remover o último perfil, é preciso confirmar: o recurso volta ao padrão do GLPI ou, se não restar nenhum recurso utilizável, o módulo é desativado.
- A seleção de perfis controla **apenas a disponibilidade na interface**. Ela nunca concede permissões sobre chamados, entidades ou pesquisas no GLPI.

### Desempenho

Na página inicial e na lista de chamados, o GLPI agrupa atualizações pendentes quando o painel volta a aparecer. Ative a atualização automática no GLPI como de costume. O carregamento inicial, as ações manuais e a pesquisa não mudam.

Se mudar de perfil ou entidade em outra aba, recarregue esta página. O novo perfil pode não ter acesso ao painel anterior.

**Lista de chamados do Workspace: intervalo de atualização após um minuto de inatividade (segundos)**: O padrão é 15 segundos. Com 30, 60 ou 120 segundos, a lista (incluindo pesquisas salvas) verifica se há atualizações pendentes ao voltar à aba ou mover o ponteiro. A edição e a seleção continuam pausando a atualização. Com esses intervalos maiores, a atualização também é pausada enquanto o foco do teclado está nos resultados. A seção ativa expandida do menu vertical, por si só, não pausa a atualização.

Quando a ampliação da janela abre automaticamente a barra lateral do Workspace, ela solicita as pesquisas de chamados salvas uma única vez. O GLPI conta os resultados como de costume.

O diagnóstico verifica o PHP OPcache e o modo de depuração da sessão. A medição local opcional também abrange detalhes dos chamados, pesquisa global e base de conhecimento. Medir o carregamento localmente para todos os usuários. Com o módulo ativo, recarregue a página inicial e abra “Carregamento” no rodapé (somente administradores). Sem armazenamento ou envio.

Os dois tempos contam desde o início da navegação. Não os some. A contagem inclui arquivos em cache e pode estar incompleta. Esses valores não indicam quando foi possível usar a página. Compare várias recargas da mesma página com o mesmo perfil e cache semelhante. A desativação entra em vigor no próximo carregamento completo. `window.superpowersTiming`: `responseMs`, `loadMs`, `resources`.

Com 30, 60 ou 120 segundos, as consultas automáticas também pausam quando a lista está fora da área visível. O script de pesquisa ou dos campos de detalhes é pré-carregado conforme a tela. Com a medição local, `performance.getEntriesByName("superpowers:workspace-ready")[0]?.startTime` no console do navegador indica os milissegundos desde a navegação até a primeira verificação bem-sucedida: o campo de pesquisa ou o botão de detalhes está inicializado, visível e acessível no centro. Sem sucesso, não há valor. Isso não mede a página inteira nem a latência de um clique.

Somente a página de configurações de desempenho verifica se o PHP OPcache está cheio, se o PHP pode gravar no diretório de cache local do GLPI, se o log geral de consultas está ativo e se há ações automáticas em espera no modo GLPI. Em espera não significa em atraso. Confira o agendador do sistema antes de mudar para o modo CLI. A verificação não testa caches remotos nem a execução pela CLI. Sem permissões ou informações suficientes, o estado permanece desconhecido.

### Navegação e aparência

- **Menu e layout:** defina a posição do menu da interface central do GLPI (`À esquerda` ou `No topo`). Essa opção atualiza o padrão do sistema, mas as preferências pessoais têm prioridade.
- **Cabeçalho e navegação:** escolha **Superpowers** ou **Padrão do GLPI** por perfil.
  - **Compacto** reúne atalhos fixados, pesquisa global (`Ctrl+K` / `⌘K`) e **Novo e-mail** em uma única linha no topo. **Expandido** mantém uma segunda linha.
  - Fixe atalhos do menu principal do GLPI usando **+** ou reordene-os arrastando e soltando (`Alt + ←/→`). Só aparecem itens permitidos pelo perfil do usuário. **Menu do GLPI** sempre oferece acesso alternativo ao menu nativo.
- **Logotipo e cores:** envie um logotipo PNG, JPG ou WebP de até 2 MB ou importe-o uma única vez por uma URL HTTPS direta. Só uma cópia local redimensionada em PNG é armazenada. Escolha um formato retangular, arredondado ou circular e configure as paletas de cores do **Modo claro** e do **Modo escuro** com avisos de contraste integrados.
- **Página inicial e links:** defina por perfil, de forma independente, o destino do logotipo e a página inicial do agente, exibida uma vez por sessão (`Visão geral dos chamados` ou `Padrão do GLPI`). Para a **Visão geral dos chamados**, o GLPI Superpowers usa a primeira opção disponível: a pesquisa padrão pessoal do agente, a pesquisa compartilhada configurada, a predefinição de filtro configurada ou a lista padrão de chamados. Links diretos para chamados continuam abrindo o chamado.

### Regras de chamados

As alterações nas regras são salvas imediatamente. Ative o módulo separadamente. Elas valem no servidor para todas as entidades, independentemente do Ticket Workspace. Por padrão, nada muda no GLPI.
![Regras de abertura, respostas de observadores, fechamento e rejeição](https://raw.githubusercontent.com/wiki/rgruenewald/glpi-superpowers/images/v3/ticket-rules-en.png)


- Proteja a data de abertura após a criação. As exceções seguem o perfil ativo sem conceder permissões.
- Respostas públicas de observadores sem outro papel podem manter o chamado pendente ou retomar o atendimento (Novo sem atribuição). Notas privadas ficam de fora.
- Selecione os tipos de solução para fechamento imediato sem alterar o prazo da entidade.
- Para uma recusa explícita no formulário do GLPI, selecione os tipos de solução e o status: Novo, Em atendimento ou Fechado. As atribuições não mudam. Sem seleção ou para respostas comuns vale o padrão do GLPI. Não há recusa após o fechamento.

### Guias dos outros módulos

- [Área de trabalho de chamados](https://github.com/rgruenewald/glpi-superpowers/wiki/Ticketworkspace-PT-BR#para-administradores): barra lateral da visão geral, predefinições de filtros padrão, grupos de pesquisa em JSON, detalhes do chamado e transferência controlada entre entidades
- [Base de conhecimento](https://github.com/rgruenewald/glpi-superpowers/wiki/Knowledgebase-PT-BR#para-administradores): visualização simplificada para leitura de artigos e FAQ
- [Notificações para agentes](https://github.com/rgruenewald/glpi-superpowers/wiki/Agentnotifications-PT-BR#para-administradores): alertas opcionais de eventos de chamados enviados pela fila e modelos do GLPI

---

## Proteção antispam

Como Super-Admin, ative a proteção e pause a coleta. Dedique um coletor GLPI com porta explícita, **Superpowers IMAP**, TLS com validação do certificado, UIDPLUS e From como requerente. Antes de regras conflitantes ou dinâmicas, crie uma regra com um único critério de igualdade a este coletor. Atribua a entidade apenas no GLPI. Novos coletores Superpowers IMAP são filtrados automaticamente. Exclua coletores em **Exceções**. Verifique as exceções após mudanças de caixa ou entidade. O roteamento ambíguo interrompe a coleta. O IMAP padrão ignora o filtro. Use pastas diferentes para mensagens recebidas, aceitas e recusadas. Cada lote verifica todo o registro de auditoria. Monitore o tempo de coleta à medida que o registro cresce.

Use apenas regras de recusa sem resposta. Pause a coleta antes de alterar regras. As mensagens em quarentena contam para o limite compartilhado de coleta. Se o registro do mailgate indicar uma importação interrompida, pause o receptor. Compare UIDVALIDITY e UID com a caixa postal e confira chamados e acompanhamentos antes da recuperação manual. A mensagem permanece na caixa e não é importada novamente de forma automática.

Cada ciclo de coleta considera as mensagens presentes no início do ciclo. As novas mensagens entram no ciclo seguinte. Assim, é possível verificar novamente as mensagens ilegíveis mesmo com a chegada constante de novos e-mails.

As exceções são salvas automaticamente. O Superpowers usa From sem autenticá-lo. Filtre remetentes falsos no servidor de e-mail. Respostas diretas de participantes autorizados pelo GLPI em um chamado aberto da mesma entidade ignoram o bloqueio. O número do chamado não basta.

Só os Super-Admins gerenciam domínios, proteção prioritária, restauração, exclusão definitiva e auditoria separada. Uma cadeia danificada impede a gravação no registro. A restauração completa do banco não é detectável localmente. Monitore **SpamRetention**: os originais criptografados, mesmo liberados, são excluídos após 30 dias por padrão (1–365). Pause a coleta e resolva importações pendentes antes de desativar o módulo. O GLPI coletará e-mails sem filtro. Volte para IMAP antes de desativar todo o plugin. A desinstalação exclui os dados do plugin.

Só superadministradores podem gerenciar curingas nas duas listas. A proteção tem prioridade. Exemplos de domínio inteiro, prefixo, subdomínios e terminações diferentes: `*@example.org`, `news-*@example.org`, `*@*.example.org`, `*@example.*`.

Superadministradores definem o prazo de retenção na quarentena.

![Remetentes bloqueados](https://raw.githubusercontent.com/wiki/rgruenewald/glpi-superpowers/images/v3/spam-list-en.png)

## Ticketmailer: escopo e permissões

O Ticketmailer é um **cliente de envio de e-mails no contexto de chamados**, não uma caixa de entrada nem uma fila de notificações. Ele não tem leitor IMAP, armazenamento permanente de rascunhos, fila de envio ou configurações SMTP próprias. As respostas recebidas dependem dos coletores de e-mail existentes no GLPI.

- **Envio de respostas:** exige a interface central, acesso à entidade, permissões de leitura e atualização do chamado (`READ` e `UPDATE`), permissão para criar acompanhamentos e um perfil e uma política de resposta compatíveis.
- **Novo e-mail para iniciar uma conversa:** exige a interface central e as permissões `CREATE`, `READ` e `UPDATE` para chamados na entidade remetente selecionada.
- **Auditoria e anexos:** consultar o registro de envios, ver os detalhes das mensagens ou baixar anexos armazenados exige `Ticket::canViewItem()`.
- **Administração:** exige a permissão `UPDATE` para a configuração do GLPI.

---

## Transporte de saída e definição do remetente

- Configure e teste o SMTP nas configurações de e-mail do próprio GLPI. O Ticketmailer envia diretamente pelo `GLPIMailer` e **nunca** encaminha os e-mails redigidos no editor pela fila de notificações do GLPI.
- Cada envio validado realiza **exatamente uma tentativa por SMTP**, sem repetição automática.
- **Respostas:** a entidade do chamado determina o endereço e o nome do remetente (`From`).
- **Novo e-mail:** o usuário escolhe uma entidade remetente autorizada. Ela determina o endereço `From`, a entidade do chamado, o modelo e a assinatura sem mudar a entidade ativa do usuário no GLPI.

---

## Modelos por entidade, assinaturas e política de resposta

Em **Ticketmailer → Respostas e linha do tempo**, atribua os perfis da interface central que podem usar o Ticketmailer. Os demais perfis mantêm as ações nativas de chamados do GLPI.

Se necessário, ative ali a opção **Resposta pública sem e-mail**. Ela vem desativada em novas instalações.

Em **Ações e campos**, você pode fixar **Solução** e **Solicitar aprovação**. Ambas vêm desativadas por padrão. Só podem aparecer ações permitidas pelo GLPI para o chamado e não ocultadas em Detalhes do chamado. **Entidades superiores na lista de remetentes** mostra o caminho da entidade sem alterar os remetentes disponíveis.

Em **Modelo por entidade** e **Abertura de chamados**, os resultados são atualizados enquanto você digita. A pesquisa abrange todas as entidades acessíveis e mostra até 20 resultados por página. Alterar um modelo atualiza automaticamente o modelo efetivo da entidade e das subentidades visíveis que o herdam.

| Configuração | Finalidade |
| --- | --- |
| **Modelo de notificação** | Fornece o assunto inicial e a assinatura editável, sem ativar o envio pelo sistema de notificações. |
| **Assinatura** | Assinatura em texto formatado com conteúdo sanitizado e variáveis compatíveis. Se estiver vazia, o sistema procura uma assinatura nas entidades superiores. |
| **Pré-selecionar “Pendente” nas respostas** | Define **Status após a ação** como **Pendente** por padrão, quando permitido. |
| **Entrada mais recente primeiro na linha do tempo** | Controla a ordem de exibição da linha do tempo. |
| **Política de resposta por perfil** | Define a política de resposta do perfil. |

### Ordem de prioridade da política de resposta

Ordem de avaliação: **combinação exata de entidade e perfil** → **padrão da entidade** → **padrão global (`Disponível`)**.

Os três valores salvos `Disponível`, `Em destaque` e `Ocultar ação nativa` são mantidos por compatibilidade. Eles não alteram a exibição do botão de resposta.

**Mostrar botão Responder** está ativado por padrão. Quem pode responder com o Ticketmailer vê o botão **Responder** do Ticketmailer no lugar da opção nativa do menu do GLPI. Desative essa configuração para manter a opção nativa. A política de resposta não substitui essa configuração.

---

## Modo de abertura manual de chamados

Em **Ticketmailer → Abertura de chamados**, defina o **Padrão global** para entidades existentes e novas. A opção inicial é **Padrão do GLPI**. As exceções existentes são preservadas: o perfil tem prioridade sobre a entidade, e a entidade sobre o padrão global. Para remover uma exceção, selecione **Padrão global** para a entidade ou **Padrão da entidade** para o perfil.

- **`Padrão do GLPI` (padrão):** mantém a ação nativa **Criar chamado** separada de **Novo e-mail**.
- **`Somente Ticketmailer`:** direciona **Criar chamado** da interface central e **Adicionar** da lista de chamados ao editor do Ticketmailer (`front/new.php`). Bloqueia a abertura pelo formulário nativo da interface central e a criação rápida pelo Kanban. O autoatendimento, os coletores de e-mail, as APIs e a abertura automática não são afetados.
  - *Antes de ativar:* teste primeiro com um perfil os endereços de remetente, o SMTP, as permissões para criar, ler e atualizar chamados e os campos obrigatórios do modelo de chamado.

---

## Destinatários, proteção contra envios a coletores e regras da linha do tempo

- **Valores padrão:** requerentes → `Para`; observadores → `Cc`. Os responsáveis **não** são adicionados automaticamente. Limite de **50 entradas no total** entre `Para`, `Cc` e `Cco`. Respostas podem ter apenas Cco. **Novo e-mail** exige ao menos um destinatário em `Para`. O servidor rejeita entradas malformadas.
- **Proteção contra envios a coletores (sem garantia de detecção):** compara os destinatários normalizados com os valores de `glpi_mailcollectors.login` dos coletores ativos que sejam endereços de e-mail válidos. Em caso de correspondência, exige confirmação explícita protegida contra CSRF. Apelidos, encaminhamentos e logins de coletores que não sejam endereços de e-mail **não** são detectados.
- **Linha do tempo e `_disablenotif=1`:** após o envio bem-sucedido por SMTP, o sistema cria um `ITILFollowup` público com `_disablenotif=1` para que o GLPI não distribua uma notificação duplicada por e-mail.
- **Notas internas:** usam o formulário nativo de `ITILFollowup` privado do GLPI no mesmo painel, sem passar pelo SMTP nem pela auditoria do Ticketmailer. **As notificações nativas de acompanhamentos privados continuam valendo.**
- **Anexos:** os arquivos carregados e enviados são armazenados em `GLPI_PLUGIN_DOC_DIR/superpowers/` e vinculados como documentos do chamado no GLPI, sem notificações de vinculação. Os links de download exigem `Ticket::canViewItem()`.
- **Resultados incompletos:** o envio (`status=sent`) e o registro na linha do tempo (`timeline_status=recorded`) são acompanhados separadamente. Se o SMTP aceitar a mensagem, mas a criação do acompanhamento ou a vinculação de documentos falhar, o resultado será **incompleto** e não haverá nova tentativa por SMTP.

---

## Privacidade, retenção e desinstalação

> **Visibilidade intencional de Cco:** os endereços completos em Cco são armazenados e ficam visíveis para **qualquer usuário com acesso de leitura ao chamado**, tanto no acompanhamento da linha do tempo quanto nos detalhes protegidos da auditoria. Os endereços em Cco só são omitidos dos cabeçalhos visíveis `To`/`CC` do e-mail enviado. Avalie essa condição com os responsáveis pelos dados antes da implantação.

- **Dados armazenados:** o banco de dados do GLPI guarda listas de destinatários, assunto, corpo sanitizado em HTML e texto simples, metadados dos anexos, resultados de auditoria (`glpi_plugin_superpowers_logs`), configuração dos módulos e preferências dos usuários. Os arquivos enviados ficam em `GLPI_PLUGIN_DOC_DIR/superpowers/` e nos documentos do GLPI. Inclua o banco de dados e os arquivos nos backups. Não há exclusão automática por prazo de retenção.
- **Desativar ou desinstalar:** a desativação mantém todas as tabelas. A desinstalação **exclui todas as tabelas do plugin, inclusive o registro de auditoria**. Exporte o histórico de auditoria necessário antes de desinstalar. Consulte [Instalação e atualização](https://github.com/rgruenewald/glpi-superpowers/wiki/Installation-PT-BR).
