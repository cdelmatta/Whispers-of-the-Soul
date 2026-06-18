let socket = null;
let messageHandler = null;
// Endereco do backend em tempo real usado pelo cliente.
const serverUrl = "ws://127.0.0.1:3001";

// Abre a conexao WebSocket e registra o callback central que recebe mensagens do servidor.
export function connectToServer(onMessage) {
    messageHandler = onMessage;

    if (socket && socket.readyState !== WebSocket.CLOSED) {
        return;
    }

    socket = new WebSocket(serverUrl);

    socket.onopen = () => {
        console.log("[CLIENT] Conectado ao servidor WebSocket");
    };

    socket.onmessage = (event) => {
        const data = JSON.parse(event.data);

        if (messageHandler) {
            messageHandler(data);
        }
    };

    socket.onclose = () => {
        console.log("[CLIENT] Conexao com servidor fechada");
    };

    socket.onerror = (error) => {
        console.log("[CLIENT] Erro no WebSocket", error);
    };
}

// Permite trocar o consumidor das mensagens quando a cena ativa muda.
export function setMessageHandler(onMessage) {
    messageHandler = onMessage;
}

// Envia mensagens serializadas para o servidor somente quando a conexao esta aberta.
export function sendMessage(message) {
    if (!socket || socket.readyState !== WebSocket.OPEN) {
        return;
    }

    socket.send(JSON.stringify(message));
}
