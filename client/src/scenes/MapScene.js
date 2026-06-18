import Phaser from "phaser";
import { sendMessage, setMessageHandler } from "../network/socket.js";
import { dynamicMusic } from "../audio/dynamicMusic.js";

// Cena principal do jogo: renderiza mundo, HUD, combate, inventario e interacoes.
export default class MapScene extends Phaser.Scene {
    constructor() {
        super("MapScene");

        this.myPlayerId = null;
        this.players = {};
        this.visualPlayers = {};
        this.playerSprites = {};
        this.playerNames = {};
        this.mobs = {};
        this.visualMobs = {};
        this.mobContainers = {};
        this.npcs = {};
        this.visualNpcs = {};
        this.npcContainers = {};
        this.drops = {};
        this.dropContainers = {};
        this.chests = {};
        this.chestContainers = {};
        this.inventory = [];
        this.inventoryPanel = null;
        this.inventoryPanelBounds = null;
        this.chestPanel = null;
        this.chestPanelBounds = null;
        this.itemTooltip = null;
        this.dragGhost = null;
        this.openChestId = null;
        this.lastInventoryClick = null;
        this.selectedTargetId = null;
        this.skillSlots = [];
        this.hud = {};
        this.deathOverlay = null;
        this.dialoguePanel = null;
        this.activeDialogue = null;
        this.dialogueTypingEvent = null;
        this.activeQuest = null;
        this.questHud = null;
        this.combatTextGroup = [];
        this.skillsBySlot = {
            1: { id: "fireball", label: "F", name: "Bola de Fogo", manaCost: 12, cooldown: 1.8, color: 0xff7a24, icon: "skillFireballIcon" },
            2: { id: "ice_shard", label: "I", name: "Gelo", manaCost: 10, cooldown: 1.4, color: 0x67d8ff, icon: "skillIceIcon" },
            3: { id: "shadow_bolt", label: "S", name: "Sombra", manaCost: 18, cooldown: 2.6, color: 0x8c5cff, icon: "skillShadowIcon" },
            4: { id: "soul_burst", label: "A", name: "Alma", manaCost: 28, cooldown: 5, color: 0xd9b3ff, icon: "skillSoulIcon" },
            5: { id: "arcane_mark", label: "M", name: "Marca", manaCost: 8, cooldown: 1.2, color: 0xf2d16b, icon: "skillArcaneIcon" }
        };

        this.chunks = {};
        this.wallLayers = [];
        this.objectMarkers = {};
        this.chunkColumns = 8;
        this.chunkRows = 8;
        this.chunkSize = 16 * 32;
        this.worldWidth = this.chunkColumns * this.chunkSize;
        this.worldHeight = this.chunkRows * this.chunkSize;
        this.chunkKeys = this.createChunkKeys();
        this.availableChunks = new Set(this.chunkKeys.map((key) => `map_chunk_${key}`));
        this.missingChunks = new Set();
    }

    // Gera a lista de chunks esperados no mapa para o streaming local.
    createChunkKeys() {
        const keys = [];

        for (let y = 0; y < this.chunkRows; y++) {
            for (let x = 0; x < this.chunkColumns; x++) {
                keys.push(`${x}_${y}`);
            }
        }

        return keys;
    }

    // Recebe dados basicos do login antes da cena ser criada.
    init(data) {
        this.myPlayerId = data.playerId;

        if (data.player) {
            this.players[data.player.id] = data.player;
            this.visualPlayers[data.player.id] = {
                x: data.player.x,
                y: data.player.y
            };
        }

        if (data.inventory) {
            this.inventory = data.inventory;
        }
    }

    // Carrega sprites, tiles, icones, efeitos e mapas usados na cena principal.
    preload() {
        this.load.image("worldTiles", "src/assets/tiles/world_tiles.png");
        this.load.spritesheet("playerWizard", "src/assets/player_wizard_sheet.png", {
            frameWidth: 32,
            frameHeight: 48
        });
        this.load.image("mobShadow", "src/assets/sprites/mob_shadow.png");
        this.load.image("mobElite", "src/assets/sprites/mob_elite.png");
        this.load.image("mobBoss", "src/assets/sprites/mob_boss.png");
        this.load.image("npcWelcomeGuide", "src/assets/npcs/welcome_guide.svg");
        this.load.image("npcWelcomeGuidePortrait", "src/assets/npcs/welcome_guide_portrait.svg");
        this.load.image("skillFireballIcon", "src/assets/sprites/skill_fireball_icon.png");
        this.load.image("skillIceIcon", "src/assets/sprites/skill_ice_icon.png");
        this.load.image("skillShadowIcon", "src/assets/sprites/skill_shadow_icon.png");
        this.load.image("skillSoulIcon", "src/assets/sprites/skill_soul_icon.png");
        this.load.image("skillArcaneIcon", "src/assets/sprites/skill_arcane_icon.png");
        this.load.image("itemSwordRusty", "src/assets/items/sword_rusty.svg");
        this.load.image("itemCloakTorn", "src/assets/items/cloak_torn.svg");
        this.load.image("itemPotionHealth", "src/assets/items/potion_health.svg");
        this.load.image("itemSoulFragment", "src/assets/items/soul_fragment.svg");
        this.load.image("itemDryWood", "src/assets/items/dry_wood.svg");
        this.load.image("itemDefault", "src/assets/items/default_item.svg");
        this.load.spritesheet("fireball", "src/assets/sprites/fireball_sheet.png", {
            frameWidth: 16,
            frameHeight: 16
        });
        this.load.spritesheet("iceShard", "src/assets/sprites/ice_shard_sheet.png", {
            frameWidth: 16,
            frameHeight: 16
        });
        this.load.spritesheet("shadowBolt", "src/assets/sprites/shadow_bolt_sheet.png", {
            frameWidth: 16,
            frameHeight: 16
        });
        this.load.spritesheet("soulBurst", "src/assets/sprites/soul_burst_sheet.png", {
            frameWidth: 16,
            frameHeight: 16
        });
        this.load.spritesheet("arcaneMark", "src/assets/sprites/arcane_mark_sheet.png", {
            frameWidth: 16,
            frameHeight: 16
        });

        this.chunkKeys.forEach((key) => {
            console.log(`Preload: carregando chunk map_chunk_${key}.json`);
            this.load.tilemapTiledJSON(`map_chunk_${key}`, `src/assets/maps/map_chunk_${key}.json`);
        });
    }

    // Configura camera, HUD, input, barra de skills e canal de mensagens do servidor.
    create() {
        this.cameras.main.setBackgroundColor("#050505");
        dynamicMusic.play("exploration", { fadeSeconds: 2.2, autoReturn: false });
        this.physics.world.setBounds(0, 0, this.worldWidth, this.worldHeight);
        this.cameras.main.setBounds(0, 0, this.worldWidth, this.worldHeight);
        this.input.mouse.disableContextMenu();
        this.createAnimations();
        this.createDungeonMarkerTextures();
        this.createHud();
        this.createSkillBar();

        setMessageHandler((data) => this.handleServerMessage(data));

        this.input.on("pointerdown", (pointer) => {
            if (pointer.rightButtonDown()) {
                this.requestMove(pointer.worldX, pointer.worldY);
            } else if (pointer.leftButtonDown()) {
                this.handlePrimaryClick(pointer.worldX, pointer.worldY);
            }
        });
        this.input.on("pointermove", (pointer) => this.moveDragGhost(pointer.x, pointer.y));
        this.input.on("pointerup", (pointer) => this.finishItemDrag(pointer));

        const keyNames = ["ONE", "TWO", "THREE", "FOUR", "FIVE", "SIX", "SEVEN", "EIGHT", "NINE"];
        keyNames.forEach((keyName, index) => {
            this.input.keyboard.on(`keydown-${keyName}`, () => this.castSkillSlot(index + 1));
        });
        this.input.keyboard.on("keydown-I", () => this.toggleInventory());
        this.input.keyboard.on("keydown-H", () => this.useHealthPotion());

        this.loadVisibleChunks();
    }

    // Loop de renderizacao local: interpola entidades, atualiza HUD e carrega chunks proximos.
    update() {
        this.updateVisualPlayers();
        this.updateVisualMobs();
        this.updateVisualNpcs();
        this.renderPlayers();
        this.renderMobs();
        this.renderNpcs();
        this.renderDrops();
        this.renderChests();
        this.updateHud();
        this.closeChestPanelIfTooFar();
        this.updateCamera();
        this.loadVisibleChunks();
    }

