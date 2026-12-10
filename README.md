# ALMOX

Sistema web de controle de almoxarifado, com app mobile para registrar retiradas e devoluções pelo celular.

O ALMOX cadastra materiais, registra entradas, saídas e devoluções, mostra o valor do estoque e avisa quando um item fica abaixo do mínimo. Foi feito para ser genérico: serve para qualquer almoxarifado com pequenos ajustes.

> 📄 Esta documentação também está em PDF: [docs/ALMOX-Documentacao.pdf](docs/ALMOX-Documentacao.pdf).

## Sumário

- [Funcionalidades](#funcionalidades)
- [Tecnologias](#tecnologias)
- [Estrutura do projeto](#estrutura-do-projeto)
- [Requisitos](#requisitos)
- [Instalação](#instalação)
- [Uso](#uso)
- [App mobile](#app-mobile)
- [API](#api)
- [Regras de negócio](#regras-de-negócio)
- [Licença](#licença)
- [Autor](#autor)

## Funcionalidades

**Site**

- **Dashboard**: lista os itens com data, item, PN, quantidade, valor unitário, valor total e mínimo. Mostra o total de itens, de unidades e o valor do estoque.
  - Busca com sugestões; digitar `min` mostra só os itens abaixo do mínimo.
  - Ordenação por data, quantidade, valor unitário e valor total (clique de novo para inverter).
  - Itens abaixo do mínimo aparecem em vermelho claro.
- **Movimentar estoque**: entrada, saída e devolução de material.
- **Gerenciar Itens**: cadastrar, editar e remover itens.
- **Pastas**: agrupa itens (por exemplo, os materiais de um serviço) e mostra a situação do estoque de cada um.
- **Histórico**: entradas, saídas e devoluções separadas por aba, com busca e exportação em PDF, Excel ou nota fiscal.
- **Alerta no Telegram** (opcional): mensagem quando uma saída deixa um item abaixo do mínimo.

**App mobile**

- Saída de material, com leitura de QR Code pela câmera.
- Devolução de material.

## Tecnologias

| Parte | Tecnologias |
| --- | --- |
| Back-end | PHP 8 (PDO), MySQL 8 |
| Front-end | HTML, CSS e JavaScript puro |
| Exportação | [jsPDF](https://github.com/parallax/jsPDF) + AutoTable, [SheetJS](https://sheetjs.com/) |
| Mobile | React Native com [Expo](https://expo.dev/) |

## Estrutura do projeto

```text
ALMOX/
├── api/config/          # API em PHP (retorna JSON)
│   ├── itens.php        # lista do estoque
│   ├── movimentacoes.php# entrada, saída, devolução e histórico
│   ├── produtos.php     # cadastro, edição e remoção de itens
│   ├── kits.php         # pastas
│   ├── db.php           # conexão com o banco (não versionado)
│   └── telegram.php     # alertas do Telegram (não versionado)
├── public/              # páginas do site
│   ├── index.html       # Dashboard
│   ├── adicionar.html   # Movimentar estoque
│   ├── gerenciar.html   # Gerenciar Itens
│   ├── pastas.html      # Pastas
│   ├── historico.html   # Histórico
│   ├── css/
│   └── js/
├── sql/schema.sql       # estrutura do banco
└── AlmoxarifadoMobile/  # app mobile (Expo)
```

## Requisitos

- PHP 8 com a extensão `pdo_mysql`
- MySQL 8 (ou MariaDB compatível)
- Para o app: Node.js 20 ou mais novo e o app **Expo Go** no celular

## Instalação

1. Clone o repositório:

   ```bash
   git clone https://github.com/JhonnyNob/ALMOX.git
   cd ALMOX
   ```

2. Crie o banco e as tabelas:

   ```bash
   mysql -u root -p -e "CREATE DATABASE almox CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci"
   mysql -u root -p almox < sql/schema.sql
   ```

3. Crie o arquivo `api/config/db.php` com os dados do seu banco:

   ```php
   <?php

   $host = 'localhost';
   $dbname = 'almox';
   $username = 'SEU_USUARIO';
   $password = 'SUA_SENHA';

   try {
       $pdo = new PDO(
           "mysql:host=$host;dbname=$dbname;charset=utf8mb4",
           $username,
           $password,
           [
               PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
               PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
               PDO::ATTR_EMULATE_PREPARES => false
           ]
       );
   } catch (PDOException $e) {
       http_response_code(500);
       header('Content-Type: application/json; charset=utf-8');
       echo json_encode(['sucesso' => false, 'mensagem' => 'Erro ao conectar ao banco.']);
       exit;
   }
   ```

4. Crie o arquivo `api/config/telegram.php`. Com o token e o chat vazios, os alertas ficam desligados:

   ```php
   <?php

   $telegramBotToken = ''; // token do bot (crie com o @BotFather)
   $telegramChatId = '';   // chat que recebe os alertas

   function enviarTelegram(string $mensagem): bool
   {
       global $telegramBotToken, $telegramChatId;

       if ($telegramBotToken === '' || $telegramChatId === '') {
           return false;
       }

       $resposta = @file_get_contents(
           "https://api.telegram.org/bot{$telegramBotToken}/sendMessage",
           false,
           stream_context_create(['http' => [
               'method' => 'POST',
               'header' => 'Content-Type: application/x-www-form-urlencoded',
               'content' => http_build_query(['chat_id' => $telegramChatId, 'text' => $mensagem]),
               'timeout' => 5,
           ]])
       );

       return $resposta !== false;
   }
   ```

   > `db.php` e `telegram.php` estão no `.gitignore`. Nunca envie senhas ou tokens para o repositório.

5. Inicie o servidor na pasta do projeto:

   ```bash
   php -S 0.0.0.0:8000 -t .
   ```

6. Abra <http://localhost:8000/public/index.html>.

## Uso

1. Em **Gerenciar Itens**, cadastre cada material com item, PN, valor unitário e mínimo (`0` = sem mínimo).
2. Em **Movimentar estoque**, registre as entradas. Depois, as saídas e as devoluções.
3. Acompanhe o estoque no **Dashboard** e as movimentações no **Histórico**.

## App mobile

O app fica em `AlmoxarifadoMobile/` e conversa com a mesma API do site.

```bash
cd AlmoxarifadoMobile
npm install
npx expo start
```

Escaneie o QR Code do terminal com o Expo Go. O celular precisa estar na mesma rede Wi-Fi do computador.

O app usa como servidor o mesmo computador que roda o Expo, na porta `8000`. Por isso o servidor PHP precisa estar rodando nessa máquina, iniciado com `0.0.0.0` (passo 5 da instalação), e o firewall precisa liberar as portas `8000` e `8081`.

**QR Code dos materiais**: o app aceita o PN puro (por exemplo, `ABC-123`) ou um JSON como `{"pn": "ABC-123", "nome": "Luva"}`.

## API

Todas as rotas ficam em `/api/config/` e respondem em JSON no formato `{ "sucesso": true|false, "mensagem": "...", "dados": [...] }`.

| Método | Rota | Corpo | O que faz |
| --- | --- | --- | --- |
| GET | `itens.php` | — | Lista os itens com quantidade e valores |
| GET | `movimentacoes.php` | — | Lista as movimentações, da mais nova à mais antiga |
| POST | `movimentacoes.php` | `{"tipo": "entrada", "pn": "...", "quantidade": 5}` | Registra uma entrada |
| POST | `movimentacoes.php` | `{"tipo": "saida", "pn": "...", "quantidade": 2}` | Registra uma saída |
| POST | `movimentacoes.php` | `{"tipo": "devolucao", "saida_id": 10, "quantidade": 1}` | Devolve parte ou toda uma saída |
| POST | `produtos.php` | `{"acao": "cadastrar", "pn", "nome", "vlr_unit", "min"}` | Cadastra um item |
| POST | `produtos.php` | `{"acao": "editar", "id", "pn", "nome", "vlr_unit", "min"}` | Edita um item |
| POST | `produtos.php` | `{"acao": "remover", "pn", "nome"}` | Remove um item e o histórico dele |
| GET | `kits.php` | — | Lista as pastas e seus itens |
| POST | `kits.php` | `{"acao": "criar", "nome"}` | Cria uma pasta |
| POST | `kits.php` | `{"acao": "editar", "kit_id", "nome"}` | Renomeia uma pasta |
| POST | `kits.php` | `{"acao": "excluir", "kit_id"}` | Exclui uma pasta (os itens continuam cadastrados) |
| POST | `kits.php` | `{"acao": "adicionar_item", "kit_id", "pn"}` | Coloca um item na pasta |
| POST | `kits.php` | `{"acao": "remover_item", "kit_id", "produto_id"}` | Tira um item da pasta |

## Regras de negócio

- **Valor unitário**: cada item tem um só. O valor total é quantidade × valor unitário.
- **Estoque negativo**: não é permitido. Uma saída maior que o estoque é recusada com uma mensagem explicando o motivo.
- **Devolução**: só pode devolver até a quantidade que saiu naquela retirada.
- **Mínimo**: um item fica "abaixo do mínimo" quando a quantidade é menor que o mínimo; mínimo `0` significa sem mínimo.
- **Remoção**: remover um item apaga também as movimentações dele. A tela pede confirmação antes.

## Licença

Este projeto ainda não tem uma licença definida. Sem licença, todos os direitos ficam reservados ao autor.

## Autor

Feito por [Jhonny Nob](https://github.com/JhonnyNob).
