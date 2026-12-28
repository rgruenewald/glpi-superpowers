# Instalação e atualização

[Home](https://github.com/rgruenewald/glpi-superpowers/wiki/Home) · [Guia do administrador](https://github.com/rgruenewald/glpi-superpowers/wiki/Administrator-Guide-PT-BR) · [Solução de problemas](https://github.com/rgruenewald/glpi-superpowers/wiki/Troubleshooting-PT-BR)

[English](https://github.com/rgruenewald/glpi-superpowers/wiki/Installation-EN) · [Deutsch](https://github.com/rgruenewald/glpi-superpowers/wiki/Installation-DE) · [Français](https://github.com/rgruenewald/glpi-superpowers/wiki/Installation-FR) · [Español](https://github.com/rgruenewald/glpi-superpowers/wiki/Installation-ES) · [Italiano](https://github.com/rgruenewald/glpi-superpowers/wiki/Installation-IT)

Este guia se destina aos administradores do GLPI que vão instalar, atualizar ou remover o **GLPI Superpowers 3.x**.

## Requisitos

- **GLPI 12.0.x** e **PHP ≥ 8.3** dentro da faixa de versões compatíveis com o GLPI.
- Um backup atualizado do banco de dados, da configuração, dos arquivos dos plugins e dos documentos do GLPI.
- Não execute plugins com as mesmas funções em paralelo com o GLPI Superpowers.

> O Superpowers não importa dados dos antigos plugins independentes. Antes da instalação, faça backup do banco de dados, da configuração, dos arquivos dos plugins e dos documentos. **Desative os plugins antigos sem desinstalá-los.** A desinstalação pode apagar dados. Não renomeie os diretórios desses plugins.

---

## Opção A: instalar pelo Marketplace do GLPI (se disponível)

Confira se o Marketplace oferece o **GLPI Superpowers** para a sua versão do GLPI. Se ele não estiver na lista, use o pacote da opção B.

1. Entre no GLPI como administrador e acesse **Configurar → Plugins → Marketplace**.
2. Procure **GLPI Superpowers**.
3. Clique em **Baixar / Instalar** e depois em **Ativar**.
4. Acesse **Configurar → Plugins → GLPI Superpowers**. Os sete módulos começam **desativados**. Ative apenas os módulos e perfis necessários no seu ambiente e recarregue as páginas abertas.

---

## Opção B: instalação manual com um pacote de versão do GitHub

Use um [pacote de versão](https://github.com/rgruenewald/glpi-superpowers/releases) identificado pelo número da versão, nunca um arquivo compactado diretamente do repositório.

1. Baixe `superpowers-<version>.tar.gz` e compare a soma de verificação SHA-256 com a indicada em `SHA256SUMS`.
2. Extraia o arquivo no diretório `plugins/` (ou `marketplace/`) do GLPI para que o GLPI encontre `superpowers/setup.php` diretamente. Não crie outro diretório `superpowers/` dentro do primeiro nem acrescente a versão ao nome.
3. Defina o proprietário e as permissões conforme o padrão do seu servidor web. O servidor deve poder ler os arquivos, mas nunca dê permissão de gravação a todos. Não é preciso instalar Node.js, npm ou Composer. O pacote inclui os arquivos necessários para a execução e as traduções compiladas.

Estrutura esperada de diretórios:

```text
<glpi>/plugins/superpowers/
├── setup.php
├── hook.php
├── src/
├── inc/
├── front/
├── ajax/
├── templates/
├── public/
├── locales/
└── sql/
```

4. Instale e ative o plugin em **Configurar → Plugins** ou pela linha de comando do GLPI como usuário do servidor web (substitua `ADMIN` pelo login de um administrador):

   ```bash
   php bin/console plugin:install superpowers --username=ADMIN
   php bin/console plugin:activate superpowers
   ```

5. Acesse **Configurar → Plugins → GLPI Superpowers** (`front/config.php`) e ative os módulos necessários conforme o [guia do administrador](https://github.com/rgruenewald/glpi-superpowers/wiki/Administrator-Guide-PT-BR).

---

## Verificação após a instalação (recomendada antes de entrar em produção)

Verifique cada módulo ativo com um chamado fictício e uma caixa de e-mail de teste sob seu controle:

- **Navegação e aparência / Área de trabalho de chamados:** confirme se os perfis selecionados veem o cabeçalho, os grupos da barra lateral, a lista de trabalho e a visualização de detalhes previstos, respeitando as permissões nativas do GLPI para entidades e chamados.
- **Base de conhecimento:** abra um artigo de teste com um perfil habilitado. Se a pesquisa com prévia estiver ativa, verifique se os filtros de artigos restringem a árvore e os resultados sem alterar a entidade ativa no GLPI.
- **Ticketmailer:** primeiro configure e teste o SMTP do próprio GLPI. Confirme se um perfil autorizado da interface central consegue enviar um e-mail de teste, se o campo **Para** vem preenchido com os requerentes e **Cc** com os observadores, se a mensagem chega uma única vez à caixa de teste e se o acompanhamento público gerado na linha do tempo **não** dispara um segundo e-mail de notificação do GLPI.
- **Somente no chamado** (se ativo): publique uma resposta de teste. Confirme se ela aparece na linha do tempo sem gerar uma entrada no registro de envios.
- **Notas internas:** confirme se, ao alternar entre **E-mail** e **Nota interna**, os dois textos continuam separados no painel de resposta. As notificações nativas de acompanhamentos privados continuam valendo para as notas internas.
- **Notificações para agentes:** verifique a tarefa cron ou ação automática da fila de notificações do GLPI. Antes de ampliar o uso, teste em uma única entidade com um só perfil que tenha ativado os alertas.

---

## Atualização do GLPI Superpowers

1. Consulte as [notas de versão](https://github.com/rgruenewald/glpi-superpowers/wiki/Version-Notes-PT-BR) e o [histórico de alterações](https://github.com/rgruenewald/glpi-superpowers/blob/main/plugins/superpowers/CHANGELOG.md).
2. Faça backup do banco de dados e dos arquivos do plugin.
3. Se o **Marketplace do GLPI** oferecer uma atualização, instale-a por lá. Caso contrário, desative o plugin, substitua `plugins/superpowers/` pelo conteúdo do novo pacote, execute **Atualizar** se solicitado e reative o plugin.
4. Se faltarem traduções, limpe o cache do GLPI. Recarregue as sessões abertas e faça um teste rápido de funcionamento.

> **Nunca clique em Desinstalar durante uma atualização.** A desinstalação exclui todas as tabelas do plugin.

---

## Diferença entre desativar e desinstalar

- **Desativar:** interrompe a integração com a interface e os hooks, mas mantém todas as configurações, as preferências dos usuários e as tabelas de auditoria do Ticketmailer.
- **Desinstalar:** **exclui permanentemente todas as tabelas do plugin**, inclusive as configurações dos módulos, as preferências de notificação dos usuários e o registro de auditoria do Ticketmailer (`glpi_plugin_superpowers_logs`). Antes de desinstalar, exporte os registros de auditoria necessários ou faça backup deles. Os acompanhamentos dos chamados e os documentos do próprio GLPI permanecem intactos.

---

## Ambiente de desenvolvimento local

Quem contribui com o projeto pode executar um ambiente isolado com Docker, MariaDB e Mailpit a partir da raiz do repositório (`scripts/dev worktree start`). Consulte o [guia de contribuição](https://github.com/rgruenewald/glpi-superpowers/blob/main/CONTRIBUTING.md) e o [guia de instalação do repositório](https://github.com/rgruenewald/glpi-superpowers/blob/main/plugins/superpowers/docs/INSTALLATION.md). Os ambientes de desenvolvimento não se destinam à produção.
