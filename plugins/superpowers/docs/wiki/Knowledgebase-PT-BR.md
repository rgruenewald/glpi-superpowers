# Base de conhecimento

[Home](https://github.com/rgruenewald/glpi-superpowers/wiki/Home) · [Guia do administrador](https://github.com/rgruenewald/glpi-superpowers/wiki/Administrator-Guide-PT-BR)

[English](https://github.com/rgruenewald/glpi-superpowers/wiki/Knowledgebase-EN) · [Deutsch](https://github.com/rgruenewald/glpi-superpowers/wiki/Knowledgebase-DE) · [Français](https://github.com/rgruenewald/glpi-superpowers/wiki/Knowledgebase-FR) · [Español](https://github.com/rgruenewald/glpi-superpowers/wiki/Knowledgebase-ES) · [Italiano](https://github.com/rgruenewald/glpi-superpowers/wiki/Knowledgebase-IT)

O módulo **Base de conhecimento** facilita a leitura de artigos e perguntas frequentes (FAQ) sem alterar os textos armazenados, o processo de edição ou as permissões.

## Para leitores

A página inicial acrescenta uma pesquisa e atalhos acima do artigo inicial existente. **Meus favoritos** usa os favoritos do GLPI. **Abertos recentemente** lista até seis artigos visitados nesta aba, desde que estejam carregados na árvore de artigos atual. Listas vazias não aparecem. Use **Árvore de artigos** para mostrar ou ocultar a navegação do GLPI.

**Árvore de artigos** fica na extremidade esquerda da barra de ferramentas. Ao lado, **Todos os artigos** volta à visão geral sem filtros de artigos ativos. O menu de três pontos **Opções de artigos** inclui **Gerenciamento de artigos**, que abre a lista do GLPI com critérios avançados de pesquisa. **Ações** lista os comandos disponíveis em ordem alfabética. **Visibilidade** mostra a entidade e a configuração de subentidades. Use **Mostrar artigo inicial** para expandir um artigo inicial vazio, sem anexos nem subartigos. O conteúdo existente permanece visível.

A estrela ao lado do **título do artigo** adiciona ou remove o artigo dos favoritos. **Compartilhar** e **Editar** aparecem ao lado quando você tem permissão. O menu de três pontos ao lado do título agrupa os demais comandos em **Atividade**, **Acesso e publicação** e **Gerenciamento**, em ordem alfabética dentro de cada grupo.

Os filtros da barra de ferramentas restringem ao mesmo tempo a árvore, os atalhos e a pesquisa com prévia. Você pode continuar lendo o artigo aberto.

- **Todos**, **Internos** ou **FAQ**: artigos internos são os que não estão marcados como FAQ. Essa marcação, por si só, não determina o acesso. Somente leitores com acesso a artigos internos podem selecionar o tipo.
- **Entidade**: abra **Todas as entidades** para procurar uma entidade pelo nome ou selecioná-la na árvore. No mesmo menu, você pode incluir subentidades. O menu só aparece quando há várias entidades ativas. A seleção não altera a entidade ativa no GLPI nem as permissões de compartilhamento.
- A estrela **Somente favoritos** limita os resultados aos seus favoritos do GLPI. A estrela preenchida indica que o filtro está ativo.

Selecione **Todos** para limpar o filtro de tipo de artigo. Remova os filtros de entidade e favoritos pelo X abaixo da caixa de pesquisa. **Redefinir filtros** limpa todos os filtros. Eles valem nesta aba enquanto o perfil e as entidades ativas forem os mesmos.

Digite na caixa de pesquisa acima do artigo. A prévia aparece após uma breve pausa ou assim que você seleciona **Pesquisar**. A pesquisa usa os resultados do GLPI e mostra um trecho do texto. Use as setas para selecionar um resultado e pressione Enter ou escolha **Abrir artigo**. **Voltar aos resultados** repete a consulta anterior. Esc fecha a pesquisa. Para permitir o retorno aos resultados, o navegador guarda na aba a consulta e o ID do artigo, mas não o texto. Se o armazenamento do navegador estiver bloqueado, os itens recentes e o retorno aos resultados podem ficar indisponíveis.

Clique em uma imagem sem link ou escolha **Ampliar imagem** abaixo do texto. Esc fecha a imagem. Expanda as seções vazias de documentos e itens vinculados quando precisar.

- Se o artigo já começar com um título principal (`H1`), o título nativo duplicado do GLPI acima dele será ocultado automaticamente. Se não houver um título no início do artigo, o título padrão continuará visível.
- As informações da última atualização e os links dos autores passam para baixo do texto do artigo, deixando o conteúdo em destaque.
- A edição, o conteúdo dos artigos e as permissões de acesso não sofrem nenhuma alteração.

## Para administradores

Na visualização de artigos **Superpowers**, estas configurações se aplicam a todos os perfis selecionados, tanto na base de conhecimento quanto nas FAQ. As oito opções começam ativadas. Ao mudar para **Padrão do GLPI**, você mantém a seleção para uso futuro.

- **Página inicial:** escolha separadamente se deseja mostrar favoritos, artigos abertos recentemente e artigos para explorar. Ao desativar os artigos recentes, o Superpowers deixa de salvar IDs de artigos no histórico de leitura desta visualização.
- **Pesquisa e navegação:** ative separadamente a pesquisa com prévia e o botão da árvore de artigos. A pesquisa com prévia substitui a caixa de pesquisa da barra lateral. Os filtros de artigos da barra de ferramentas dependem dessa prévia. Desativá-la remove esses filtros e restaura a pesquisa do GLPI na barra lateral. Desativar o armazenamento dos termos de pesquisa na aba remove **Voltar aos resultados**, mas mantém as prévias disponíveis.
- **Leitura de artigos:** escolha se deseja recolher seções vazias de documentos e itens vinculados e se deseja ampliar imagens sem link com um clique.

Recarregue os artigos abertos após fazer alterações.

1. Com permissão para atualizar a configuração, acesse **Configurar → Plugins → GLPI Superpowers**.
2. Abra o cartão **Base de conhecimento**, escolha a visualização de artigos **Superpowers** e selecione os perfis que devem usá-la.
3. Ative o módulo **Base de conhecimento** e recarregue as páginas de artigos ou FAQ abertas.

Voltar para **Padrão do GLPI** ou desativar o módulo restaura imediatamente o layout original e preserva a seleção de perfis e todos os artigos.
