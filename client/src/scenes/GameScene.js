import Phaser from "phaser";
import { connectToServer, sendMessage } from "../network/socket.js";

// Cena antiga de teste usada para validar movimento e sincronizacao basica de jogadores.
export default class GameScene extends Phaser.Scene {
    constructor() {
        super("GameScene");

        this.players = {};
        this.playerGraphics = {};
        this.playerNames = {};
        this.visualPlayers = {};

        this.myPlayerId = null;

        this.worldWidth = 2000;
        this.worldHeight = 2000;
    }

    preload() {
    }

    // Cria um mapa temporario simples e conecta ao servidor para testes de rede.
    create() {
        this.cameras.main.setBackgroundColor("#050505");

        this.physics.world.setBounds(0, 0, this.worldWidth, this.worldHeight);
        this.cameras.main.setBounds(0, 0, this.worldWidth, this.worldHeight);

        this.createTemporaryMap();

        this.titleText = this.add.text(20, 20, "Whispers of the Soul", {
            fontSize: "24px",
            color: "#d8d8d8"
        }).setScrollFactor(0);

        this.helpText = this.add.text(20, 50, "Botão direito: mover | Movimento com interpolação", {
            fontSize: "14px",
            color: "#777777"
        }).setScrollFactor(0);

        this.positionText = this.add.text(20, 75, "Posição: x:0 y:0", {
            fontSize: "14px",
            color: "#777777"
        }).setScrollFactor(0);

        this.input.mouse.disableContextMenu();

        this.input.on("pointerdown", (pointer) => {
            if (pointer.rightButtonDown()) {
                this.requestMove(pointer.worldX, pointer.worldY);
            }
        });

        connectToServer((data) => {
            this.handleServerMessage(data);
        });
    }

    update() {
        this.updateVisualPlayers();
        this.renderPlayers();
        this.updateCamera();
        this.updateHud();
    }

    // Desenha um cenario placeholder com grade para testes de navegacao.
    createTemporaryMap() {
        const graphics = this.add.graphics();

        graphics.fillStyle(0x070707, 1);
        graphics.fillRect(0, 0, this.worldWidth, this.worldHeight);

        graphics.lineStyle(1, 0x151515, 1);

        const gridSize = 100;

        for (let x = 0; x <= this.worldWidth; x += gridSize) {
            graphics.lineBetween(x, 0, x, this.worldHeight);
        }

        for (let y = 0; y <= this.worldHeight; y += gridSize) {
            graphics.lineBetween(0, y, this.worldWidth, y);
        }

        graphics.lineStyle(4, 0x333333, 1);
        graphics.strokeRect(0, 0, this.worldWidth, this.worldHeight);

        this.add.text(120, 120, "Floresta Morta", {
            fontSize: "28px",
            color: "#2f2f2f"
        });

        this.add.text(900, 500, "Ruínas Antigas", {
            fontSize: "28px",
            color: "#2f2f2f"
        });

        this.add.text(1450, 1450, "Caverna Profunda", {
            fontSize: "28px",
            color: "#2f2f2f"
        });

        this.createFogMarks();
    }

    createFogMarks() {
        for (let i = 0; i < 35; i++) {
            const x = Phaser.Math.Between(50, this.worldWidth - 50);
            const y = Phaser.Math.Between(50, this.worldHeight - 50);
            const radius = Phaser.Math.Between(20, 80);

            const fog = this.add.circle(x, y, radius, 0x111111, 0.25);
            fog.setStrokeStyle(1, 0x1f1f1f, 0.2);
        }
    }

