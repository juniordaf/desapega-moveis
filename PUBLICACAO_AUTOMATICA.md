# Desapega Móveis — publicação automática

## O que foi atualizado

- O catálogo mantém os móveis vendidos visíveis, com selo **VENDIDO**.
- Móveis vendidos não apresentam botão de adicionar ao carrinho.
- O carrinho remove automaticamente itens que não estejam mais disponíveis; a conferência é repetida antes de abrir o carrinho e antes de enviar a mensagem ao WhatsApp.
- O painel em `admin.html` permite incluir, editar, marcar como vendido e excluir anúncios.
- O painel aceita até quatro fotos por móvel e otimiza as imagens antes do envio.
- O botão **Publicar no site** atualiza `produtos.js` no GitHub e publica as fotografias.
- Ao excluir um anúncio e publicar o catálogo, o Worker tenta remover do repositório as fotos que deixaram de ser referenciadas por qualquer anúncio.

## Site

Repositório: https://github.com/juniordaf/desapega-moveis

Endereço esperado do GitHub Pages: https://juniordaf.github.io/desapega-moveis/

Painel: https://juniordaf.github.io/desapega-moveis/admin.html

A branch utilizada é `main`. O GitHub Pages deve estar configurado para publicar a branch `main`, pasta `/(root)`.

## Configurar o GitHub token

1. Acesse https://github.com/settings/personal-access-tokens.
2. Crie um **Fine-grained personal access token**.
3. Em Resource owner, selecione `juniordaf`.
4. Em Repository access, selecione **Only select repositories** e escolha `desapega-moveis`.
5. Em Repository permissions, defina **Contents: Read and write**.
6. Gere o token e copie-o. Não o publique, não o cole no HTML e não o envie por mensagem.

## Publicar o Worker no Cloudflare

O código-fonte está em `cloudflare-worker/worker.js` e a configuração Wrangler em `cloudflare-worker/wrangler.toml`.

1. Entre em https://dash.cloudflare.com/ e abra **Workers & Pages**.
2. Crie um Worker chamado `desapega-moveis-publisher`.
3. Abra o editor do Worker e cole todo o conteúdo de `cloudflare-worker/worker.js`.
4. Faça o Deploy.
5. Em Settings / Variables and Secrets, configure as variáveis de texto:
   - `GITHUB_OWNER` = `juniordaf`
   - `GITHUB_REPO` = `desapega-moveis`
   - `GITHUB_BRANCH` = `main`
   - `ALLOWED_ORIGIN` = `https://juniordaf.github.io`
6. Crie os seguintes itens como **Secrets**, não como variáveis públicas:
   - `GITHUB_TOKEN` = token Fine-grained criado na etapa anterior.
   - `ADMIN_KEY` = senha longa e exclusiva que você criará para autorizar a publicação.
7. Salve as configurações e publique novamente o Worker, se o painel solicitar.

O Cloudflare fornece um endereço semelhante a `https://desapega-moveis-publisher.<identificador>.workers.dev`. Guarde esse endereço.

## Conectar o painel administrativo

1. Abra `https://juniordaf.github.io/desapega-moveis/admin.html`.
2. Em **Endereço do serviço de publicação**, informe o endereço `workers.dev` fornecido pelo Cloudflare.
3. Em **Código administrativo**, informe o mesmo valor definido no Secret `ADMIN_KEY`.
4. Cadastre ou edite um anúncio e clique em **Salvar anúncio**.
5. Clique em **Publicar no site** e confirme.

O serviço valida o código administrativo, envia novas fotografias ao repositório e atualiza `produtos.js`. O GitHub Pages pode demorar alguns minutos para refletir a publicação. Atualize a loja com Ctrl+F5.

## Como usar a situação “Vendido”

No painel, abra o anúncio e altere **Situação do anúncio** para:

- **Disponível**: aparece no catálogo e pode ser adicionado ao carrinho.
- **Vendido — manter visível no catálogo**: continua no catálogo com selo VENDIDO, sem opção de compra.

Salve e publique. Os itens que já estavam no carrinho dos visitantes e foram vendidos serão descartados da seleção quando o carrinho for aberto ou enviado ao WhatsApp, após a nova versão do catálogo carregar.

## Como excluir

Use **Excluir** no anúncio e depois clique em **Publicar no site**. O anúncio é retirado de `produtos.js`. O Worker também tenta apagar do repositório as imagens antes referenciadas pelo anúncio que não estejam sendo utilizadas por outros anúncios. Caso uma remoção de imagem falhe, a publicação do catálogo continua e o painel informa a conclusão da publicação; verifique os arquivos restantes em `imagens/` no repositório.

## Segurança e armazenamento

- O painel não tem login próprio. A chave `ADMIN_KEY` protege a rota de publicação do Worker.
- Não compartilhe o endereço do painel nem o valor de `ADMIN_KEY`.
- O token `GITHUB_TOKEN` fica somente no Secret do Cloudflare; nunca o coloque no repositório ou no navegador.
- Os rascunhos do painel ficam no IndexedDB do navegador/dispositivo usado. Para continuar rascunhos não publicados, use o mesmo navegador e dispositivo.
- O Worker aceita chamadas somente da origem `https://juniordaf.github.io`.
- O catálogo não realiza pagamento, reserva nem confirmação de venda. A negociação continua pelo WhatsApp.