    // Processa snapshots do mundo e eventos em tempo real vindos do backend.
    handleServerMessage(data) {
        if (data.tipo === "worldState") {
            this.players = data.players;
            this.mobs = data.mobs ?? {};
            this.npcs = data.npcs ?? {};
            this.drops = data.drops ?? {};
            this.chests = data.chests ?? {};
            this.syncVisualPlayers();
            this.syncVisualMobs();
            this.syncVisualNpcs();
            this.syncDeathOverlayFromPlayerState();
        }

        if (data.tipo === "chat") {
            console.log(`[CHAT] ${data.nome}: ${data.texto}`);
        }

        if (data.tipo === "combatResult" && data.success) {
            this.playCombatResult(data);
        }

        if (data.tipo === "musicState") {
            dynamicMusic.play(data.state, {
                fadeSeconds: data.fadeSeconds ?? 2.4,
                returnAfterMs: data.returnAfterMs
            });
        }

        if (data.tipo === "playerDeath") {
            this.showDeathOverlay(data.respawnTime);
        }

        if (data.tipo === "inventory") {
            this.inventory = data.inventory;
            this.refreshInventoryPanel();
        }

        if (data.tipo === "lootResult" && data.success) {
            this.inventory = data.inventory;
            this.showLootText(data.pickedItems);
            this.refreshInventoryPanel();

            if (data.source === "chest") {
                this.renderChestPanel(data.chestId, data.chestContents);
            }
        }

        if (data.tipo === "chestOpened" && data.success) {
            this.renderChestPanel(data.chestId, data.contents);
        }

        if (data.tipo === "inventoryDropped" && data.success) {
            this.inventory = data.inventory;
            this.showLootText(data.droppedItems.map((item) => ({
                ...item,
                name: `Dropou ${item.name}`
            })));
            this.refreshInventoryPanel();
        }

        if (data.tipo === "itemUsed") {
            this.handleItemUsed(data);
        }

        if (data.tipo === "questUpdate" && data.success) {
            this.activeQuest = data.quest;
            this.refreshQuestHud();
        }

        if (data.tipo === "questCompleted" && data.success) {
            this.activeQuest = data.quest;
            this.refreshQuestHud();
            this.showQuestCompleted(data.quest);
        }
    }

    syncVisualMobs() {
        Object.keys(this.mobs).forEach((mobId) => {
            const serverMob = this.mobs[mobId];

            if (!this.visualMobs[mobId]) {
                this.visualMobs[mobId] = {
                    x: serverMob.x,
                    y: serverMob.y
                };
            }
        });

        Object.keys(this.visualMobs).forEach((mobId) => {
            if (!this.mobs[mobId]) {
                delete this.visualMobs[mobId];

                this.mobContainers[mobId]?.destroy();
                delete this.mobContainers[mobId];
            }
        });
    }

    syncVisualNpcs() {
        Object.keys(this.npcs).forEach((npcId) => {
            const serverNpc = this.npcs[npcId];

            if (!this.visualNpcs[npcId]) {
                this.visualNpcs[npcId] = {
                    x: serverNpc.x,
                    y: serverNpc.y
                };
            }
        });

        Object.keys(this.visualNpcs).forEach((npcId) => {
            if (!this.npcs[npcId]) {
                delete this.visualNpcs[npcId];

                this.npcContainers[npcId]?.destroy();
                delete this.npcContainers[npcId];
            }
        });
    }

    // Envia ao servidor o destino clicado com limites do mundo aplicados no cliente.
    requestMove(x, y) {
        sendMessage({
            tipo: "move",
            x: Math.floor(Phaser.Math.Clamp(x, 0, this.worldWidth - 1)),
            y: Math.floor(Phaser.Math.Clamp(y, 0, this.worldHeight - 1))
        });
    }

    // Decide se o clique esquerdo abre dialogo, coleta loot, abre bau ou ataca.
    handlePrimaryClick(x, y) {
        const npcId = this.findNpcAt(x, y);

        if (npcId) {
            this.openNpcDialogue(this.npcs[npcId]);
            return;
        }

        const dropId = this.findDropAt(x, y);

        if (dropId) {
            sendMessage({
                tipo: "pickupDrop",
                dropId
            });
            return;
        }

        const chestId = this.findChestAt(x, y);

        if (chestId) {
            sendMessage({
                tipo: "openChest",
                chestId
            });
            return;
        }

        this.requestBasicAttackAt(x, y);
    }

    requestBasicAttackAt(x, y) {
        const targetId = this.findMobAt(x, y);

        if (!targetId) return;

        this.selectedTargetId = targetId;

        sendMessage({
            tipo: "attack",
            targetId,
            skillId: "basic_attack"
        });
    }

    // Usa a skill do slot solicitado contra o alvo atual ou o alvo sob o cursor.
    castSkillSlot(slot) {
        const skill = this.skillsBySlot[slot];

        if (!skill) return;

        const pointer = this.input.activePointer;
        const pointerTargetId = this.findMobAt(pointer.worldX, pointer.worldY);
        const targetId = pointerTargetId ?? this.selectedTargetId;

        if (!targetId || !this.mobs[targetId]) return;

        this.selectedTargetId = targetId;

        sendMessage({
            tipo: "attack",
            targetId,
            skillId: skill.id
        });
    }

    findMobAt(x, y) {
        let bestMobId = null;
        let bestDistance = 999999;

        Object.entries(this.visualMobs).forEach(([mobId, mob]) => {
            const distance = Phaser.Math.Distance.Between(x, y, mob.x, mob.y);

            if (distance < 44 && distance < bestDistance) {
                bestMobId = mobId;
                bestDistance = distance;
            }
        });

        return bestMobId;
    }

    findNpcAt(x, y) {
        let bestNpcId = null;
        let bestDistance = 999999;

        Object.entries(this.visualNpcs).forEach(([npcId, npc]) => {
            const distance = Phaser.Math.Distance.Between(x, y, npc.x, npc.y);

            if (distance < 44 && distance < bestDistance) {
                bestNpcId = npcId;
                bestDistance = distance;
            }
        });

        return bestNpcId;
    }

    findDropAt(x, y) {
        let bestDropId = null;
        let bestDistance = 999999;

        Object.entries(this.drops).forEach(([dropId, drop]) => {
            const distance = Phaser.Math.Distance.Between(x, y, drop.x, drop.y);

            if (distance < 34 && distance < bestDistance) {
                bestDropId = dropId;
                bestDistance = distance;
            }
        });

        return bestDropId;
    }

    findChestAt(x, y) {
        let bestChestId = null;
        let bestDistance = 999999;

        Object.entries(this.chests).forEach(([chestId, chest]) => {
            const distance = Phaser.Math.Distance.Between(x, y, chest.x, chest.y);

            if (distance < 42 && distance < bestDistance) {
                bestChestId = chestId;
                bestDistance = distance;
            }
        });

        return bestChestId;
    }

    // Garante buffers visuais locais para interpolar jogadores recebidos do servidor.
    syncVisualPlayers() {
        Object.keys(this.players).forEach((playerId) => {
            const serverPlayer = this.players[playerId];

            if (!this.visualPlayers[playerId]) {
                this.visualPlayers[playerId] = {
                    x: serverPlayer.x,
                    y: serverPlayer.y
                };
            }
        });

        Object.keys(this.visualPlayers).forEach((playerId) => {
            if (!this.players[playerId]) {
                delete this.visualPlayers[playerId];

                this.playerSprites[playerId]?.destroy();
                this.playerNames[playerId]?.destroy();

                delete this.playerSprites[playerId];
                delete this.playerNames[playerId];
            }
        });
    }

    // Interpola jogadores para suavizar movimento entre snapshots.
    updateVisualPlayers() {
        Object.keys(this.players).forEach((playerId) => {
            const serverPlayer = this.players[playerId];
            const visualPlayer = this.visualPlayers[playerId];

            if (!visualPlayer) return;

            visualPlayer.x = Phaser.Math.Linear(visualPlayer.x, serverPlayer.x, 0.25);
            visualPlayer.y = Phaser.Math.Linear(visualPlayer.y, serverPlayer.y, 0.25);
        });
    }

    updateVisualMobs() {
        Object.keys(this.mobs).forEach((mobId) => {
            const serverMob = this.mobs[mobId];
            const visualMob = this.visualMobs[mobId];

            if (!visualMob) return;

            visualMob.x = Phaser.Math.Linear(visualMob.x, serverMob.x, 0.22);
            visualMob.y = Phaser.Math.Linear(visualMob.y, serverMob.y, 0.22);
        });
    }

    updateVisualNpcs() {
        Object.keys(this.npcs).forEach((npcId) => {
            const serverNpc = this.npcs[npcId];
            const visualNpc = this.visualNpcs[npcId];

            if (!visualNpc) return;

            visualNpc.x = Phaser.Math.Linear(visualNpc.x, serverNpc.x, 0.2);
            visualNpc.y = Phaser.Math.Linear(visualNpc.y, serverNpc.y, 0.2);
        });
    }

    // Cria e atualiza sprites e nomes dos jogadores visiveis.
    renderPlayers() {
        Object.keys(this.players).forEach((playerId) => {
            const serverPlayer = this.players[playerId];
            const visualPlayer = this.visualPlayers[playerId];

            if (!visualPlayer) return;

            if (!this.playerSprites[playerId]) {
                this.playerSprites[playerId] = this.add.sprite(visualPlayer.x, visualPlayer.y, "playerWizard", 0)
                    .setScale(2)
                    .setDepth(10);
            }

            if (!this.playerNames[playerId]) {
                this.playerNames[playerId] = this.add.text(visualPlayer.x, visualPlayer.y - 48, "", {
                    fontSize: "12px",
                    color: "#d8d8d8",
                    stroke: "#000000",
                    strokeThickness: 3
                }).setOrigin(0.5).setDepth(11);
            }

            const sprite = this.playerSprites[playerId];
            const nameText = this.playerNames[playerId];
            const isMoving = Phaser.Math.Distance.Between(
                visualPlayer.x,
                visualPlayer.y,
                serverPlayer.x,
                serverPlayer.y
            ) > 1;

            sprite.setPosition(visualPlayer.x, visualPlayer.y);
            sprite.setAlpha(serverPlayer.dead ? 0.35 : (playerId === this.myPlayerId ? 1 : 0.72));
            sprite.play(isMoving ? "player-walk" : "player-idle", true);

            nameText.setText(playerId === this.myPlayerId ? "Você" : serverPlayer.nome);
            nameText.setPosition(visualPlayer.x, visualPlayer.y - 48);
        });
    }