    // Trata apenas eventos essenciais para o prototipo antigo desta cena.
    handleServerMessage(data) {
    if (data.tipo === "connected") {
        console.log("[CLIENT] Conectado. Enviando login temporário...");

        sendMessage({
            tipo: "login",
            username: "antonio",
            password: "123456"
        });
    }

    if (data.tipo === "loginSuccess") {
        this.myPlayerId = data.playerId;
        console.log("[CLIENT] Login realizado. Meu ID:", this.myPlayerId);
    }

    if (data.tipo === "loginError") {
        console.log("[CLIENT] Erro de login:", data.message);
    }

    if (data.tipo === "error") {
        console.log("[CLIENT] Erro:", data.message);
    }

    if (data.tipo === "worldState") {
        this.players = data.players;
        this.syncVisualPlayers();
    }

    if (data.tipo === "chat") {
        console.log(`[CHAT] ${data.nome}: ${data.texto}`);
    }
}

    requestMove(x, y) {
        sendMessage({
            tipo: "move",
            x: Math.floor(x),
            y: Math.floor(y)
        });
    }

    // Cria buffers visuais para suavizar o movimento dos jogadores.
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
            }
        });
    }

    // Interpola o movimento recebido do servidor para evitar teleporte visual.
    updateVisualPlayers() {
        Object.keys(this.players).forEach((playerId) => {
            const serverPlayer = this.players[playerId];
            const visualPlayer = this.visualPlayers[playerId];

            if (!visualPlayer) {
                return;
            }

            const interpolationSpeed = 0.18;

            visualPlayer.x = Phaser.Math.Linear(
                visualPlayer.x,
                serverPlayer.x,
                interpolationSpeed
            );

            visualPlayer.y = Phaser.Math.Linear(
                visualPlayer.y,
                serverPlayer.y,
                interpolationSpeed
            );
        });
    }

    // Desenha circulos simples e nomes para cada jogador visivel.
    renderPlayers() {
        Object.keys(this.players).forEach((playerId) => {
            const player = this.players[playerId];
            const visualPlayer = this.visualPlayers[playerId];

            if (!visualPlayer) {
                return;
            }

            const renderX = Math.round(visualPlayer.x);
            const renderY = Math.round(visualPlayer.y);

            if (!this.playerGraphics[playerId]) {
                const graphics = this.add.graphics();
                this.playerGraphics[playerId] = graphics;
            }

            if (!this.playerNames[playerId]) {
                const nameText = this.add.text(0, 0, "", {
                    fontSize: "12px",
                    color: "#bbbbbb"
                });

                nameText.setOrigin(0.5);

                this.playerNames[playerId] = nameText;
            }

            const graphics = this.playerGraphics[playerId];
            const nameText = this.playerNames[playerId];

            graphics.clear();

            if (playerId === this.myPlayerId) {
                graphics.fillStyle(0xd8d8d8, 1);
            } else {
                graphics.fillStyle(0x6f6f6f, 1);
            }

            graphics.fillCircle(renderX, renderY, 16);

            graphics.lineStyle(2, 0x222222, 1);
            graphics.strokeCircle(renderX, renderY, 16);

            nameText.setText(playerId === this.myPlayerId ? "Você" : player.nome);
            nameText.setPosition(renderX, renderY - 30);
        });

        Object.keys(this.playerGraphics).forEach((playerId) => {
            if (!this.players[playerId]) {
                this.playerGraphics[playerId].destroy();
                delete this.playerGraphics[playerId];

                if (this.playerNames[playerId]) {
                    this.playerNames[playerId].destroy();
                    delete this.playerNames[playerId];
                }
            }
        });
    }

    updateCamera() {
        if (!this.myPlayerId) {
            return;
        }

        const visualPlayer = this.visualPlayers[this.myPlayerId];

        if (!visualPlayer) {
            return;
        }

        this.cameras.main.centerOn(visualPlayer.x, visualPlayer.y);
    }

    updateHud() {
        if (!this.myPlayerId) {
            return;
        }

        const serverPlayer = this.players[this.myPlayerId];

        if (!serverPlayer) {
            return;
        }

        this.positionText.setText(
            `Posição real: x:${Math.round(serverPlayer.x)} y:${Math.round(serverPlayer.y)}`
        );
    }
}
