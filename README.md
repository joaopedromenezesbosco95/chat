# Chat Local — Conversa pela rede da sala

Sistema de chat no estilo WhatsApp que funciona **sem internet**, usando apenas a pasta compartilhada da rede local.

## Como usar (passo a passo)

### 1. Prepare a pasta compartilhada
- Crie uma pasta no computador (ex: `Chat da Sala`)
- Clique com o botão direito → **Propriedades** → **Compartilhamento**
- Compartilhe com os outros computadores da sala (ou deixe “Todos” com permissão de leitura e escrita)

### 2. Abra o site
- Extraia este projeto
- Abra o arquivo `index.html` **no Google Chrome ou Microsoft Edge**  
  (os outros navegadores ainda não suportam acesso a pastas)

### 3. Entre no chat
1. Digite seu nome
2. Clique em **“Selecionar pasta compartilhada e entrar”**
3. Escolha a pasta que você compartilhou (a mesma para todo mundo)
4. Pronto! Agora você pode conversar

### 4. Conversar
- **Grupo Geral** → todo mundo vê a mensagem
- Clique no nome de um colega → conversa privada (só vocês dois veem)

As mensagens ficam salvas no arquivo `chat-data.json` dentro da pasta compartilhada. Por isso todos conseguem ver as mesmas conversas.

---

## Requisitos importantes

| Item                        | Necessário                          |
|----------------------------|-------------------------------------|
| Navegador                  | Chrome ou Edge (obrigatório)        |
| Internet                   | **Não precisa**                     |
| Pasta compartilhada        | Sim (com permissão de escrita)      |
| Mesma pasta para todos     | Sim                                 |

---

## Colocar no GitHub (opcional)

Se quiser disponibilizar o código no GitHub:

1. Crie um repositório novo
2. Faça upload da pasta `chat-local`
3. Seus amigos baixam o ZIP do GitHub e usam do mesmo jeito (ainda pela pasta compartilhada local)

O GitHub só serve para **distribuir o código**. O chat em si continua funcionando 100% offline pela rede local.

---

## Estrutura dos arquivos

```
chat-local/
├── index.html      → Página principal
├── css/style.css   → Visual estilo WhatsApp
├── js/app.js       → Lógica do chat
└── README.md       → Este arquivo
```

---

## Dicas

- Se as mensagens não aparecerem, clique no botão **↻** (atualizar) no canto superior direito.
- O sistema verifica novas mensagens automaticamente a cada 1,8 segundos.
- Quanto mais pessoas usarem a mesma pasta, mais contatos aparecem na lista.
- Para “limpar” o chat, basta apagar o arquivo `chat-data.json` da pasta compartilhada.

Bom uso na sala de informática!
