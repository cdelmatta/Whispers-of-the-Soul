import { WebSocketServer } from "ws";
import { addPlayerRewards, consumeDeathNotification, createPlayerFromCharacter, removePlayer, setPlayerDestination, getPlayer } from "../game/playerManager.js";
import { attackMob } from "../game/mobManager.js";
import { getWorldStateForPlayer, updateWorld } from "../game/world.js";
import { loginAccount, registerAccount } from "../auth/authService.js";
import { getInventory } from "../game/inventoryManager.js";
import { createInventoryDrop, openChest, pickupDrop, takeChestItem } from "../game/lootManager.js";
import { useHealthPotion, useInventoryItem } from "../game/itemUseManager.js";
import { acceptQuest, updateQuestOnMobKilled } from "../game/questManager.js";

// Instancia unica do servidor WebSocket usada para aceitar conexoes e fazer broadcast.
let wss = null;

function generateConnectionId() {
    return Math.random().toString(36).substring(2, 10);
}

// Recebe cada mensagem bruta do cliente, valida o JSON e despacha para a acao do jogo correspondente.
async function handleMessage(connectionId, ws, data) {
    let message = null;

    try {
        message = JSON.parse(data);
    } catch (error) {
        // Primeiro pacote enviado ao cliente para confirmar a conexao antes do login.
        ws.send(JSON.stringify({
            tipo: "error",
            message: "Mensagem inválida."
        }));
        return;
    }

    // Login cria o jogador em memoria e devolve o estado inicial necessario para entrar no mundo.
    if (message.tipo === "login") {
        const result = await loginAccount(message.username, message.password);

        if (!result.success) {
            ws.send(JSON.stringify({
                tipo: "loginError",
                message: result.message
            }));

            return;
        }

        const player = createPlayerFromCharacter(
            connectionId,
            result.account,
            result.character
        );

        ws.isAuthenticated = true;

        console.log(`[LOGIN] ${result.account.username} entrou como ${result.character.name}`);

        ws.send(JSON.stringify({
            tipo: "loginSuccess",
            playerId: connectionId,
            player: player,
            inventory: await getInventory(player.characterId)
        }));
        ws.send(JSON.stringify(createMusicState("exploration", { fadeSeconds: 2.2 })));

        return;
    }

    // Registro cria conta e personagem, depois reaproveita o mesmo fluxo de entrada do login.
    if (message.tipo === "register") {
        const result = await registerAccount(message.username, message.password, message.characterName);

        if (!result.success) {
            ws.send(JSON.stringify({
                tipo: "registerError",
                message: result.message
            }));

            return;
        }

        const player = createPlayerFromCharacter(
            connectionId,
            result.account,
            result.character
        );

        ws.isAuthenticated = true;

        console.log(`[REGISTER] ${result.account.username} criou ${result.character.name}`);

        ws.send(JSON.stringify({
            tipo: "loginSuccess",
            playerId: connectionId,
            player: player,
            inventory: await getInventory(player.characterId)
        }));
        ws.send(JSON.stringify(createMusicState("exploration", { fadeSeconds: 2.2 })));

        return;
    }

    // Qualquer acao apos este ponto exige um cliente autenticado.
    if (!ws.isAuthenticated) {
        ws.send(JSON.stringify({
            tipo: "error",
            message: "Você precisa fazer login primeiro."
        }));

        return;
    }

    if (message.tipo === "move") {
        const moved = setPlayerDestination(connectionId, message.x, message.y);

        if (moved) {
            console.log(`[MOVE] ${connectionId} destino x:${message.x} y:${message.y}`);
        }

        return;
    }

    if (message.tipo === "attack") {
        const player = getPlayer(connectionId);
        const result = attackMob(player, message.targetId, message.skillId ?? "basic_attack");

        if (result.success) {
            const isBoss = result.mobType === "boss_spawn";
            ws.send(JSON.stringify(createMusicState(isBoss ? "boss" : "combat", {
                fadeSeconds: isBoss ? 1.2 : 1.6,
                returnAfterMs: isBoss ? 18000 : 12000
            })));
        }

        if (result.success && result.killed) {
            result.playerProgress = await addPlayerRewards(connectionId, result.xpGained, result.goldGained);
        }

        ws.send(JSON.stringify(result));

        if (result.success && result.killed) {
            const questEvent = updateQuestOnMobKilled(player, result);

            if (questEvent) {
                ws.send(JSON.stringify(questEvent));
            }
        }

        return;
    }

    if (message.tipo === "getInventory") {
        const player = getPlayer(connectionId);

        ws.send(JSON.stringify({
            tipo: "inventory",
            inventory: await getInventory(player.characterId)
        }));

        return;
    }

    if (message.tipo === "pickupDrop") {
        const player = getPlayer(connectionId);
        ws.send(JSON.stringify(await pickupDrop(player, message.dropId)));
        return;
    }

    if (message.tipo === "openChest") {
        const player = getPlayer(connectionId);
        ws.send(JSON.stringify(openChest(player, message.chestId)));
        return;
    }

    if (message.tipo === "takeChestItem") {
        const player = getPlayer(connectionId);
        ws.send(JSON.stringify(await takeChestItem(player, message.chestId, message.itemIndex)));
        return;
    }

    if (message.tipo === "dropInventoryItem") {
        const player = getPlayer(connectionId);
        ws.send(JSON.stringify(await createInventoryDrop(player, message.inventoryId, message.x, message.y)));
        return;
    }

    if (message.tipo === "useInventoryItem") {
        const player = getPlayer(connectionId);
        ws.send(JSON.stringify(await useInventoryItem(player, message.inventoryId)));
        return;
    }

    if (message.tipo === "useHealthPotion") {
        const player = getPlayer(connectionId);
        ws.send(JSON.stringify(await useHealthPotion(player)));
        return;
    }

    if (message.tipo === "acceptQuest") {
        const player = getPlayer(connectionId);
        ws.send(JSON.stringify(acceptQuest(player, message.questId)));
        return;
    }

    if (message.tipo === "chat") {
        const player = getPlayer(connectionId);

        if (!player) {
            return;
        }

        console.log(`[CHAT] ${player.nome}: ${message.texto}`);

        broadcast({
            tipo: "chat",
            nome: player.nome,
            texto: message.texto
        });

        return;
    }

    console.log(`[MESSAGE] ${connectionId}:`, message);
}

