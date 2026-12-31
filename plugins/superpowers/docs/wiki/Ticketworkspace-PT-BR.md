# Área de trabalho de chamados

[Home](https://github.com/rgruenewald/glpi-superpowers/wiki/Home) · [E-mails e notas internas](https://github.com/rgruenewald/glpi-superpowers/wiki/User-Guide-PT-BR) · [Guia do administrador](https://github.com/rgruenewald/glpi-superpowers/wiki/Administrator-Guide-PT-BR)

[English](https://github.com/rgruenewald/glpi-superpowers/wiki/Ticketworkspace-EN) · [Deutsch](https://github.com/rgruenewald/glpi-superpowers/wiki/Ticketworkspace-DE) · [Français](https://github.com/rgruenewald/glpi-superpowers/wiki/Ticketworkspace-FR) · [Español](https://github.com/rgruenewald/glpi-superpowers/wiki/Ticketworkspace-ES) · [Italiano](https://github.com/rgruenewald/glpi-superpowers/wiki/Ticketworkspace-IT)

A **Área de trabalho de chamados** facilita a busca, a organização e o atendimento dos chamados, tanto na visão geral quanto em cada chamado.

*Prefere uma apresentação rápida em vídeo? [Assista ao tutorial interativo de 1 minuto (narração em inglês)](https://github.com/user-attachments/assets/6ac4fc8b-823d-446f-b460-5f7150508c83).*

---

## Para agentes: trabalho diário com chamados

### 1. Encontrar chamados na visão geral

![Visão geral da Área de trabalho de chamados com navegação superior compacta, pesquisas salvas agrupadas na barra lateral esquerda, filtros rápidos e lista simplificada de chamados](https://raw.githubusercontent.com/wiki/rgruenewald/glpi-superpowers/images/v3/workspace-overview-en.png)

#### Barra lateral de pesquisas salvas
À esquerda da lista de chamados, os filtros ficam agrupados em seções que podem ser recolhidas, como **Meus chamados**, **Todos os chamados**, **Requer atenção** e **Arquivo**, com contagens em tempo real.

- Clique em um filtro para mudar de visualização imediatamente.
- Use **Localizar um filtro** para pesquisar rapidamente em listas longas de filtros.
- Recolha a barra lateral pelo botão no canto superior direito ou arraste a borda direita para redimensioná-la. Clique duas vezes na borda para restaurar a largura. O navegador memoriza a largura e os grupos recolhidos.

#### Pesquisa rápida, filtros, ordenação e agrupamento
- **Pesquisa global (`Ctrl+K` / `⌘K`):** acesse qualquer chamado ou item de menu pelo cabeçalho compacto.
- **Caixa de pesquisa:** a lupa inicia uma nova pesquisa em todos os chamados não excluídos que você pode ver. O funil restringe a pesquisa atual em todas as páginas. Digite `123` ou `#123` para localizar exatamente o chamado 123. Outros termos são pesquisados no título e na descrição. Clique em **×** para limpar.
- **Filtros rápidos:** restrinja a lista atual por status, responsável, requerente, prioridade ou intervalo de datas. Clique no **×** de um filtro ativo para removê-lo ou no **×** da barra de ferramentas para limpar todos os filtros rápidos. Quando possível, os filtros rápidos e a ordenação atualizam apenas a lista de resultados.
- **Seletor de entidade:** filtre por departamento ou entidade usando **Localizar entidade**. Clique em **×** para mostrar todas as entidades a que você tem acesso.
- **Ordenar e agrupar:** ordene por qualquer campo (clique novamente para inverter a ordem) ou agrupe os chamados por status, entidade, responsável, requerente, prioridade, categoria ou data. Clique no título de um grupo para recolhê-lo ou expandi-lo. Se o navegador não puder salvar as preferências, a ordenação mantém o agrupamento e a exibição do status. Ao redefinir a pesquisa, o GLPI pode aplicar o agrupamento da sessão atual já no primeiro carregamento.
- **Salvar sua própria pesquisa:** aplique os filtros, clique na **estrela** ao lado da caixa de pesquisa, informe um nome e clique em **Salvar**. Sua pesquisa pessoal aparece em **Minhas pesquisas**. Clique na estrela da linha para defini-la como visualização padrão ou na lixeira para excluir a pesquisa pessoal. Os chamados nunca são excluídos por essa ação.

#### Lista de chamados e prévia rápida
- Passe o ponteiro do mouse sobre uma linha, pressione Tab ou toque na linha em uma tela sensível ao toque para ver a descrição e os principais detalhes do chamado sem abri-lo. Pressione **Esc** para fechar a prévia.
- Clique em uma linha para abrir o chamado. O padrão da coluna de status é **Ícone e texto**. Use **Exibição do status** para mostrar só o texto, só o ícone ou, quando disponível, o ícone antes do assunto. Sua preferência salva tem prioridade.
- Use o rodapé para alterar a quantidade de chamados por página ou navegar entre as páginas.

---

#### Ações rápidas na lista de chamados

A barra afeta os chamados selecionados. O menu **…** da linha e o lápis afetam apenas esse chamado. As ações ficam em ordem alfabética em cada grupo. Por padrão, a transferência e a lixeira ficam na barra e a nota interna em **…**. As disposições salvas são mantidas. Para marcar spam, ative a proteção antispam e mova a ação para a barra nas configurações da lista. Ela também aparece no menu da linha conforme as permissões. Confira os números antes de confirmar.

- **Atribuir a mim** atribui o chamado a você se o GLPI permitir. As atribuições existentes são mantidas. Recarregue a página se outra pessoa tiver alterado o chamado primeiro.

Clique na imagem para ampliá-la. Arraste ações entre os grupos ou use a lista e as setas. A ordem alfabética vale por grupo. A prévia mostra a nova barra.

![Dois chamados selecionados e o menu separado do chamado 7](https://raw.githubusercontent.com/wiki/rgruenewald/glpi-superpowers/images/v3/quick-actions-en.png)

O Superpowers verifica cada chamado ao assumir, adicionar notas internas ou transferir para outra entidade. A prévia mostra o status final e as atribuições mantidas. Verifique alterações não confirmadas antes de tentar novamente. O GLPI informa o resultado das outras ações. A prévia também avisa se o chamado perderá a categoria.

Em **Ticket Workspace → Visão geral dos chamados**, ative separadamente a barra, o menu e a edição de campos, restrinja perfis e reordene ou oculte ações. As três opções vêm desativadas. As permissões do GLPI e as restrições de transferência continuam em vigor.

### 2. Trabalhar em um chamado

Cada cabeçalho mostra o tipo de entrada, a data e a hora e, em seguida, o autor. Um ícone e um texto distinguem os e-mails recebidos e enviados. Passe o mouse sobre o endereço para ver sua origem. Com os detalhes do chamado do Workspace ativos, o Superpowers armazena o endereço do campo “De” de cada novo e-mail importado até a exclusão definitiva da entrada ou do chamado. Isso não comprova a identidade. O solicitante atual e o endereço do perfil são indicados separadamente. Sem dados confiáveis, o remetente das respostas antigas permanece desconhecido.

As visualizações **Não lidos** e **Resposta necessária** da barra lateral abrangem todos os chamados que você pode ver nas entidades selecionadas. Os filtros rápidos restringem a pesquisa atual em todas as páginas. A ausência de uma contagem não significa que não haja resultados.

- Quando você abre um chamado e a mensagem relevante mais recente fica visível na aba ativa, o chamado é marcado como lido para você. Use o envelope para marcá-lo novamente como não lido. Ver a prévia, assumir o chamado ou recarregar a página não o marca como lido. Abri-lo de novo pode marcá-lo como lido. Os filtros pessoais de leitura exigem acesso aos detalhes personalizados do chamado. Uma nova mensagem pública de outro participante reconhecido volta a marcar o chamado como não lido. Só são armazenados os IDs do usuário, do chamado e do evento, não o conteúdo da mensagem.
- **Resposta necessária** mostra solicitações iniciais em aberto e respostas de clientes que precisam de retorno. **Ainda sem resposta pública** restringe a lista aos chamados que nunca tiveram uma resposta pública da equipe. Registros automáticos anônimos e notas internas não contam. A solicitação inicial conta quando seu autor é um requerente. O filtro considera os requerentes como clientes e reconhece como respostas da equipe as mensagens das pessoas atribuídas ao chamado ou os envios confirmados do Ticketmailer. Papéis ambíguos, autores desconhecidos e notas privadas não contam como respostas de clientes. Os papéis refletem as atribuições atuais. Nem sempre é possível distinguir ações automáticas feitas com uma conta pessoal.
- **Respostas de clientes não lidas** inclui chamados em aberto com uma resposta de cliente que você ainda não leu, mesmo que a equipe já tenha respondido depois disso.
- **Aguardando resposta** exige o status Pendente e uma resposta da equipe como último acompanhamento público. **Vencem hoje** verifica o prazo de solução. Já os filtros de tarefas usam o início agendado das suas próprias tarefas em aberto. Um aviso indica se houve respostas de clientes desde a última alteração da tarefa.
- Em **Opções do chamado → Exibição do chamado**, **Compacta** reduz o espaçamento, **Grande** amplia o texto das mensagens e os rótulos dos campos e **Padrão** restaura a visualização original. Se a opção de memorizar preferências estiver ativa, o navegador guarda essa escolha por usuário. Em **Detalhes do chamado**, os administradores podem informar um link HTTPS do manual para cada idioma: inglês (EN), alemão (DE), francês (FR), espanhol (ES), italiano (IT) e português do Brasil (PT-BR). O guia rápido usa o link correspondente ao seu idioma no GLPI. Se não houver um link correspondente, usa o link em inglês, caso esteja configurado.

Use **Opções do chamado** no canto superior direito para acessar visualizações do chamado, itens relacionados e ajuda. O menu de três pontos na parte inferior contém as ações do chamado.

Em **Opções do chamado → Visualização e ajuda → Primeiros passos**, escolha um tópico ou use **Avançar** para ler seis dicas curtas. **Fechar** ou **Esc** encerra o guia. Você pode reabri-lo a qualquer momento.

**Retomar mais tarde:** abra uma tarefa e escolha **Agendar uma data**. Os atalhos definem o início para hoje às 15h (somente antes das 15h) ou para as 9h de amanhã, daqui a três dias, uma ou duas semanas ou um mês. Se a data não existir no próximo mês, será usado o último dia desse mês. Verifique a data, a hora, a duração e o responsável antes de salvar. Você também pode informar uma data personalizada. **Remover agendamento** mantém a tarefa. Tarefas concluídas deixam de aparecer na lista de tarefas em aberto.

**Texto não enviado:** enquanto a visualização do chamado permanecer aberta, o Ticketmailer mantém separados os textos do e-mail e da nota interna quando você alterna entre os modos ou oculta o editor. **Descartar alterações** afeta os dois textos. Não é possível recuperá-los após mudar de chamado, recarregar a página, fechar a aba ou sofrer uma falha do sistema. Nada é enviado automaticamente.

![Detalhes na Área de trabalho de chamados com a lista de trabalho aberta à esquerda, linha do tempo da conversa no centro e barra lateral Detalhes à direita](https://raw.githubusercontent.com/wiki/rgruenewald/glpi-superpowers/images/v3/workspace-worklist-en.png)

#### Percorrer chamados com a lista de trabalho
Abra um chamado pela visão geral e clique em **Lista de trabalho** no canto superior esquerdo do cabeçalho.

- Quando disponível, a lista de trabalho substitui as setas de paginação. Escolha **Chamados** para voltar à visão geral completa. Enquanto estiver visível, o cartão **Tarefas em aberto** substitui o ícone adicional de lista.
- Use o alfinete para desafixar da parte inferior um formulário de resposta, nota privada, tarefa ou documento. O formulário passa a rolar junto com a linha do tempo. Clique de novo para fixá-lo.
- Os filtros da linha do tempo mostram primeiro os itens **Ativos** e depois os **Inativos**, em ordem alfabética dentro de cada grupo. **…** reúne outras ações do chamado.
- Em uma tarefa, use **Status após a ação** para escolher se deseja definir o chamado como **Pendente**. Em navegadores compatíveis, escolha **Captura de tela** e selecione uma fonte para anexar uma captura a uma resposta, nota privada ou tarefa. Confira o conteúdo antes de compartilhar.
- A lista de trabalho mostra até 100 chamados da página atual de resultados para que você possa passar ao próximo chamado sem voltar à lista.
- Pesquise pelo número ou título do chamado, filtre por status, atribuição ou prioridade alta e ordene ou agrupe diretamente no painel lateral. A pesquisa respeita os filtros ativos e pesquisa apenas na página atual de resultados. Digitar abre a seção de resultados. Limpar a pesquisa restaura o estado anterior da seção, expandida ou recolhida. Se não houver resultados, **Pesquisar na visão geral dos chamados** inicia uma nova pesquisa pelo mesmo termo em outra aba, mantendo seu rascunho na aba original.
- **Abertos recentemente** lista até dez chamados que você abriu nesta sessão. Pesquisas e filtros não alteram essa lista. Enquanto ela estiver expandida, seus chamados não se repetem nos resultados. Se aparecer **Todos os resultados estão listados acima**, procure os chamados correspondentes nessa lista.
- **Antes de mudar de chamado:** o Ticketmailer não salva rascunhos permanentes. Abra o próximo chamado em uma nova aba se precisar terminar de escrever mais tarde.

#### Editar detalhes do chamado
- Clique no **título do chamado** para editá-lo ali mesmo. **Enter** salva e **Esc** cancela.
- Mostre ou oculte a barra lateral direita **Detalhes** pelo canto superior direito do cabeçalho ou arraste a borda para redimensioná-la.
- **Salvamento automático:** alterações nos campos do chamado, como status, prioridade, categoria ou pessoas, são salvas automaticamente. Observe a confirmação no cabeçalho. Respostas, notas internas, tarefas, documentos e soluções só são salvos quando você clica no respectivo botão de salvar ou enviar.
- Por padrão, os registros técnicos de alterações ficam ocultos para facilitar a leitura da conversa. Mostre-os quando quiser em **Filtro da linha do tempo → Histórico**.

#### Respostas, tarefas, documentos e transferências
- **Resposta e nota interna:** escreva e-mails ou notas privadas logo abaixo da linha do tempo. Use **−** para minimizar e **×** para descartar. Consulte o [guia de e-mails e notas internas](https://github.com/rgruenewald/glpi-superpowers/wiki/User-Guide-PT-BR).
- **Tarefa:** novas tarefas são privadas por padrão. Adicione uma descrição e, se quiser, escolha **Agendar uma data** para definir o início e a duração. Clique em qualquer linha de **Tarefas em aberto** para editar a tarefa.
- **Documento:** arraste e solte um arquivo na área de upload, escolha a visibilidade e a categoria e clique em **Adicionar documento**.
- **Transferir chamado (se habilitado para você):** clique em **Entidade** na barra lateral Detalhes, escolha a entidade de destino, adicione uma nota privada de transferência se quiser e confirme. A prévia mostra quantas atribuições serão mantidas e o status resultante. Permanecem os técnicos autorizados a assumir chamados nas duas entidades e os grupos disponíveis para atribuição no destino. O status só muda para **Novo** se não restar nenhuma atribuição.

---

**E-mails encaminhados:** ative a sugestão nos detalhes do chamado (desativada por padrão). Com um cabeçalho claro, agentes autorizados podem ignorar o endereço ou confirmar um requerente adicional. O texto não comprova identidade. Confira endereço e histórico: as notificações são ativadas e a conta vinculada pode obter acesso. Sem uma conta única, visível e válida, só o endereço é adicionado. Os requerentes existentes permanecem.

**Transferências:** marque destinos com a estrela. Se o armazenamento estiver ativo, o navegador lembra por usuário os favoritos e os cinco últimos destinos usados com sucesso. Só aparecem destinos disponíveis, sem duplicação. A prévia continua obrigatória.

## Para administradores

Acesse **Configurar → Plugins → GLPI Superpowers**, clique no cartão **Área de trabalho de chamados**, configure as guias abaixo e ative o módulo. Recarregue as páginas abertas depois de fazer alterações.

### Acesso e visualizações
- **Visão geral dos chamados** e **Detalhes do chamado** são configurados de forma independente. Escolha **Área de trabalho de chamados** ou **Padrão do GLPI** em cada guia e atribua os perfis habilitados da interface central. O GLPI continua exigindo permissão de leitura dos chamados.
- Voltar para **Padrão do GLPI** ou desativar o módulo preserva todos os grupos de pesquisa, predefinições e atribuições de perfis.
- Configure a barra de navegação superior compacta, os atalhos, o logotipo e a página inicial dos agentes em [Navegação e aparência](https://github.com/rgruenewald/glpi-superpowers/wiki/Administrator-Guide-PT-BR#configurar-módulos).

### Barra lateral da visão geral e filtros padrão
- Em **Visão geral dos chamados → Barra lateral**, configure o layout compacto, as guias, as contagens em tempo real, o número mínimo de entradas para mostrar a pesquisa de filtros (padrão: 8) e a memorização da largura e da visibilidade por navegador.
- **Mostrar minipainel** ativa ou desativa a barra colorida de status do GLPI acima da lista de chamados. Isso atualiza o padrão do sistema, mas as preferências pessoais dos usuários continuam tendo prioridade. Ativar a barra ativa a Área de trabalho de chamados mesmo quando as duas visualizações de chamados usam os padrões do GLPI. É preciso confirmar a desativação do último recurso. O botão do módulo na visão geral não altera o painel.
- **Filtros de pesquisa:** ative ou desative qualquer um dos quatro grupos predefinidos ou das 26 predefinições integradas. Inicialmente, 13 estão ativas. A predefinição *Fechados* começa desativada. Arraste as alças ou use `Alt + ↑/↓` para reordenar as entradas de um grupo.
- **Pesquisas compartilhadas do GLPI:** arraste ou use **+** para atribuir pesquisas de chamados salvas e compartilhadas no GLPI a grupos predefinidos ou personalizados. **×** remove apenas a atribuição ao grupo.
  - **Atenção:** em **Gerenciar pesquisas compartilhadas do GLPI**, a ação **Excluir permanentemente** remove a pesquisa compartilhada e seus alertas para todos os usuários. A ação exige permissão de exclusão definitiva e não altera os chamados.
  - Outra opção é editar **Filtros de pesquisa (JSON)** diretamente. As alterações válidas são salvas automaticamente. Cada ID de pesquisa pode pertencer a um único grupo:

    ```json
    {"groups":[{"label":"Support","ids":[101,102]}]}
    ```

### Detalhes do chamado e transferência controlada
- Em **Área de trabalho de chamados → Detalhes do chamado**, configure a lista de trabalho, o layout da linha do tempo, a criação de tarefas privadas por padrão, o layout da barra de ações (botão direto, menu **…** ou ação oculta) e a ordem e a visibilidade dos grupos de campos. Campos obrigatórios e erros de validação permanecem sempre acessíveis.
- **Transferência de chamados:** nenhum perfil vem autorizado por padrão. Selecione explicitamente os perfis da interface central que podem transferir chamados em aberto para entidades fora do seu próprio escopo de leitura. Isso não concede acesso adicional de leitura às entidades de destino. Revise os ativos, contratos, fornecedores, OLAs ou SLAs vinculados antes de autorizar transferências entre entidades.
