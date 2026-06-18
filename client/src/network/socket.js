let socket = null;
let messageHandler = null;

export function connectToServer(onMessage) {
    messageHandler = onMessage;

    if (socket && socket.readyState !== WebSocket.CLOSED) {
        return;
    }

    socket = new WebSocket("ws://127.0.0.1:3000");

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

export function setMessageHandler(onMessage) {
    messageHandler = onMessage;
}

export function sendMessage(message) {
    if (!socket || socket.readyState !== WebSocket.OPEN) {
        return;
    }

    socket.send(JSON.stringify(message));
}