    // Cria e atualiza representacoes visuais dos mobs e suas barras de vida.
    renderMobs() {
        Object.keys(this.mobs).forEach((mobId) => {
            const mob = this.mobs[mobId];
            const visualMob = this.visualMobs[mobId];

            if (!visualMob) return;

            if (!this.mobContainers[mobId]) {
                this.mobContainers[mobId] = this.createMobContainer(mob, visualMob.x, visualMob.y);
            }

            const container = this.mobContainers[mobId];
            const hpPercent = Phaser.Math.Clamp(mob.hp / mob.maxHp, 0, 1);

            container.setPosition(visualMob.x, visualMob.y);
            container.sprite.setTexture(this.getMobTexture(mob));
            container.sprite.setAlpha(mob.state === "attacking" ? 1 : 0.9);
            this.updateMobAttackAnimation(container, mob);
            container.selectionRing.setVisible(mobId === this.selectedTargetId);
            container.nameText.setText(`${mob.name} Nv.${mob.level}`);
            container.hpFill.displayWidth = 34 * hpPercent;
            container.hpText.setText(`${mob.hp}/${mob.maxHp}`);
        });
    }

    renderNpcs() {
        Object.keys(this.npcs).forEach((npcId) => {
            const npc = this.npcs[npcId];
            const visualNpc = this.visualNpcs[npcId];

            if (!visualNpc) return;

            if (!this.npcContainers[npcId]) {
                this.npcContainers[npcId] = this.createNpcContainer(npc, visualNpc.x, visualNpc.y);
            }

            const container = this.npcContainers[npcId];

            container.setPosition(visualNpc.x, visualNpc.y);
            container.nameText.setText(npc.name);
            container.roleText.setText(npc.role);
        });

        Object.keys(this.npcContainers).forEach((npcId) => {
            if (!this.npcs[npcId]) {
                this.npcContainers[npcId].destroy();
                delete this.npcContainers[npcId];
            }
        });
    }

    createNpcContainer(npc, x, y) {
        const container = this.add.container(x, y).setDepth(9);
        const glow = this.add.circle(0, 14, 24, 0x53d8c7, 0.09)
            .setStrokeStyle(1, 0x53d8c7, 0.55);
        const shadow = this.add.ellipse(0, 18, 36, 10, 0x000000, 0.35);
        const sprite = this.add.image(0, -4, "npcWelcomeGuide").setScale(1.8);
        const interact = this.add.text(0, -52, "!", {
            fontSize: "18px",
            color: "#fff1bc",
            stroke: "#000000",
            strokeThickness: 4
        }).setOrigin(0.5);
        const nameText = this.add.text(0, -38, npc.name, {
            fontSize: "11px",
            color: "#d8fff8",
            stroke: "#000000",
            strokeThickness: 3
        }).setOrigin(0.5);
        const roleText = this.add.text(0, -25, npc.role, {
            fontSize: "9px",
            color: "#c9b98e",
            stroke: "#000000",
            strokeThickness: 2
        }).setOrigin(0.5);

        this.tweens.add({
            targets: interact,
            y: -58,
            duration: 700,
            yoyo: true,
            repeat: -1,
            ease: "Sine.easeInOut"
        });

        container.add([glow, shadow, sprite, interact, nameText, roleText]);
        container.nameText = nameText;
        container.roleText = roleText;

        return container;
    }

    renderDrops() {
        Object.keys(this.drops).forEach((dropId) => {
            const drop = this.drops[dropId];

            if (!this.dropContainers[dropId]) {
                this.dropContainers[dropId] = this.createDropContainer(drop);
            }

            const container = this.dropContainers[dropId];
            container.setPosition(drop.x, drop.y);
            container.label.setText(drop.items?.length > 1 ? `${drop.items.length}` : "!");
        });

        Object.keys(this.dropContainers).forEach((dropId) => {
            if (!this.drops[dropId]) {
                this.dropContainers[dropId].destroy();
                delete this.dropContainers[dropId];
            }
        });
    }

    createDropContainer(drop) {
        const container = this.add.container(drop.x, drop.y).setDepth(6);
        const glow = this.add.circle(0, 0, 13, 0xd9a441, 0.14);
        const gem = this.add.polygon(0, 0, [0, -10, 9, 0, 0, 10, -9, 0], 0xd9a441, 0.92)
            .setStrokeStyle(1, 0x3a2608, 1);
        const label = this.add.text(0, 0, "!", {
            fontSize: "11px",
            color: "#fff1bc",
            stroke: "#000000",
            strokeThickness: 2
        }).setOrigin(0.5);

        this.tweens.add({
            targets: glow,
            scale: { from: 0.8, to: 1.35 },
            alpha: { from: 0.18, to: 0.05 },
            duration: 900,
            yoyo: true,
            repeat: -1
        });

        container.add([glow, gem, label]);
        container.label = label;

        return container;
    }

    renderChests() {
        Object.keys(this.chests).forEach((chestId) => {
            const chest = this.chests[chestId];

            if (!this.chestContainers[chestId]) {
                this.chestContainers[chestId] = this.createChestContainer(chest);
            }

            const container = this.chestContainers[chestId];
            container.setPosition(chest.x, chest.y);
            container.lid.setY(chest.opened ? -10 : -6);
            container.body.setFillStyle(chest.opened ? 0x4a3220 : 0x7a4b22, chest.depleted ? 0.52 : 0.95);
            container.lock.setText(chest.depleted ? "" : (chest.opened ? "..." : "?"));
        });

        Object.keys(this.chestContainers).forEach((chestId) => {
            if (!this.chests[chestId]) {
                this.chestContainers[chestId].destroy();
                delete this.chestContainers[chestId];
            }
        });
    }

    createChestContainer(chest) {
        const container = this.add.container(chest.x, chest.y).setDepth(5);
        const shadow = this.add.ellipse(0, 12, 34, 10, 0x000000, 0.38);
        const body = this.add.rectangle(0, 0, 28, 20, 0x7a4b22, 0.95)
            .setStrokeStyle(2, 0x24150b, 1);
        const lid = this.add.rectangle(0, -6, 30, 9, 0xb77a2a, 0.96)
            .setStrokeStyle(2, 0x24150b, 1);
        const band = this.add.rectangle(0, 0, 6, 20, 0xd6ad57, 0.85);
        const lock = this.add.text(0, -2, "?", {
            fontSize: "10px",
            color: "#fff1bc",
            stroke: "#000000",
            strokeThickness: 2
        }).setOrigin(0.5);

        container.add([shadow, body, lid, band, lock]);
        container.body = body;
        container.lid = lid;
        container.lock = lock;

        return container;
    }

    createMobContainer(mob, x, y) {
        const container = this.add.container(x, y).setDepth(8);
        const selectionRing = this.add.circle(0, 10, 22, 0xffd66b, 0.12)
            .setStrokeStyle(2, 0xffd66b, 0.9)
            .setVisible(false);
        const shadow = this.add.ellipse(0, 15, 34, 10, 0x000000, 0.35);
        const sprite = this.add.image(0, 0, this.getMobTexture(mob)).setScale(1.7);
        const attackArc = this.add.arc(0, -2, 24, -30, 210, false, 0xff2f45, 0.14)
            .setStrokeStyle(4, 0xff4a4a, 0.9)
            .setVisible(false);
        const nameText = this.add.text(0, -35, "", {
            fontSize: "11px",
            color: "#f0dada",
            stroke: "#000000",
            strokeThickness: 3
        }).setOrigin(0.5);
        const hpBack = this.add.rectangle(0, -23, 36, 5, 0x170707, 0.95).setOrigin(0.5);
        const hpFill = this.add.rectangle(-17, -23, 34, 3, 0xb93737, 1).setOrigin(0, 0.5);
        const hpText = this.add.text(0, -17, "", {
            fontSize: "8px",
            color: "#ffffff",
            stroke: "#000000",
            strokeThickness: 2
        }).setOrigin(0.5);

        container.add([selectionRing, shadow, sprite, attackArc, nameText, hpBack, hpFill, hpText]);
        container.selectionRing = selectionRing;
        container.sprite = sprite;
        container.attackArc = attackArc;
        container.attackTween = null;
        container.attackArcTween = null;
        container.nameText = nameText;
        container.hpFill = hpFill;
        container.hpText = hpText;

        return container;
    }

