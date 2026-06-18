import Phaser from "phaser";
import { sendMessage, connectToServer } from "../network/socket.js";
import { dynamicMusic } from "../audio/dynamicMusic.js";

// Cena de entrada que concentra login, cadastro e conexao inicial com o servidor.
export default class LoginScene extends Phaser.Scene {
    constructor() {
        super("LoginScene");
        this.background = null;
        this.loginContainer = null;
        this.usernameInput = null;
        this.characterNameInput = null;
        this.passwordInput = null;
        this.confirmPasswordInput = null;
        this.loginButton = null;
        this.toggleModeButton = null;
        this.errorText = null;
        this.modeText = null;
        this.characterGroup = null;
        this.confirmPasswordGroup = null;
        this.formMode = "login";
        this.isSubmitting = false;
        this.boundLoginSubmit = null;
        this.boundSubmitKey = null;
        this.boundToggleMode = null;
    }

    preload() {
        this.load.image("loginBackground", "assets/login_background_whispers.png");
    }

    // Cria o fundo, inicia a musica de menu e monta a interface HTML de autenticacao.
    create() {
        const width = this.cameras.main.width;
        const height = this.cameras.main.height;

        this.background = this.add.image(width / 2, height / 2, "loginBackground").setOrigin(0.5);
        this.resizeBackground(width, height);
        dynamicMusic.play("login", { fadeSeconds: 1.5, autoReturn: false });

        this.createLoginUI();

        connectToServer((data) => this.handleServerMessage(data));

        this.scale.on(Phaser.Scale.Events.RESIZE, this.resize, this);
        this.events.once(Phaser.Scenes.Events.SHUTDOWN, this.shutdown, this);
    }

