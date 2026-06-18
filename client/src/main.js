import Phaser from "phaser";
import LoginScene from "./scenes/LoginScene.js";
import MapScene from "./scenes/MapScene.js";
import GameScene from "./scenes/GameScene.js";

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

new Phaser.Game(config);
