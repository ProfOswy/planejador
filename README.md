# Planejador

Calendário das obrigações da coordenação e da vida pessoal. Reúne o que você cadastra e os eventos da Agenda Google.

| Arquivo | Para que serve |
|---|---|
| `index.html` | O painel. |
| `manifest.webmanifest`, `sw.js`, `icones/` | Permitem instalar o painel como aplicativo e abrir sem internet. |
| `google/Codigo.gs` | Código que vai dentro da planilha Google, lê a agenda e envia os avisos por e-mail. |

O repositório guarda só o programa. As obrigações ficam na sua planilha, e a chave de acesso fica no navegador. **Não publique aqui a chave nem arquivos de backup.**

## 1. Publicar no GitHub

1. Crie um repositório e envie estes arquivos, mantendo a pasta `google`.
2. Abra **Settings > Pages**. Em **Branch**, escolha `main` e `/ (root)` e salve.
3. Em alguns minutos, o endereço do site aparece nessa mesma página.

O painel já funciona neste ponto, com os dados guardados só no navegador.

## 2. Ligar à planilha e à Agenda Google

Use a conta Google em que está a sua agenda.

1. Crie uma planilha em branco em <https://sheets.new>.
2. Abra **Extensões > Apps Script**. Apague o que houver, cole todo o conteúdo de `google/Codigo.gs` e salve.
3. No alto do editor, escolha a função **preparar** e clique em **Executar**. O Google pede autorização. Como o código é seu e não passou por verificação, aparece um alerta: abra **Avançado** e siga para o projeto.
4. Volte à planilha e recarregue a página. Na aba **Agendas**, marque as que devem aparecer no painel.
5. No Apps Script, clique em **Implantar > Nova implantação**, tipo **App da Web**:
   - Executar como: **Eu**
   - Quem pode acessar: **Qualquer pessoa**
6. Copie o endereço do app da Web, que termina em `/exec`.
7. Na planilha, abra **Planejador > Mostrar chave de acesso** e copie a chave.
8. No painel, abra **Ajustes**, cole o endereço e a chave e clique em **Conectar**.

Em outro computador ou no celular, basta repetir o passo 8. Para não digitar a chave, veja a seção seguinte.

**Sobre "Qualquer pessoa":** o endereço fica acessível, mas só responde com dados a quem envia a chave. Se a chave vazar, use **Planejador > Trocar a chave de acesso**.

**Se "Qualquer pessoa" não aparecer:** a conta institucional bloqueia essa opção. Faça a planilha em um Gmail pessoal e compartilhe com ele a agenda institucional. Depois use **Planejador > Atualizar lista de agendas**.

## 3. Instalar no celular

O site precisa estar publicado no GitHub Pages (parte 1).

1. No computador já conectado, abra **Ajustes > Copiar código para outro aparelho** e envie o código para você mesmo.
2. No celular, abra o endereço do site e instale:
   - **Android (Chrome):** em **Ajustes > Instalar neste aparelho**, ou pelo menu do Chrome, em **Instalar aplicativo** ou **Adicionar à tela inicial**.
   - **iPhone (Safari):** **Compartilhar > Adicionar à Tela de Início**.
3. Abra o painel pelo ícone. Em **Ajustes**, cole o código no primeiro campo e toque em **Conectar**.
4. Apague a mensagem com o código. Quem tiver esse código acessa os seus dados.

No iPhone, conecte pelo aplicativo já instalado: ele não aproveita a conexão feita no Safari.

## Avisos por e-mail

Ao executar **preparar**, os avisos são ligados e chega uma mensagem de teste. Depois, você recebe um e-mail 1 semana, 1 dia e 1 hora antes de cada compromisso, tanto os do painel quanto os da agenda.

- A verificação roda a cada 10 minutos nos servidores do Google, mesmo com o painel e o computador desligados. O aviso pode chegar alguns minutos depois da hora exata.
- Compromisso sem horário conta como se fosse às 8h: os avisos chegam às 8h de uma semana antes, às 8h da véspera e às 7h do próprio dia.
- Avisos do mesmo momento chegam juntos em uma mensagem. O que estiver concluído não gera aviso.
- Em obrigações de vários dias, vale a data de início.
- Um compromisso cadastrado em cima da hora recebe só os avisos que ainda não passaram.
- Para desligar ou mudar o endereço, use o menu **Planejador** da planilha.

## Atualizar

Quando o `Codigo.gs` mudar:

1. No Apps Script, substitua todo o código e salve.
2. Execute **preparar** de novo e autorize as permissões novas. A chave e os dados são mantidos.
3. Em **Implantar > Gerenciar implantações**, clique em **Editar**, escolha **Nova versão** e implante. O endereço continua o mesmo.

Quando o `index.html` mudar, basta substituir o arquivo no GitHub. O aplicativo instalado pega a versão nova na próxima abertura com internet.

## Como funciona

- São lidos os eventos do ano atual e do seguinte, inteiros, das agendas marcadas na aba **Agendas**. Ao navegar para outros anos, o painel busca esses também. Convites recusados não aparecem.

- O painel só lê a agenda. Para mudar o horário de um evento, altere na Agenda Google. Categoria, anotações e conclusão feitas no painel ficam na planilha.
- A autorização do Google menciona permissões mais amplas para agenda e planilhas, porque o Apps Script não oferece uma mais restrita por padrão. O código não cria, altera nem apaga eventos.
- A atualização ocorre ao abrir, a cada 10 minutos e depois de cada alteração. Sem internet, as alterações ficam no navegador e são enviadas depois.
- Você pode cadastrar direto na aba **Obrigações**: preencha `titulo` e `data` (como `15/02/2027`) e deixe `id` vazio. Não acrescente colunas nem mude a ordem delas.

Atalhos: `n` cria uma obrigação, `h` volta para hoje, dois cliques em um dia cadastram naquela data.