    // Monta o formulario visual e guarda referencias dos campos para interacao posterior.
    createLoginUI() {
        const containerHTML = `
    <div class="login-shell">
        <style>
            .login-shell {
                width: min(400px, calc(100vw - 36px));
                color: #efe8ff;
                font-family: Georgia, "Times New Roman", serif;
                filter: drop-shadow(0 18px 40px rgba(0, 0, 0, 0.72));
                user-select: none;
            }

            .login-card {
                position: relative;
                overflow: hidden;
                box-sizing: border-box;
                padding: 24px 30px 26px;
                background:
                    linear-gradient(180deg, rgba(23, 20, 34, 0.9), rgba(7, 7, 12, 0.94)),
                    radial-gradient(circle at 50% 0%, rgba(123, 44, 255, 0.28), transparent 45%);
                border: 1px solid rgba(209, 183, 141, 0.5);
                box-shadow:
                    inset 0 0 0 1px rgba(255, 255, 255, 0.04),
                    0 0 42px rgba(96, 46, 190, 0.28);
            }

            .login-card.is-register {
                padding-top: 14px;
                padding-bottom: 14px;
            }

            .login-card.is-register .login-subtitle {
                margin-bottom: 10px;
            }

            .login-card.is-register .input-group {
                margin-bottom: 7px;
            }

            .login-card.is-register .whispers-input {
                height: 36px;
            }

            .login-card.is-register #loginButton {
                height: 42px;
                margin-top: 3px;
            }

            .login-card.is-register .input-label {
                margin-bottom: 4px;
                font-size: 12px;
            }

            .login-card::before,
            .login-card::after {
                content: "";
                position: absolute;
                left: 20px;
                right: 20px;
                height: 1px;
                background: linear-gradient(90deg, transparent, rgba(216, 181, 120, 0.82), transparent);
            }

            .login-card::before { top: 12px; }
            .login-card::after { bottom: 12px; }

            .login-title {
                margin: 0;
                text-align: center;
                font-size: 22px;
                line-height: 1;
                font-weight: 700;
                letter-spacing: 0;
                color: #fff7df;
                text-shadow: 0 0 18px rgba(154, 67, 255, 0.75);
            }

            .login-subtitle {
                margin: 8px 0 20px;
                text-align: center;
                font-family: Arial, sans-serif;
                font-size: 12px;
                color: #b9abc8;
            }

            .input-group {
                display: block;
                margin-bottom: 13px;
            }

            .input-group.is-hidden {
                display: none;
            }

            .input-label {
                display: block;
                margin: 0 0 7px;
                color: #d8b578;
                font-size: 13px;
                letter-spacing: 0;
                text-transform: uppercase;
            }

            .whispers-input {
                box-sizing: border-box;
                width: 100%;
                height: 46px;
                background: rgba(2, 3, 8, 0.82);
                border: 1px solid rgba(216, 181, 120, 0.42);
                color: #f8f0ff;
                caret-color: #ffffff;
                font-size: 16px;
                font-family: Arial, sans-serif;
                padding: 0 15px;
                outline: none;
                box-shadow: inset 0 0 18px rgba(0, 0, 0, 0.55);
                transition: border-color 140ms ease, box-shadow 140ms ease, background 140ms ease;
                user-select: text;
            }

            .whispers-input::placeholder {
                color: rgba(212, 203, 224, 0.42);
            }

            .whispers-input:focus {
                background: rgba(6, 5, 12, 0.95);
                border-color: #9a43ff;
                box-shadow:
                    inset 0 0 18px rgba(0, 0, 0, 0.5),
                    0 0 18px rgba(123, 44, 255, 0.35);
            }

            #loginButton {
                width: 100%;
                height: 52px;
                margin-top: 6px;
                border: 1px solid rgba(232, 201, 151, 0.72);
                color: #fff1ce;
                background:
                    linear-gradient(180deg, rgba(88, 39, 151, 0.96), rgba(34, 17, 63, 0.98)),
                    radial-gradient(circle at 50% 0%, rgba(255, 255, 255, 0.25), transparent 35%);
                font-family: Georgia, "Times New Roman", serif;
                font-size: 22px;
                cursor: pointer;
                text-shadow: 0 2px 8px rgba(0, 0, 0, 0.8);
                box-shadow:
                    inset 0 0 0 1px rgba(255, 255, 255, 0.08),
                    0 0 28px rgba(123, 44, 255, 0.36);
                transition: transform 120ms ease, filter 120ms ease, box-shadow 120ms ease;
            }

            #loginButton:hover:not(:disabled) {
                transform: translateY(-1px);
                filter: brightness(1.12);
                box-shadow:
                    inset 0 0 0 1px rgba(255, 255, 255, 0.12),
                    0 0 34px rgba(154, 67, 255, 0.5);
            }

            #loginButton:active:not(:disabled) {
                transform: translateY(1px);
            }

            #loginButton:disabled {
                cursor: wait;
                opacity: 0.72;
            }

            .mode-button {
                width: 100%;
                height: 26px;
                margin-top: 7px;
                border: 1px solid rgba(216, 181, 120, 0.26);
                background: rgba(4, 4, 10, 0.5);
                color: #e7dcff;
                font-family: Arial, sans-serif;
                font-size: 13px;
                cursor: pointer;
                text-decoration: none;
            }

            .mode-button:hover {
                color: #ffffff;
                border-color: rgba(154, 67, 255, 0.7);
            }

            #errorText {
                min-height: 18px;
                margin-top: 13px;
                color: #ff8a8a;
                text-align: center;
                font-family: Arial, sans-serif;
                font-size: 13px;
                text-shadow: 0 1px 4px #000000;
            }

            @media (max-height: 680px) {
                .login-card { padding: 20px 24px 22px; }
                .login-title { font-size: 20px; }
                .login-subtitle { margin-bottom: 12px; }
                .input-group { margin-bottom: 10px; }
                .whispers-input { height: 38px; }
                #loginButton { height: 44px; font-size: 18px; }
                .mode-button { margin-top: 8px; }
            }
        </style>

        <form class="login-card" id="loginForm">
            <h1 class="login-title">BEM-VINDO</h1>
            <div class="login-subtitle" id="modeText">Entre no reino das cinzas</div>

            <label class="input-group">
                <span class="input-label">Usuario</span>
                <input id="username" class="whispers-input" type="text" placeholder="Nome da conta" autocomplete="username">
            </label>

            <label class="input-group is-hidden" id="characterGroup">
                <span class="input-label">Personagem</span>
                <input id="characterName" class="whispers-input" type="text" placeholder="Nome do personagem" autocomplete="off">
            </label>

            <label class="input-group">
                <span class="input-label">Senha</span>
                <input id="password" class="whispers-input" type="password" placeholder="Sua senha" autocomplete="current-password">
            </label>

            <label class="input-group is-hidden" id="confirmPasswordGroup">
                <span class="input-label">Confirmar senha</span>
                <input id="confirmPassword" class="whispers-input" type="password" placeholder="Repita sua senha" autocomplete="new-password">
            </label>

            <button id="loginButton" type="submit">ENTRAR</button>
            <button class="mode-button" id="toggleModeButton" type="button">Criar uma conta</button>
            <div id="errorText" aria-live="polite"></div>
        </form>
    </div>
    `;

        if (this.loginContainer) this.loginContainer.destroy();
        this.loginContainer = this.add.dom(0, 0).createFromHTML(containerHTML);
        this.loginContainer.setOrigin(0.5);

        const root = this.loginContainer.node;
        this.usernameInput = root.querySelector("#username");
        this.characterNameInput = root.querySelector("#characterName");
        this.passwordInput = root.querySelector("#password");
        this.confirmPasswordInput = root.querySelector("#confirmPassword");
        this.loginButton = root.querySelector("#loginButton");
        this.toggleModeButton = root.querySelector("#toggleModeButton");
        this.errorText = root.querySelector("#errorText");
        this.modeText = root.querySelector("#modeText");
        this.characterGroup = root.querySelector("#characterGroup");
        this.confirmPasswordGroup = root.querySelector("#confirmPasswordGroup");

        this.boundLoginSubmit = (event) => {
            event.preventDefault();
            this.tryLogin();
        };
        this.boundSubmitKey = (event) => {
            if (event.key === "Enter") {
                event.preventDefault();
                this.tryLogin();
            }
        };
        this.boundToggleMode = () => this.setFormMode(this.formMode === "login" ? "register" : "login");

        root.querySelector("#loginForm").addEventListener("submit", this.boundLoginSubmit);
        this.usernameInput.addEventListener("keydown", this.boundSubmitKey);
        this.characterNameInput.addEventListener("keydown", this.boundSubmitKey);
        this.passwordInput.addEventListener("keydown", this.boundSubmitKey);
        this.confirmPasswordInput.addEventListener("keydown", this.boundSubmitKey);
        this.toggleModeButton.addEventListener("click", this.boundToggleMode);
        this.setFormMode("login");
        this.positionLoginContainer(this.scale.width, this.scale.height);

        requestAnimationFrame(() => this.usernameInput.focus());
    }

