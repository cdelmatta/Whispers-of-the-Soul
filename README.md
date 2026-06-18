# Whispers of the Soul

**Whispers of the Soul** é um protótipo de MMORPG 2D indie com atmosfera sombria, melancólica e misteriosa. O projeto segue a arquitetura:

```text
Cliente = visual / áudio / entrada do jogador
Servidor = lógica / validação / estado real do mundo
```

O servidor é autoritativo: HP, dano, XP, gold, inventário, posição, mobs, loot e quests são calculados e validados no backend.

## Tecnologias

- **Frontend:** Phaser.js + Vite
- **Backend:** Node.js + WebSocket usando `ws`
- **Banco de dados:** PostgreSQL
- **Autenticação:** bcrypt para hash de senha

## Funcionalidades Implementadas

- Login e cadastro de conta
- Personagem salvo no PostgreSQL
- Mundo 2D com chunks
- AOI básica para enviar entidades próximas
- Movimento multiplayer com validação no servidor
- Colisão com parede e outros players
- Respawn seguro sem nascer em cima de outro player
- Mobs comuns, elite e boss
- Combate autoritativo no servidor
- XP, gold e sistema de nível
- Inventário com itens, drops e baús
- Uso de poção de vida
- NPC Amanda com diálogo e missão
- Música dinâmica por estado: login, exploração, combate e boss

## Estrutura

```text
/client    Cliente Phaser.js
/server    Servidor Node.js autoritativo
/database  Schema e seed do PostgreSQL
/shared    Espaço reservado para código compartilhado
/scripts   Scripts auxiliares
```

## Como Rodar

### 1. Banco de Dados

Crie um banco PostgreSQL chamado `whispers_of_the_soul`.

Execute os arquivos:

```bash
psql -U postgres -d whispers_of_the_soul -f database/schema.sql
psql -U postgres -d whispers_of_the_soul -f database/seed.sql
```

### 2. Variáveis de Ambiente

Copie o exemplo:

```bash
cp server/.env.example server/.env
```

Edite `server/.env` com os dados do seu PostgreSQL.

### 3. Servidor

```bash
cd server
npm install
npm run dev
```

O WebSocket roda em:

```text
ws://127.0.0.1:3000
```

### 4. Cliente

Em outro terminal:

```bash
cd client
npm install
npm run dev
```

Abra a URL mostrada pelo Vite, normalmente:

```text
http://127.0.0.1:5173
```

## Conta Inicial

O seed cria uma conta de teste:

```text
Usuario: Antonio
Senha: 123456
```

Também é possível criar uma nova conta pela tela de cadastro.

## Controles

- Botão direito do mouse: mover personagem
- Botão esquerdo em mob: atacar
- Botão esquerdo em NPC/baú/item: interagir
- Teclas 1 a 9: habilidades
- Tecla I: inventário
- Tecla H: usar poção de vida

## Observações

- O áudio pode precisar de um clique/tecla para começar por regra do navegador.
- O arquivo `server/.env` não deve ser enviado ao GitHub.
- Este projeto é um protótipo acadêmico em evolução.
