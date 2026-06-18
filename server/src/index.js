import { testDatabaseConnection } from "./database/db.js";
import { startWebSocketServer } from "./network/websocket.js";

console.log("Servidor Whispers of the Soul iniciado.");
console.log("Modo: desenvolvimento");

await testDatabaseConnection();

startWebSocketServer(3000);