    // Valida os campos do formulario e envia login ou cadastro pelo WebSocket.
    tryLogin() {
        if (this.isSubmitting) return;

        const username = this.usernameInput.value.trim();
        const characterName = this.characterNameInput.value.trim();
        const password = this.passwordInput.value;
        const confirmPassword = this.confirmPasswordInput.value;

        if (this.formMode === "login" && (!username || !password)) {
            this.setError("Preencha usuario e senha.");
            return;
        }

        if (this.formMode === "register") {
            if (!username || !characterName || !password || !confirmPassword) {
                this.setError("Preencha todos os campos.");
                return;
            }

            if (password !== confirmPassword) {
                this.setError("As senhas nao conferem.");
                this.confirmPasswordInput.select();
                return;
            }
        }

        this.setError("");
        this.setSubmitting(true);

        if (this.formMode === "register") {
            sendMessage({
                tipo: "register",
                username,
                characterName,
                password
            });
            return;
        }

        sendMessage({ tipo: "login", username, password });
    }

    // Interpreta respostas do servidor relacionadas a autenticacao.
    handleServerMessage(data) {
        if (data.tipo === "loginSuccess") {
            this.scene.start("MapScene", {
                playerId: data.playerId,
                player: data.player
            });
        } else if (data.tipo === "loginError" || data.tipo === "registerError" || data.tipo === "error") {
            this.setSubmitting(false);
            this.setError(data.message || "Nao foi possivel entrar.");
            this.passwordInput.select();
        }
    }