    updateMobAttackAnimation(container, mob) {
        if (mob.state === "attacking") {
            if (!container.attackTween) {
                container.attackTween = this.tweens.add({
                    targets: container.sprite,
                    y: -5,
                    scaleX: 1.95,
                    scaleY: 1.45,
                    duration: 150,
                    yoyo: true,
                    repeat: -1,
                    ease: "Sine.easeInOut"
                });
            }

            if (!container.attackArcTween) {
                container.attackArc.setVisible(true);
                container.attackArcTween = this.tweens.add({
                    targets: container.attackArc,
                    alpha: { from: 0.95, to: 0.1 },
                    scaleX: { from: 0.7, to: 1.35 },
                    scaleY: { from: 0.7, to: 1.35 },
                    angle: { from: -18, to: 18 },
                    duration: 260,
                    repeat: -1,
                    ease: "Sine.easeOut"
                });
            }

            return;
        }

        if (container.attackTween) {
            container.attackTween.stop();
            container.attackTween = null;
            container.sprite.setY(0);
            container.sprite.setScale(1.7);
        }

        if (container.attackArcTween) {
            container.attackArcTween.stop();
            container.attackArcTween = null;
            container.attackArc.setVisible(false);
            container.attackArc.setAlpha(1);
            container.attackArc.setScale(1);
            container.attackArc.setAngle(0);
        }
    }

    getMobTexture(mob) {
        if (mob.type === "boss_spawn") return "mobBoss";
        if (mob.type === "elite_spawn") return "mobElite";
        return "mobShadow";
    }

    createAnimations() {
        if (this.anims.exists("player-idle")) return;

        this.anims.create({
            key: "player-idle",
            frames: [{ key: "playerWizard", frame: 0 }],
            frameRate: 1
        });

        this.anims.create({
            key: "player-walk",
            frames: this.anims.generateFrameNumbers("playerWizard", { start: 0, end: 3 }),
            frameRate: 7,
            repeat: -1
        });

        this.anims.create({
            key: "fireball-fly",
            frames: this.anims.generateFrameNumbers("fireball", { start: 0, end: 3 }),
            frameRate: 12,
            repeat: -1
        });

        [
            ["ice-fly", "iceShard"],
            ["shadow-fly", "shadowBolt"],
            ["soul-fly", "soulBurst"],
            ["arcane-fly", "arcaneMark"]
        ].forEach(([key, texture]) => {
            this.anims.create({
                key,
                frames: this.anims.generateFrameNumbers(texture, { start: 0, end: 3 }),
                frameRate: 12,
                repeat: -1
            });
        });
    }

    createDungeonMarkerTextures() {
        if (this.textures.exists("markerShrine")) return;

        const graphics = this.make.graphics({ x: 0, y: 0, add: false });

        const generate = (key, draw, width = 32, height = 32) => {
            graphics.clear();
            draw(graphics);
            graphics.generateTexture(key, width, height);
        };

        generate("markerPlayerSpawn", (g) => {
            g.fillStyle(0x090712, 0);
            g.fillRect(0, 0, 32, 32);
            g.fillStyle(0x241b34, 0.88);
            g.fillCircle(16, 18, 11);
            g.lineStyle(2, 0xd8b3ff, 0.95);
            g.strokeCircle(16, 18, 10);
            g.lineStyle(1, 0x7b2cff, 0.9);
            g.strokeCircle(16, 18, 6);
            g.fillStyle(0xd8b3ff, 1);
            g.fillRect(15, 8, 2, 20);
            g.fillRect(6, 17, 20, 2);
        });

        generate("markerShrine", (g) => {
            g.fillStyle(0x090712, 0);
            g.fillRect(0, 0, 32, 32);
            g.fillStyle(0x141019, 1);
            g.fillRect(7, 24, 18, 4);
            g.fillStyle(0x3a3344, 1);
            g.fillRect(9, 20, 14, 5);
            g.fillRect(12, 13, 8, 8);
            g.fillStyle(0x5d4b73, 1);
            g.fillRect(11, 11, 10, 3);
            g.fillStyle(0x45a6b8, 0.95);
            g.fillRect(14, 4, 4, 8);
            g.fillRect(13, 6, 6, 4);
            g.fillStyle(0xd8f7ff, 0.95);
            g.fillRect(15, 5, 2, 5);
        });

        generate("markerDoor", (g) => {
            g.fillStyle(0x090712, 0);
            g.fillRect(0, 0, 32, 32);
            g.fillStyle(0x171016, 1);
            g.fillRect(7, 8, 18, 22);
            g.fillStyle(0x3b2b22, 1);
            g.fillRect(10, 11, 12, 19);
            g.lineStyle(2, 0x6b5140, 1);
            g.strokeRect(7, 8, 18, 22);
            g.fillStyle(0xcaa46f, 1);
            g.fillRect(19, 20, 2, 2);
            g.fillStyle(0x120b10, 0.9);
            g.fillRect(12, 13, 2, 16);
            g.fillRect(17, 13, 2, 16);
        });

        generate("markerStairsDown", (g) => {
            g.fillStyle(0x090712, 0);
            g.fillRect(0, 0, 32, 32);
            g.fillStyle(0x0b0910, 0.95);
            g.fillRect(6, 8, 20, 20);
            g.fillStyle(0x312a3c, 1);
            g.fillRect(8, 10, 16, 4);
            g.fillRect(10, 15, 14, 4);
            g.fillRect(12, 20, 12, 4);
            g.fillStyle(0x9a43ff, 0.85);
            g.fillRect(8, 10, 16, 1);
            g.fillRect(10, 15, 14, 1);
            g.fillRect(12, 20, 12, 1);
            g.lineStyle(1, 0x050505, 1);
            g.strokeRect(6, 8, 20, 20);
        });

        generate("markerChest", (g) => {
            g.fillStyle(0x090712, 0);
            g.fillRect(0, 0, 32, 32);
            g.fillStyle(0x24140c, 1);
            g.fillRect(7, 14, 18, 11);
            g.fillStyle(0x7a4b22, 1);
            g.fillRect(8, 12, 16, 5);
            g.fillStyle(0xd9a441, 1);
            g.fillRect(15, 15, 3, 5);
            g.fillRect(8, 17, 16, 2);
            g.lineStyle(2, 0x0a0503, 1);
            g.strokeRect(7, 12, 18, 13);
        });

        graphics.destroy();
    }

    createSkillBar() {
        const startX = this.scale.width / 2 - 198;
        const y = this.scale.height - 56;

        for (let i = 1; i <= 9; i++) {
            const x = startX + (i - 1) * 44;
            const skill = this.skillsBySlot[i];
            const container = this.add.container(x, y).setScrollFactor(0).setDepth(100);
            const background = this.add.rectangle(0, 0, 38, 38, 0x120f18, 0.86);
            const border = this.add.rectangle(0, 0, 38, 38).setStrokeStyle(2, skill ? 0x4e3b66 : 0x2b2235, 1);
            const cooldown = this.add.rectangle(0, 19, 38, 0, 0x050505, 0.72).setOrigin(0.5, 1);
            const number = this.add.text(-14, -15, String(i), {
                fontSize: "10px",
                color: "#d8d8d8"
            });
            const icon = skill
                ? this.add.image(0, 1, skill.icon).setDisplaySize(28, 28)
                : this.add.text(0, 4, "", { fontSize: "16px", color: "#4c4657" }).setOrigin(0.5);
            const mana = this.add.text(0, 16, skill ? String(skill.manaCost) : "", {
                fontSize: "8px",
                color: "#75a7ff",
                stroke: "#000000",
                strokeThickness: 2
            }).setOrigin(0.5);

            container.add([background, icon, border, cooldown, number, mana]);
            container.border = border;
            container.cooldown = cooldown;
            container.skill = skill;
            this.skillSlots.push(container);
        }

        this.scale.on(Phaser.Scale.Events.RESIZE, this.positionSkillBar, this);
    }

    positionSkillBar() {
        const startX = this.scale.width / 2 - 198;
        const y = this.scale.height - 56;

        this.skillSlots.forEach((slot, index) => {
            slot.setPosition(startX + index * 44, y);
        });
    }

    createHud() {
        const panel = this.add.container(24, 22).setScrollFactor(0).setDepth(100);
        const hpBack = this.add.rectangle(0, 0, 220, 14, 0x1a0709, 0.95).setOrigin(0, 0);
        const hpFill = this.add.rectangle(1, 1, 218, 12, 0xb82f3a, 1).setOrigin(0, 0);
        const hpText = this.add.text(110, 7, "HP", {
            fontSize: "11px",
            color: "#ffffff",
            stroke: "#000000",
            strokeThickness: 2
        }).setOrigin(0.5);
        const manaBack = this.add.rectangle(0, 19, 220, 14, 0x07101f, 0.95).setOrigin(0, 0);
        const manaFill = this.add.rectangle(1, 20, 218, 12, 0x2f6fd1, 1).setOrigin(0, 0);
        const manaText = this.add.text(110, 26, "MP", {
            fontSize: "11px",
            color: "#ffffff",
            stroke: "#000000",
            strokeThickness: 2
        }).setOrigin(0.5);
        const progressText = this.add.text(0, 40, "Nv. 1 | XP 0/100 | Gold 0", {
            fontSize: "12px",
            color: "#e2d6b8",
            stroke: "#000000",
            strokeThickness: 3
        });

        panel.add([hpBack, hpFill, hpText, manaBack, manaFill, manaText, progressText]);
        this.hud = { hpFill, hpText, manaFill, manaText, progressText };
    }

