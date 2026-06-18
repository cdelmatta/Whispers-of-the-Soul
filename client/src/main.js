import Phaser from "phaser";
import LoginScene from "./scenes/LoginScene.js";
import MapScene from "./scenes/MapScene.js";
import GameScene from "./scenes/GameScene.js";

// Configuracao principal do Phaser que monta o cliente e registra as cenas do jogo.
const config = {
    type: Phaser.AUTO,
    parent: "game-container",
    width: window.innerWidth,
    height: window.innerHeight,
    backgroundColor: "#050505",
    pixelArt: true,
    roundPixels: true,
    scene: [LoginScene, MapScene, GameScene],
    physics: {
        default: "arcade",
        arcade: { debug: false }
    },
    scale: {
        mode: Phaser.Scale.RESIZE,
        autoCenter: Phaser.Scale.CENTER_BOTH
    },
    dom: {
        createContainer: true
    }
};

// Inicializa a aplicacao cliente no navegador.
new Phaser.Game(config);