// Envia uma mesma mensagem para todos os clientes conectados.
function broadcast(message) {
    const data = JSON.stringify(message);

    wss.clients.forEach((client) => {
        if (client.readyState === 1) {
            client.send(data);
        }
    });
}

// Padroniza mensagens que controlam troca de trilha sonora no cliente.
function createMusicState(state, options = {}) {
    return {
        tipo: "musicState",
        state,
        ...options
    };
}

export function startWebSocketServer(port = 3001) {
    // Sobe o servidor na porta configurada e passa a aceitar novas conexoes.
    wss = new WebSocketServer({ port: port });

    console.log(`[WEBSOCKET] Servidor iniciado na porta ${port}`);

    wss.on("connection", (ws) => {
        const connectionId = generateConnectionId();

        ws.connectionId = connectionId;
        ws.isAuthenticated = false;

        console.log(`[WEBSOCKET] Nova conexão: ${connectionId}`);

        ws.send(JSON.stringify({
            tipo: "connected",
            connectionId: connectionId,
            message: "Conectado ao servidor. Faça login."
        }));

        // Cada mensagem recebida do cliente volta para o despachante principal.
        ws.on("message", (data) => {
            handleMessage(connectionId, ws, data);
        });

        // Ao desconectar, removemos o jogador do estado em memoria do servidor.
        ws.on("close", () => {
            removePlayer(connectionId);
            console.log(`[WEBSOCKET] Conexão encerrada: ${connectionId}`);
        });
    });

    // Loop principal do mundo: atualiza simulacao e envia snapshots frequentes aos clientes logados.
    setInterval(() => {
        updateWorld();

        wss.clients.forEach((client) => {
            if (client.readyState === 1 && client.isAuthenticated) {
                // Alguns eventos, como morte do jogador, sao consumidos uma unica vez antes do snapshot.
                const deathEvent = consumeDeathNotification(getPlayer(client.connectionId));

                if (deathEvent) {
                    client.send(JSON.stringify(deathEvent));
                }

                // Cada cliente recebe apenas o recorte do mundo relevante para a propria conexao.
                const state = JSON.stringify(getWorldStateForPlayer(client.connectionId));
                client.send(state);
            }
        });
    }, 50);
}