    updateHud() {
        const player = this.players[this.myPlayerId];

        if (!player || !this.hud.hpFill) return;

        const hpPercent = Phaser.Math.Clamp(player.hp / player.maxHp, 0, 1);
        const manaPercent = Phaser.Math.Clamp(player.mana / player.maxMana, 0, 1);

        this.hud.hpFill.displayWidth = 218 * hpPercent;
        this.hud.hpText.setText(`HP ${Math.floor(player.hp)}/${player.maxHp}`);
        this.hud.manaFill.displayWidth = 218 * manaPercent;
        this.hud.manaText.setText(`MP ${Math.floor(player.mana)}/${player.maxMana}`);
        this.hud.progressText.setText(`Nv. ${player.level ?? 1} | XP ${Math.floor(player.xp ?? 0)}/${player.xpToNextLevel ?? 100} | Gold ${player.gold ?? 0}`);

        if (player.dead && !this.deathOverlay) {
            this.showDeathOverlay(player.respawnTimer ?? 0);
        }

        if (this.deathOverlay && player.dead) {
            this.deathOverlay.timerText.setText(`renascendo em ${Math.max(0, Math.ceil(player.respawnTimer ?? 0))}s`);
        }

        if (this.deathOverlay && !player.dead) {
            this.hideDeathOverlay();
        }

        this.updateSkillCooldowns(player);
    }

    showDeathOverlay(respawnTime) {
        if (this.deathOverlay) return;

        this.closeNpcDialogue();
        this.closeChestPanel();
        this.hideItemTooltip();
        this.destroyDragGhost();

        const x = this.scale.width / 2;
        const y = this.scale.height / 2;
        const container = this.add.container(x, y).setScrollFactor(0).setDepth(320);
        const background = this.add.rectangle(0, 0, 360, 120, 0x050505, 0.82)
            .setStrokeStyle(2, 0x5d267d, 0.9);
        const title = this.add.text(0, -22, "você morreu", {
            fontSize: "30px",
            color: "#d8b3ff",
            stroke: "#000000",
            strokeThickness: 4
        }).setOrigin(0.5);
        const timerText = this.add.text(0, 26, `renascendo em ${Math.max(0, Math.ceil(respawnTime ?? 0))}s`, {
            fontSize: "15px",
            color: "#d8d8d8",
            stroke: "#000000",
            strokeThickness: 3
        }).setOrigin(0.5);

        container.add([background, title, timerText]);
        container.timerText = timerText;
        this.deathOverlay = container;
    }

    syncDeathOverlayFromPlayerState() {
        const player = this.players[this.myPlayerId];

        if (!player) return;

        if (player.dead && !this.deathOverlay) {
            this.showDeathOverlay(player.respawnTimer ?? 0);
        }

        if (!player.dead && this.deathOverlay) {
            this.hideDeathOverlay();
        }
    }

    hideDeathOverlay() {
        this.deathOverlay?.destroy();
        this.deathOverlay = null;
    }

    updateSkillCooldowns(player) {
        this.skillSlots.forEach((slot) => {
            if (!slot.skill) return;

            const remaining = player.skillCooldowns?.[slot.skill.id] ?? 0;
            const percent = Phaser.Math.Clamp(remaining / slot.skill.cooldown, 0, 1);

            slot.cooldown.displayHeight = 38 * percent;
            slot.border.setStrokeStyle(2, remaining > 0 ? 0x6b2633 : 0x4e3b66, 1);
        });
    }

    playCombatResult(result) {
        const attacker = this.visualPlayers[result.attackerId];
        const target = this.visualMobs[result.targetId];

        if (!attacker || !target) return;

        this.playSkillEffect(result.effect, attacker, target);
        this.showDamageText(target.x, target.y - 42, result.damage, result.critical, result.killed);
        this.showRewardText(target.x, target.y - 62, result.xpGained, result.goldGained);
        this.showLevelUpText(result.playerProgress);

        const playerSprite = this.playerSprites[result.attackerId];
        if (playerSprite) {
            this.tweens.add({
                targets: playerSprite,
                scaleX: 2.2,
                scaleY: 1.85,
                duration: 80,
                yoyo: true
            });
        }
    }

    playSkillEffect(effect, from, to) {
        this.playProjectileEffect(effect, from, to);
    }

    playProjectileEffect(effect, from, to) {
        const effectConfig = {
            fireball: { texture: "fireball", animation: "fireball-fly", burstColor: 0xff7a24, scale: 2 },
            ice: { texture: "iceShard", animation: "ice-fly", burstColor: 0x67d8ff, scale: 2 },
            shadow: { texture: "shadowBolt", animation: "shadow-fly", burstColor: 0x8c5cff, scale: 2 },
            soul: { texture: "soulBurst", animation: "soul-fly", burstColor: 0xd9b3ff, scale: 2.25 },
            arcane: { texture: "arcaneMark", animation: "arcane-fly", burstColor: 0xf2d16b, scale: 1.9 },
            arcane_basic: { texture: "arcaneMark", animation: "arcane-fly", burstColor: 0xd8d8d8, scale: 1.55 }
        }[effect] ?? { texture: "arcaneMark", animation: "arcane-fly", burstColor: 0xffffff, scale: 1.7 };

        const projectile = this.add.sprite(from.x, from.y - 8, effectConfig.texture, 0)
            .setScale(2)
            .setDepth(20);

        projectile.setScale(effectConfig.scale);
        projectile.play(effectConfig.animation);

        this.tweens.add({
            targets: projectile,
            x: to.x,
            y: to.y - 8,
            duration: effect === "arcane_basic" ? 170 : 220,
            ease: "Sine.easeIn",
            onComplete: () => {
                const burst = this.add.circle(to.x, to.y - 8, effect === "arcane_basic" ? 12 : 18, effectConfig.burstColor, 0.35).setDepth(19);
                this.tweens.add({
                    targets: burst,
                    scale: 1.7,
                    alpha: 0,
                    duration: 180,
                    onComplete: () => burst.destroy()
                });
                projectile.destroy();
            }
        });
    }

    showDamageText(x, y, damage, critical, killed) {
        const text = this.add.text(x, y, `${critical ? "CRIT " : ""}-${damage}${killed ? " KO" : ""}`, {
            fontSize: critical ? "18px" : "14px",
            color: critical ? "#ffd66b" : "#ff6f5e",
            stroke: "#000000",
            strokeThickness: 3
        }).setOrigin(0.5).setDepth(30);

        this.tweens.add({
            targets: text,
            y: y - 28,
            alpha: 0,
            duration: 700,
            onComplete: () => text.destroy()
        });
    }

    showRewardText(x, y, xp, gold) {
        if (!xp && !gold) return;

        const text = this.add.text(x, y, `+${xp} XP  +${gold} gold`, {
            fontSize: "13px",
            color: "#ffd66b",
            stroke: "#000000",
            strokeThickness: 3
        }).setOrigin(0.5).setDepth(30);

        this.tweens.add({
            targets: text,
            y: y - 24,
            alpha: 0,
            duration: 900,
            onComplete: () => text.destroy()
        });
    }

    showLevelUpText(progress) {
        if (!progress?.leveledUp) return;

        const text = this.add.text(this.scale.width / 2, 112, `Nivel ${progress.level}!`, {
            fontSize: "30px",
            color: "#d9b3ff",
            stroke: "#000000",
            strokeThickness: 5
        }).setOrigin(0.5).setScrollFactor(0).setDepth(260);

        this.tweens.add({
            targets: text,
            y: 82,
            alpha: 0,
            duration: 1800,
            ease: "Sine.easeOut",
            onComplete: () => text.destroy()
        });
    }