    // Bloqueia ou libera a UI enquanto uma requisicao de login/cadastro esta em andamento.
    setSubmitting(value) {
        this.isSubmitting = value;
        this.loginButton.disabled = value;
        this.toggleModeButton.disabled = value;
        this.loginButton.textContent = value ? (this.formMode === "register" ? "CRIANDO..." : "ENTRANDO...") : (this.formMode === "register" ? "CRIAR CONTA" : "ENTRAR");
    }

    setError(message) {
        this.errorText.textContent = message;
    }

    // Alterna o formulario entre modo login e modo cadastro.
    setFormMode(mode) {
        this.formMode = mode;
        const isRegister = mode === "register";
        const form = this.loginContainer.node.querySelector("#loginForm");

        form.classList.toggle("is-register", isRegister);
        this.characterGroup.classList.toggle("is-hidden", !isRegister);
        this.confirmPasswordGroup.classList.toggle("is-hidden", !isRegister);
        this.modeText.textContent = isRegister ? "Crie sua conta e desperte no reino" : "Entre no reino das cinzas";
        this.loginButton.textContent = isRegister ? "CRIAR CONTA" : "ENTRAR";
        this.toggleModeButton.textContent = isRegister ? "Ja tenho uma conta" : "Criar uma conta";
        this.passwordInput.autocomplete = isRegister ? "new-password" : "current-password";
        this.setError("");
        this.positionLoginContainer(this.scale.width, this.scale.height);

        requestAnimationFrame(() => {
            if (isRegister && !this.characterNameInput.value) {
                this.characterNameInput.focus();
                return;
            }

            this.usernameInput.focus();
        });
    }

    resize(gameSize) {
        const width = gameSize.width;
        const height = gameSize.height;

        this.resizeBackground(width, height);
        this.positionLoginContainer(width, height);
    }

    // Faz a imagem de fundo cobrir toda a tela sem distorcer.
    resizeBackground(width, height) {
        const source = this.background.texture.getSourceImage();
        const coverScale = Math.max(width / source.width, height / source.height);

        this.background
            .setPosition(width / 2, height / 2)
            .setDisplaySize(source.width * coverScale, source.height * coverScale);
    }

    positionLoginContainer(width, height) {
        if (!this.loginContainer) return;

        const isRegister = this.formMode === "register";
        const y = isRegister
            ? (height < 680 ? height * 0.6 : height * 0.66)
            : (height < 680 ? height * 0.6 : height * 0.67);
        this.loginContainer.setPosition(width / 2, y);
    }

    // Remove listeners DOM para evitar vazamento ao trocar de cena.
    shutdown() {
        const root = this.loginContainer?.node;
        root?.querySelector("#loginForm")?.removeEventListener("submit", this.boundLoginSubmit);
        this.usernameInput?.removeEventListener("keydown", this.boundSubmitKey);
        this.characterNameInput?.removeEventListener("keydown", this.boundSubmitKey);
        this.passwordInput?.removeEventListener("keydown", this.boundSubmitKey);
        this.confirmPasswordInput?.removeEventListener("keydown", this.boundSubmitKey);
        this.toggleModeButton?.removeEventListener("click", this.boundToggleMode);
        this.loginContainer?.destroy();
        this.boundLoginSubmit = null;
        this.boundSubmitKey = null;
        this.boundToggleMode = null;
    }
}
