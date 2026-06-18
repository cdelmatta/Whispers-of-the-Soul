import { testDatabaseConnection } from "./database/db.js";
import { startWebSocketServer } from "./network/websocket.js";

// Define a porta do WebSocket a partir do ambiente, com fallback para desenvolvimento local.
const websocketPort = Number(process.env.WS_PORT || 3001);

// Ponto de entrada do backend: valida o banco e sobe o servidor em tempo real.
console.log("Servidor Whispers of the Soul iniciado.");
console.log("Modo: desenvolvimento");

await testDatabaseConnection();

startWebSocketServer(websocketPort);