    openNpcDialogue(npc) {
        if (!npc) return;

        if (npc.questId) {
            sendMessage({
                tipo: "acceptQuest",
                questId: npc.questId
            });
        }

        this.closeChestPanel();
        this.hideItemTooltip();
        this.destroyDragGhost();
        this.dialoguePanel?.destroy();
        this.dialogueTypingEvent?.remove(false);

        this.activeDialogue = {
            npc,
            index: 0,
            fullText: "",
            visibleText: "",
            finishedTyping: false
        };

        const width = Math.min(this.scale.width - 40, 760);
        const height = 190;
        const x = (this.scale.width - width) / 2;
        const y = this.scale.height - height - 22;
        const portraitSize = 128;
        const portraitX = width - portraitSize - 20;
        const textWidth = width - portraitSize - 58;
        const container = this.add.container(x, y).setScrollFactor(0).setDepth(220);
        const frame = this.add.rectangle(0, 0, width, height, 0x2f1a10, 0.96)
            .setOrigin(0)
            .setStrokeStyle(4, 0xb8792f, 1)
            .setInteractive();
        const inner = this.add.rectangle(10, 10, width - 20, height - 20, 0xf0b15d, 0.96)
            .setOrigin(0)
            .setStrokeStyle(2, 0x6b3618, 1)
            .setInteractive();
        const textBox = this.add.rectangle(20, 22, textWidth, height - 44, 0xf5c374, 0.94)
            .setOrigin(0)
            .setStrokeStyle(2, 0x8b4c1f, 0.75)
            .setInteractive();
        const portraitFrame = this.add.rectangle(portraitX - 4, 20, portraitSize + 8, portraitSize + 8, 0xf8dca8, 1)
            .setOrigin(0)
            .setStrokeStyle(3, 0x8b4c1f, 1);
        const portrait = this.add.image(portraitX + portraitSize / 2, 24 + portraitSize / 2, "npcWelcomeGuidePortrait")
            .setDisplaySize(portraitSize, portraitSize);
        const namePlate = this.add.rectangle(portraitX - 4, 154, portraitSize + 8, 25, 0xf7d89d, 1)
            .setOrigin(0)
            .setStrokeStyle(2, 0x8b4c1f, 1);
        const name = this.add.text(portraitX + portraitSize / 2, 160, npc.name, {
            fontSize: "13px",
            color: "#3b1f13",
            fontStyle: "bold"
        }).setOrigin(0.5);
        const role = this.add.text(portraitX + portraitSize / 2, 173, npc.role ?? "", {
            fontSize: "8px",
            color: "#5a2d18"
        }).setOrigin(0.5);
        const dialogueText = this.add.text(34, 36, "", {
            fontSize: "15px",
            color: "#3b1f13",
            lineSpacing: 6,
            wordWrap: { width: textWidth - 28 }
        });
        const nextButton = this.add.text(34, height - 42, "Proximo", {
            fontSize: "13px",
            color: "#3b1f13",
            backgroundColor: "#f7d89d",
            padding: { x: 14, y: 6 }
        }).setInteractive({ useHandCursor: true });
        const closeButton = this.add.text(width - 38, 14, "X", {
            fontSize: "14px",
            color: "#3b1f13",
            backgroundColor: "#f7d89d",
            padding: { x: 8, y: 4 }
        }).setInteractive({ useHandCursor: true });

        [frame, inner, textBox, nextButton, closeButton].forEach((element) => {
            element.on("pointerdown", (pointer) => pointer.event.stopPropagation());
            element.on("pointerup", (pointer) => pointer.event.stopPropagation());
        });
        nextButton.on("pointerup", () => this.advanceNpcDialogue());
        closeButton.on("pointerup", () => this.closeNpcDialogue());

        container.add([
            frame,
            inner,
            textBox,
            portraitFrame,
            portrait,
            namePlate,
            name,
            role,
            dialogueText,
            nextButton,
            closeButton
        ]);
        container.dialogueText = dialogueText;
        container.nextButton = nextButton;

        this.dialoguePanel = container;
        this.startDialogueLine();
    }

    startDialogueLine() {
        if (!this.activeDialogue || !this.dialoguePanel) return;

        const { npc, index } = this.activeDialogue;
        const fullText = npc.dialogue?.[index] ?? "";

        this.dialogueTypingEvent?.remove(false);
        this.activeDialogue.fullText = fullText;
        this.activeDialogue.visibleText = "";
        this.activeDialogue.finishedTyping = false;
        this.dialoguePanel.dialogueText.setText("");
        this.dialoguePanel.nextButton.setText(index >= (npc.dialogue?.length ?? 1) - 1 ? "Fechar" : "Proximo");

        if (!fullText.length) {
            this.activeDialogue.finishedTyping = true;
            return;
        }

        this.dialogueTypingEvent = this.time.addEvent({
            delay: 22,
            repeat: fullText.length - 1,
            callback: () => {
                if (!this.activeDialogue || !this.dialoguePanel) return;

                const nextLength = this.activeDialogue.visibleText.length + 1;
                this.activeDialogue.visibleText = this.activeDialogue.fullText.slice(0, nextLength);
                this.dialoguePanel.dialogueText.setText(this.activeDialogue.visibleText);

                if (nextLength >= this.activeDialogue.fullText.length) {
                    this.activeDialogue.finishedTyping = true;
                    this.dialogueTypingEvent?.remove(false);
                    this.dialogueTypingEvent = null;
                }
            }
        });
    }

    advanceNpcDialogue() {
        if (!this.activeDialogue || !this.dialoguePanel) return;

        if (!this.activeDialogue.finishedTyping) {
            this.dialogueTypingEvent?.remove(false);
            this.dialogueTypingEvent = null;
            this.activeDialogue.visibleText = this.activeDialogue.fullText;
            this.activeDialogue.finishedTyping = true;
            this.dialoguePanel.dialogueText.setText(this.activeDialogue.fullText);
            return;
        }

        const lastIndex = (this.activeDialogue.npc.dialogue?.length ?? 1) - 1;

        if (this.activeDialogue.index >= lastIndex) {
            this.closeNpcDialogue();
            return;
        }

        this.activeDialogue.index += 1;
        this.startDialogueLine();
    }

    closeNpcDialogue() {
        this.dialogueTypingEvent?.remove(false);
        this.dialogueTypingEvent = null;
        this.dialoguePanel?.destroy();
        this.dialoguePanel = null;
        this.activeDialogue = null;
    }

    tryUseInventoryItemFromClick(item) {
        const now = this.time.now;
        const isDoubleClick = this.lastInventoryClick &&
            this.lastInventoryClick.inventoryId === item.inventoryId &&
            now - this.lastInventoryClick.time < 360;

        this.lastInventoryClick = {
            inventoryId: item.inventoryId,
            time: now
        };

        if (!isDoubleClick || item.itemId !== 3) {
            return false;
        }

        this.destroyDragGhost();
        this.hideItemTooltip();

        sendMessage({
            tipo: "useInventoryItem",
            inventoryId: item.inventoryId
        });

        return true;
    }

    handleItemUsed(data) {
        if (!data.success) {
            this.showSystemText(this.getItemUseErrorText(data.reason));
            return;
        }

        this.inventory = data.inventory;

        if (this.players[this.myPlayerId]) {
            this.players[this.myPlayerId].hp = data.hp;
            this.players[this.myPlayerId].maxHp = data.maxHp;
        }

        this.refreshInventoryPanel();
        this.showSystemText(`+${data.healed} HP`);
    }

    useHealthPotion() {
        sendMessage({ tipo: "useHealthPotion" });
    }

    getItemUseErrorText(reason) {
        return {
            full_health: "Sua vida já está cheia",
            health_potion_not_found: "Você não tem poção de vida",
            player_dead: "Você não pode usar isso agora",
            item_not_usable: "Este item ainda não pode ser usado",
            inventory_item_not_found: "Item não encontrado"
        }[reason] ?? "Não foi possível usar o item";
    }

    showSystemText(message) {
        const text = this.add.text(this.scale.width / 2, 122, message, {
            fontSize: "14px",
            color: "#ffd66b",
            stroke: "#000000",
            strokeThickness: 3
        }).setOrigin(0.5).setScrollFactor(0).setDepth(230);

        this.tweens.add({
            targets: text,
            y: 96,
            alpha: 0,
            duration: 950,
            onComplete: () => text.destroy()
        });
    }

    refreshQuestHud() {
        this.questHud?.destroy();
        this.questHud = null;

        if (!this.activeQuest || this.activeQuest.status !== "active") return;

        const width = 270;
        const x = this.scale.width - width - 24;
        const y = 24;
        const container = this.add.container(x, y).setScrollFactor(0).setDepth(120);
        const background = this.add.rectangle(0, 0, width, 76, 0x09070c, 0.86)
            .setOrigin(0)
            .setStrokeStyle(2, 0x7d5a25, 0.9);
        const title = this.add.text(12, 10, "Missão ativa", {
            fontSize: "13px",
            color: "#ffe0a3",
            stroke: "#000000",
            strokeThickness: 3
        });
        const questName = this.add.text(12, 32, this.activeQuest.title, {
            fontSize: "11px",
            color: "#e8ddff",
            stroke: "#000000",
            strokeThickness: 2
        });
        const progress = this.add.text(12, 52, `${this.activeQuest.targetName}: ${this.activeQuest.current}/${this.activeQuest.required}`, {
            fontSize: "11px",
            color: "#d8d8d8",
            stroke: "#000000",
            strokeThickness: 2
        });

        container.add([background, title, questName, progress]);
        this.questHud = container;
    }

    showQuestCompleted(quest) {
        this.questHud?.destroy();
        this.questHud = null;

        const container = this.add.container(this.scale.width / 2, 130).setScrollFactor(0).setDepth(240);
        const background = this.add.rectangle(0, 0, 420, 84, 0x0b0805, 0.88)
            .setStrokeStyle(3, 0xd9a441, 1);
        const title = this.add.text(0, -18, "Missão cumprida", {
            fontSize: "26px",
            color: "#ffd66b",
            stroke: "#000000",
            strokeThickness: 4
        }).setOrigin(0.5);
        const subtitle = this.add.text(0, 18, quest.title, {
            fontSize: "13px",
            color: "#f4ead1",
            stroke: "#000000",
            strokeThickness: 3
        }).setOrigin(0.5);

        container.add([background, title, subtitle]);

        this.tweens.add({
            targets: container,
            y: 100,
            alpha: 0,
            delay: 1600,
            duration: 900,
            onComplete: () => container.destroy()
        });
    }

    // Abre ou fecha o painel de inventario e pede estado atualizado ao servidor.
    toggleInventory() {
        if (this.inventoryPanel) {
            this.closeChestPanel();
            this.hideItemTooltip();
            this.destroyDragGhost();
            this.inventoryPanel.destroy();
            this.inventoryPanel = null;
            return;
        }

        sendMessage({ tipo: "getInventory" });
        this.renderInventoryPanel();
    }

    refreshInventoryPanel() {
        if (!this.inventoryPanel) return;

        this.hideItemTooltip();
        this.destroyDragGhost();
        this.inventoryPanel.destroy();
        this.inventoryPanel = null;
        this.inventoryPanelBounds = null;
        this.renderInventoryPanel();
    }

    // Desenha o inventario arrastavel com slots, icones e quantidades.
    renderInventoryPanel() {
        const x = 22;
        const y = 86;
        const columns = 5;
        const rows = 4;
        const slotSize = 46;
        const width = columns * slotSize + 24;
        const height = rows * slotSize + 74;
        const container = this.add.container(x, y).setScrollFactor(0).setDepth(160);
        this.inventoryPanelBounds = {
            x,
            y,
            right: x + width,
            bottom: y + height
        };
        const background = this.add.rectangle(0, 0, width, height, 0x08070b, 0.9)
            .setOrigin(0)
            .setStrokeStyle(2, 0x4b3a5f, 0.95)
            .setInteractive();
        background.on("pointerdown", (pointer) => pointer.event.stopPropagation());
        const title = this.add.text(12, 10, "Inventario", {
            fontSize: "15px",
            color: "#e9ddff",
            stroke: "#000000",
            strokeThickness: 3
        });
        const goldText = this.add.text(12, 32, `Gold ${this.players[this.myPlayerId]?.gold ?? 0}`, {
            fontSize: "11px",
            color: "#ffd66b",
            stroke: "#000000",
            strokeThickness: 2
        });

        container.add([background, title, goldText]);

        for (let index = 0; index < columns * rows; index++) {
            const col = index % columns;
            const row = Math.floor(index / columns);
            const slotX = 12 + col * slotSize;
            const slotY = 58 + row * slotSize;
            const item = this.inventory[index];
            const slot = this.add.rectangle(slotX, slotY, 40, 40, 0x15111d, 0.94)
                .setOrigin(0)
                .setStrokeStyle(1, item ? 0x8b6f3b : 0x33283e, 1)
                .setInteractive();

            container.add(slot);

            if (!item) continue;

            const icon = this.add.image(slotX + 20, slotY + 18, this.getItemIconKey(item))
                .setDisplaySize(28, 28);
            const quantity = this.add.text(slotX + 35, slotY + 28, item.quantity > 1 ? String(item.quantity) : "", {
                fontSize: "10px",
                color: "#fff1bc",
                stroke: "#000000",
                strokeThickness: 2
            }).setOrigin(1, 0);
            const name = this.add.text(slotX + 4, slotY + 28, this.compactItemName(item.name), {
                fontSize: "7px",
                color: "#d8d8d8"
            });

            slot.on("pointerover", (pointer) => this.showItemTooltip(item, pointer.x, pointer.y));
            slot.on("pointermove", (pointer) => this.moveItemTooltip(pointer.x, pointer.y));
            slot.on("pointerout", () => this.hideItemTooltip());
            slot.on("pointerdown", (pointer) => {
                if (this.tryUseInventoryItemFromClick(item)) {
                    pointer.event?.stopPropagation();
                    return;
                }

                this.startItemDrag(item, "inventory", {
                    inventoryId: item.inventoryId
                }, pointer);
            });

            container.add([icon, quantity, name]);
        }

        this.inventoryPanel = container;
    }

    // Desenha o painel do bau aberto e permite transferir itens para o inventario.
    renderChestPanel(chestId, contents = []) {
        this.chestPanel?.destroy();
        this.chestPanel = null;
        this.chestPanelBounds = null;
        this.hideItemTooltip();
        this.destroyDragGhost();
        this.openChestId = chestId;

        const x = this.scale.width - 248;
        const y = 88;
        const height = Math.max(112, 58 + contents.length * 42);
        const container = this.add.container(x, y).setScrollFactor(0).setDepth(165);
        this.chestPanelBounds = {
            x,
            y,
            right: x + 226,
            bottom: y + height
        };
        const background = this.add.rectangle(0, 0, 226, height, 0x090806, 0.92)
            .setOrigin(0)
            .setStrokeStyle(2, 0x7d5a25, 0.95)
            .setInteractive();
        background.on("pointerdown", (pointer) => pointer.event.stopPropagation());
        const title = this.add.text(12, 10, "Bau", {
            fontSize: "15px",
            color: "#ffe0a3",
            stroke: "#000000",
            strokeThickness: 3
        });
        const hint = this.add.text(12, 31, contents.length ? "arraste para o inventario" : "vazio", {
            fontSize: "10px",
            color: "#c9b98e",
            stroke: "#000000",
            strokeThickness: 2
        });

        container.add([background, title, hint]);

        contents.forEach((item, index) => {
            const rowY = 56 + index * 42;
            const row = this.add.rectangle(12, rowY, 202, 34, 0x18120a, 0.95)
                .setOrigin(0)
                .setStrokeStyle(1, 0x5e421d, 1)
                .setInteractive({ useHandCursor: true });
            const icon = this.add.image(30, rowY + 17, this.getItemIconKey(item))
                .setDisplaySize(24, 24);
            const name = this.add.text(48, rowY + 7, item.name, {
                fontSize: "10px",
                color: "#f4ead1",
                stroke: "#000000",
                strokeThickness: 2
            });
            const quantity = this.add.text(204, rowY + 18, `x${item.quantity}`, {
                fontSize: "10px",
                color: "#ffd66b",
                stroke: "#000000",
                strokeThickness: 2
            }).setOrigin(1, 0.5);

            row.on("pointerdown", (pointer) => this.startItemDrag(this.hydrateItemFallback(item), "chest", {
                chestId,
                itemIndex: index
            }, pointer));
            row.on("pointerup", (pointer) => this.finishItemDrag(pointer, {
                allowClickTransfer: true
            }));
            row.on("pointerover", (pointer) => this.showItemTooltip(this.hydrateItemFallback(item), pointer.x, pointer.y));
            row.on("pointermove", (pointer) => this.moveItemTooltip(pointer.x, pointer.y));
            row.on("pointerout", () => this.hideItemTooltip());

            container.add([row, icon, name, quantity]);
        });

        this.chestPanel = container;

        if (!this.inventoryPanel) {
            this.renderInventoryPanel();
        }
    }

    showLootText(items = []) {
        if (!items.length) return;

        const text = this.add.text(this.scale.width / 2, 94, `+ ${items.map((item) => `${item.name} x${item.quantity}`).join(", ")}`, {
            fontSize: "13px",
            color: "#fff1bc",
            stroke: "#000000",
            strokeThickness: 3
        }).setOrigin(0.5).setScrollFactor(0).setDepth(210);

        this.tweens.add({
            targets: text,
            y: 70,
            alpha: 0,
            duration: 1400,
            onComplete: () => text.destroy()
        });
    }

    getItemIconKey(item) {
        return {
            1: "itemSwordRusty",
            2: "itemCloakTorn",
            3: "itemPotionHealth",
            4: "itemSoulFragment",
            5: "itemDryWood"
        }[item.itemId] ?? "itemDefault";
    }

    // Inicia o arraste visual de um item do inventario ou do bau.
    startItemDrag(item, source, payload, pointer) {
        pointer.event?.stopPropagation();
        this.hideItemTooltip();
        this.destroyDragGhost();

        this.dragGhost = {
            source,
            payload,
            item,
            startX: pointer.x,
            startY: pointer.y,
            container: this.add.container(pointer.x, pointer.y).setScrollFactor(0).setDepth(240)
        };

        const background = this.add.rectangle(0, 0, 42, 42, 0x09070c, 0.78)
            .setStrokeStyle(2, 0xd8b3ff, 0.85);
        const icon = this.add.image(0, 0, this.getItemIconKey(item)).setDisplaySize(30, 30);

        this.dragGhost.container.add([background, icon]);
    }

    moveDragGhost(x, y) {
        this.dragGhost?.container.setPosition(x, y);
    }

    // Finaliza o arraste e decide se o item vai para o inventario ou vira drop no mundo.
    finishItemDrag(pointer, options = {}) {
        const drag = this.dragGhost;

        if (!drag) return;

        pointer.event?.stopPropagation();

        const overInventory = this.isPointerOverBounds(pointer, this.inventoryPanelBounds, 20);
        const overChest = this.isPointerOverBounds(pointer, this.chestPanelBounds, 4);
        const dragDistance = Phaser.Math.Distance.Between(pointer.x, pointer.y, drag.startX, drag.startY);
        const worldX = Math.floor(pointer.worldX);
        const worldY = Math.floor(pointer.worldY);

        this.destroyDragGhost();

        if (drag.source === "chest" && (overInventory || options.allowClickTransfer || dragDistance < 8)) {
            sendMessage({
                tipo: "takeChestItem",
                chestId: drag.payload.chestId,
                itemIndex: drag.payload.itemIndex
            });
            return;
        }

        if (drag.source === "inventory" && !overInventory && !overChest) {
            sendMessage({
                tipo: "dropInventoryItem",
                inventoryId: drag.payload.inventoryId,
                x: worldX,
                y: worldY
            });
        }
    }

    destroyDragGhost() {
        this.dragGhost?.container.destroy();
        this.dragGhost = null;
    }

    closeChestPanel() {
        this.chestPanel?.destroy();
        this.chestPanel = null;
        this.chestPanelBounds = null;
        this.openChestId = null;
        this.hideItemTooltip();

        if (this.dragGhost?.source === "chest") {
            this.destroyDragGhost();
        }
    }

    closeChestPanelIfTooFar() {
        if (!this.chestPanel || !this.openChestId) return;

        const player = this.visualPlayers[this.myPlayerId] ?? this.players[this.myPlayerId];
        const chest = this.chests[this.openChestId];

        if (!player || !chest) {
            this.closeChestPanel();
            return;
        }

        const distance = Phaser.Math.Distance.Between(player.x, player.y, chest.x, chest.y);

        if (distance > 96) {
            this.closeChestPanel();
        }
    }

    isPointerOverBounds(pointer, bounds, margin = 0) {
        if (!bounds) return false;

        return pointer.x >= bounds.x - margin &&
            pointer.x <= bounds.right + margin &&
            pointer.y >= bounds.y - margin &&
            pointer.y <= bounds.bottom + margin;
    }

    hydrateItemFallback(item) {
        const fallback = {
            1: { type: "weapon", attack: 5, defense: 0, value: 10, description: "Uma espada velha, marcada por batalhas esquecidas." },
            2: { type: "armor", attack: 0, defense: 2, value: 8, description: "Um manto escuro usado por viajantes perdidos." },
            3: { type: "consumable", attack: 0, defense: 0, value: 5, description: "Restaura uma pequena quantidade de HP.", heal: 20 },
            4: { type: "material", attack: 0, defense: 0, value: 3, description: "Material usado futuramente em crafting." },
            5: { type: "material", attack: 0, defense: 0, value: 2, description: "Madeira seca para receitas simples." }
        }[item.itemId] ?? {};

        return {
            ...fallback,
            ...item
        };
    }

    // Mostra um tooltip resumindo nome, tipo, descricao e atributos do item.
    showItemTooltip(item, pointerX, pointerY) {
        this.hideItemTooltip();

        const fullItem = this.hydrateItemFallback(item);
        const lines = this.getItemTooltipLines(fullItem);
        const width = 238;
        const height = 48 + lines.length * 16;
        const tooltip = this.add.container(0, 0).setScrollFactor(0).setDepth(230);
        const background = this.add.rectangle(0, 0, width, height, 0x08070b, 0.96)
            .setOrigin(0)
            .setStrokeStyle(2, 0x7e638f, 0.95);
        const icon = this.add.image(18, 19, this.getItemIconKey(fullItem)).setDisplaySize(26, 26);
        const title = this.add.text(38, 9, fullItem.name ?? "Item", {
            fontSize: "13px",
            color: "#f3eaff",
            stroke: "#000000",
            strokeThickness: 3
        });
        const type = this.add.text(38, 27, this.getItemTypeLabel(fullItem.type), {
            fontSize: "10px",
            color: "#bda8cf"
        });

        tooltip.add([background, icon, title, type]);

        lines.forEach((line, index) => {
            tooltip.add(this.add.text(10, 48 + index * 16, line, {
                fontSize: "10px",
                color: line.startsWith("+") || line.startsWith("Recupera") ? "#ffd66b" : "#d8d8d8",
                wordWrap: { width: width - 20 }
            }));
        });

        this.itemTooltip = tooltip;
        this.moveItemTooltip(pointerX, pointerY);
    }

    moveItemTooltip(pointerX, pointerY) {
        if (!this.itemTooltip) return;

        const bounds = this.itemTooltip.getBounds();
        const x = Phaser.Math.Clamp(pointerX + 18, 8, this.scale.width - bounds.width - 8);
        const y = Phaser.Math.Clamp(pointerY + 18, 8, this.scale.height - bounds.height - 8);

        this.itemTooltip.setPosition(x, y);
    }

    hideItemTooltip() {
        this.itemTooltip?.destroy();
        this.itemTooltip = null;
    }

    getItemTooltipLines(item) {
        const lines = [];

        if (item.description) {
            lines.push(item.description);
        }

        if (item.attack > 0) {
            lines.push(`+${item.attack} ataque`);
        }

        if (item.defense > 0) {
            lines.push(`+${item.defense} defesa`);
        }

        if (item.heal > 0 || item.itemId === 3) {
            lines.push(`Recupera ${item.heal ?? 20} HP`);
        }

        if (item.value > 0) {
            lines.push(`Valor: ${item.value} gold`);
        }

        if (item.stackable) {
            lines.push("Acumula no mesmo slot");
        }

        return lines.length ? lines : ["Item misterioso."];
    }

    getItemTypeLabel(type) {
        return {
            weapon: "Arma",
            armor: "Armadura",
            consumable: "Consumível",
            material: "Material",
            quest: "Missao"
        }[type] ?? "Item";
    }

    compactItemName(name = "") {
        const cleanName = name.trim();
        return cleanName.length > 8 ? `${cleanName.slice(0, 7)}.` : cleanName;
    }

    // Mantem a camera centralizada no jogador local.
    updateCamera() {
        const visualPlayer = this.visualPlayers[this.myPlayerId];

        if (!visualPlayer) return;

        this.cameras.main.centerOn(visualPlayer.x, visualPlayer.y);
    }

    getFocusPosition() {
        const visualPlayer = this.visualPlayers[this.myPlayerId];

        if (visualPlayer) {
            return visualPlayer;
        }

        return { x: 100, y: 100 };
    }

    // Carrega apenas os chunks proximos da camera para reduzir custo de renderizacao.
    loadVisibleChunks() {
        const focus = this.getFocusPosition();
        const playerChunkX = Math.floor(focus.x / this.chunkSize);
        const playerChunkY = Math.floor(focus.y / this.chunkSize);

        for (let dx = -1; dx <= 1; dx++) {
            for (let dy = -1; dy <= 1; dy++) {
                this.loadChunk(playerChunkX + dx, playerChunkY + dy);
            }
        }
    }

    // Materializa um chunk especifico do mapa no mundo Phaser.
    loadChunk(cx, cy) {
        const key = `map_chunk_${cx}_${cy}`;

        if (this.chunks[key]) return;
        if (!this.availableChunks.has(key)) return;

        if (!this.cache.tilemap.has(key)) {
            if (this.missingChunks.has(key)) return;

            this.missingChunks.add(key);
            console.warn(`[MapScene] Chunk nao encontrado: ${key}`);
            return;
        }

        const map = this.make.tilemap({ key });
        const tileset = map.addTilesetImage("world_tiles", "worldTiles");
        const groundLayerName = map.layers.find((layer) => layer.name === "Ground")?.name;
        const wallLayerName = map.layers.find((layer) => layer.name === "Walls")?.name;

        if (!tileset || !groundLayerName || !wallLayerName) {
            console.warn(`[MapScene] Chunk invalido: ${key}`);
            return;
        }

        const groundLayer = map.createLayer(groundLayerName, tileset, cx * this.chunkSize, cy * this.chunkSize);
        const wallLayer = map.createLayer(wallLayerName, tileset, cx * this.chunkSize, cy * this.chunkSize);

        groundLayer.setDepth(0);
        wallLayer.setDepth(1);
        wallLayer.setCollision([2]);

        this.wallLayers.push(wallLayer);
        this.renderChunkObjects(map, cx, cy, key);

        this.chunks[key] = {
            map,
            groundLayer,
            wallLayer
        };
        console.log(`[MapScene] Chunk carregado: ${key}`);
    }

    renderChunkObjects(map, cx, cy, key) {
        if (this.objectMarkers[key]) return;

        const objectLayer = map.getObjectLayer?.("Objects") ?? map.objects?.find((layer) => layer.name === "Objects");
        const objects = objectLayer?.objects ?? [];
        const markers = [];
        const offsetX = cx * this.chunkSize;
        const offsetY = cy * this.chunkSize;

        objects.forEach((object) => {
            const x = offsetX + object.x;
            const y = offsetY + object.y;
            const marker = this.createDungeonMarker(object.type, x, y);

            if (marker) {
                markers.push(marker);
            }
        });

        this.objectMarkers[key] = markers;
    }

    createDungeonMarker(type, x, y) {
        if (type === "mob_spawn" || type === "elite_spawn" || type === "boss_spawn") {
            return null;
        }

        const markerTexture = {
            chest: "markerChest",
            shrine: "markerShrine",
            door: "markerDoor",
            stairs_down: "markerStairsDown",
            player_spawn: "markerPlayerSpawn"
        }[type];

        if (!markerTexture) return null;

        const container = this.add.container(x, y).setDepth(4);
        const shadow = this.add.ellipse(0, 11, 26, 9, 0x000000, 0.35);
        const icon = this.add.image(0, 0, markerTexture)
            .setOrigin(0.5)
            .setScale(1.25);

        container.add([shadow, icon]);

        if (type === "shrine" || type === "player_spawn" || type === "stairs_down") {
            const glowColor = type === "shrine" ? 0x45a6b8 : 0x9a43ff;
            const glow = this.add.circle(0, 2, 14, glowColor, 0.12);
            container.addAt(glow, 0);

            this.tweens.add({
                targets: glow,
                alpha: 0.28,
                scale: 1.2,
                duration: 1200,
                yoyo: true,
                repeat: -1,
                ease: "Sine.easeInOut"
            });
        }

        return container;
    }
}
