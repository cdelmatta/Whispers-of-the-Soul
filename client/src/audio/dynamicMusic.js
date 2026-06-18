// Configuracoes de musica gerada e transicoes por estado do jogo.
const MUSIC_CONFIG = {
    login: {
        volume: 0.28,
        loopSeconds: 12,
        root: 220,
        notes: [0, 3, 7, 10, 7, 3],
        bass: [-12, -9, -5, -7],
        pad: [0, 3, 7]
    },
    exploration: {
        volume: 0.22,
        loopSeconds: 14,
        root: 196,
        notes: [0, 2, 3, 7, 5, 3, 2],
        bass: [-12, -10, -8, -7],
        pad: [0, 3, 7]
    },
    combat: {
        volume: 0.3,
        loopSeconds: 8,
        root: 164.81,
        notes: [0, 3, 5, 7, 10, 7, 5, 3],
        bass: [-12, -12, -7, -10],
        pad: [0, 3, 7]
    },
    boss: {
        volume: 0.34,
        loopSeconds: 10,
        root: 146.83,
        notes: [0, 1, 6, 7, 10, 7, 6, 1],
        bass: [-12, -13, -8, -6],
        pad: [0, 1, 7]
    },
    dungeon: {
        volume: 0.24,
        loopSeconds: 16,
        root: 174.61,
        notes: [0, 3, 6, 8, 6, 3],
        bass: [-12, -10, -9, -7],
        pad: [0, 3, 6]
    },
    town: {
        volume: 0.2,
        loopSeconds: 16,
        root: 246.94,
        notes: [0, 3, 7, 12, 10, 7],
        bass: [-12, -5, -9, -7],
        pad: [0, 3, 7]
    },
    corrupted_area: {
        volume: 0.26,
        loopSeconds: 12,
        root: 185,
        notes: [0, 1, 4, 6, 4, 1],
        bass: [-12, -11, -8, -6],
        pad: [0, 1, 6]
    }
};

const COMBAT_STATES = new Set(["combat", "boss"]);
const AUDIO_TRACKS = {
    login: {
        url: "assets/audio/login_theme.mp3",
        volume: 0.45
    },
    exploration: {
        url: "assets/audio/exploration_theme.mp3",
        volume: 0.34
    },
    combat: {
        url: "assets/audio/combat_theme.mp3",
        volume: 0.42
    },
    boss: {
        url: "assets/audio/boss_theme.mp3",
        volume: 0.45
    }
};

// Controla trilhas musicais dinamicas, mudando tema conforme login, exploracao e combate.
class DynamicMusic {
    constructor() {
        this.context = null;
        this.masterGain = null;
        this.currentTrack = null;
        this.audioTrack = null;
        this.audioFadeTimer = null;
        this.pendingState = "login";
        this.unlockBound = false;
        this.returnTimer = null;
    }

    // Seleciona o proximo estado musical e decide entre audio gravado ou sintese procedural.
    play(state, options = {}) {
        const nextState = MUSIC_CONFIG[state] ? state : "exploration";
        this.pendingState = nextState;

        if (AUDIO_TRACKS[nextState]) {
            this.switchAudioTrack(nextState, options.fadeSeconds ?? 1.5);
            if (COMBAT_STATES.has(nextState) && options.autoReturn !== false) {
                this.scheduleExplorationReturn(options.returnAfterMs ?? 12000);
            } else {
                this.clearReturnTimer();
            }
            return;
        }

        this.fadeOutAudioTrack(options.fadeSeconds ?? 2.4);
        this.ensureContext();

        if (this.context.state === "suspended") {
            this.bindUnlock();
            return;
        }

        this.switchTrack(nextState, options.fadeSeconds ?? 2.4);

        if (COMBAT_STATES.has(nextState) && options.autoReturn !== false) {
            this.scheduleExplorationReturn(options.returnAfterMs ?? 12000);
        } else if (!COMBAT_STATES.has(nextState)) {
            this.clearReturnTimer();
        }
    }

    // Tenta retomar o audio depois de um gesto do usuario, respeitando restricoes do navegador.
    async resume() {
        if (AUDIO_TRACKS[this.pendingState]) {
            await this.tryPlayAudioTrack();
            return;
        }

        this.ensureContext();

        if (this.context.state === "suspended") {
            await this.context.resume();
        }

        this.switchTrack(this.pendingState, 1.2);
    }

    // Cria AudioContext e master gain apenas quando o cliente realmente precisa tocar audio.
    ensureContext() {
        if (this.context) return;

        const AudioContextClass = window.AudioContext || window.webkitAudioContext;
        this.context = new AudioContextClass();
        this.masterGain = this.context.createGain();
        this.masterGain.gain.value = 0.9;
        this.masterGain.connect(this.context.destination);
        this.bindUnlock();
    }

    // Registra eventos de desbloqueio de audio em click ou teclado.
    bindUnlock() {
        if (this.unlockBound) return;

        this.unlockBound = true;
        const unlock = async () => {
            await this.resume();
            window.removeEventListener("pointerdown", unlock);
            window.removeEventListener("keydown", unlock);
            this.unlockBound = false;
        };

        window.addEventListener("pointerdown", unlock, { once: true });
        window.addEventListener("keydown", unlock, { once: true });
    }

    // Faz crossfade entre trilhas sintetizadas.
    switchTrack(state, fadeSeconds) {
        if (this.currentTrack?.state === state) return;

        const now = this.context.currentTime;
        const previousTrack = this.currentTrack;

        if (previousTrack) {
            previousTrack.gain.gain.cancelScheduledValues(now);
            previousTrack.gain.gain.setValueAtTime(previousTrack.gain.gain.value, now);
            previousTrack.gain.gain.linearRampToValueAtTime(0, now + fadeSeconds);
            previousTrack.stop();
            window.setTimeout(() => previousTrack.gain.disconnect(), (fadeSeconds + 0.2) * 1000);
        }

        const config = MUSIC_CONFIG[state];
        const gain = this.context.createGain();
        gain.gain.setValueAtTime(0, now);
        gain.gain.linearRampToValueAtTime(config.volume, now + fadeSeconds);
        gain.connect(this.masterGain);

        this.currentTrack = {
            state,
            gain,
            timers: [],
            stop() {
                this.timers.forEach((timer) => window.clearTimeout(timer));
                this.timers = [];
            }
        };

        this.scheduleLoop(this.currentTrack, config);
    }

    // Faz crossfade entre arquivos de audio pre-renderizados.
    switchAudioTrack(state, fadeSeconds) {
        const config = AUDIO_TRACKS[state];

        if (!this.audioTrack || this.audioTrack.state !== state) {
            this.fadeOutAudioTrack(fadeSeconds);
            this.audioTrack = {
                state,
                targetVolume: config.volume,
                element: new Audio(config.url)
            };
            this.audioTrack.element.loop = true;
            this.audioTrack.element.volume = 0;
        }

        if (this.currentTrack) {
            const previousTrack = this.currentTrack;
            this.currentTrack = null;
            previousTrack.stop();
            window.setTimeout(() => previousTrack.gain.disconnect(), 100);
        }

        this.tryPlayAudioTrack();
    }

    async tryPlayAudioTrack() {
        if (!this.audioTrack) return;

        try {
            await this.audioTrack.element.play();
            this.fadeAudioTo(this.audioTrack.targetVolume, 1400);
        } catch (error) {
            this.bindUnlock();
        }
    }

    fadeAudioTo(targetVolume, durationMs) {
        if (!this.audioTrack) return;

        window.clearInterval(this.audioFadeTimer);
        const element = this.audioTrack.element;
        const startVolume = element.volume;
        const startTime = performance.now();

        this.audioFadeTimer = window.setInterval(() => {
            const elapsed = performance.now() - startTime;
            const percent = Math.min(1, elapsed / durationMs);
            element.volume = startVolume + (targetVolume - startVolume) * percent;

            if (percent >= 1) {
                window.clearInterval(this.audioFadeTimer);
                this.audioFadeTimer = null;
            }
        }, 50);
    }

    fadeOutAudioTrack(durationSeconds) {
        if (!this.audioTrack) return;

        const track = this.audioTrack;
        this.audioTrack = null;
        window.clearInterval(this.audioFadeTimer);

        const element = track.element;
        const startVolume = element.volume;
        const durationMs = Math.max(100, durationSeconds * 1000);
        const startTime = performance.now();

        const timer = window.setInterval(() => {
            const elapsed = performance.now() - startTime;
            const percent = Math.min(1, elapsed / durationMs);
            element.volume = startVolume * (1 - percent);

            if (percent >= 1) {
                window.clearInterval(timer);
                element.pause();
                element.currentTime = 0;
            }
        }, 50);
    }

    // Reagenda infinitamente o loop musical do estado atual.
    scheduleLoop(track, config) {
        const schedule = () => {
            if (this.currentTrack !== track) return;

            const startTime = this.context.currentTime + 0.08;
            this.schedulePattern(track.gain, config, startTime);
            track.timers.push(window.setTimeout(schedule, config.loopSeconds * 1000));
        };

        schedule();
    }

    // Monta o arranjo basico da musica combinando melodia, baixo, pad e pulsos.
    schedulePattern(destination, config, startTime) {
        const step = config.loopSeconds / config.notes.length;

        config.notes.forEach((note, index) => {
            const time = startTime + index * step;
            const frequency = toFrequency(config.root, note);
            this.playPiano(destination, frequency, time, Math.min(1.35, step * 0.82), index % 2 === 0 ? 0.11 : 0.075);
        });

        config.bass.forEach((note, index) => {
            const time = startTime + index * (config.loopSeconds / config.bass.length);
            this.playBass(destination, toFrequency(config.root, note), time, config.loopSeconds / config.bass.length);
        });

        config.pad.forEach((note) => {
            this.playPad(destination, toFrequency(config.root, note), startTime, config.loopSeconds * 0.92);
        });

        if (config === MUSIC_CONFIG.combat || config === MUSIC_CONFIG.boss) {
            for (let i = 0; i < config.loopSeconds * 2; i += 1) {
                this.playPulse(destination, startTime + i * 0.5, config === MUSIC_CONFIG.boss ? 0.08 : 0.055);
            }
        }
    }

    playPiano(destination, frequency, time, duration, volume) {
        const osc = this.context.createOscillator();
        const gain = this.context.createGain();
        const filter = this.context.createBiquadFilter();

        osc.type = "triangle";
        osc.frequency.setValueAtTime(frequency, time);
        filter.type = "lowpass";
        filter.frequency.setValueAtTime(1800, time);
        gain.gain.setValueAtTime(0.0001, time);
        gain.gain.exponentialRampToValueAtTime(volume, time + 0.025);
        gain.gain.exponentialRampToValueAtTime(0.0001, time + duration);

        osc.connect(filter);
        filter.connect(gain);
        gain.connect(destination);
        osc.start(time);
        osc.stop(time + duration + 0.05);
    }

    playPad(destination, frequency, time, duration) {
        const osc = this.context.createOscillator();
        const gain = this.context.createGain();
        const filter = this.context.createBiquadFilter();

        osc.type = "sawtooth";
        osc.frequency.setValueAtTime(frequency, time);
        filter.type = "lowpass";
        filter.frequency.setValueAtTime(620, time);
        gain.gain.setValueAtTime(0.0001, time);
        gain.gain.linearRampToValueAtTime(0.028, time + 1.4);
        gain.gain.linearRampToValueAtTime(0.0001, time + duration);

        osc.connect(filter);
        filter.connect(gain);
        gain.connect(destination);
        osc.start(time);
        osc.stop(time + duration + 0.2);
    }

    playBass(destination, frequency, time, duration) {
        const osc = this.context.createOscillator();
        const gain = this.context.createGain();

        osc.type = "sine";
        osc.frequency.setValueAtTime(frequency, time);
        gain.gain.setValueAtTime(0.0001, time);
        gain.gain.exponentialRampToValueAtTime(0.08, time + 0.08);
        gain.gain.exponentialRampToValueAtTime(0.0001, time + duration);

        osc.connect(gain);
        gain.connect(destination);
        osc.start(time);
        osc.stop(time + duration + 0.1);
    }

    playPulse(destination, time, volume) {
        const osc = this.context.createOscillator();
        const gain = this.context.createGain();

        osc.type = "square";
        osc.frequency.setValueAtTime(62, time);
        gain.gain.setValueAtTime(0.0001, time);
        gain.gain.exponentialRampToValueAtTime(volume, time + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.12);

        osc.connect(gain);
        gain.connect(destination);
        osc.start(time);
        osc.stop(time + 0.14);
    }

    scheduleExplorationReturn(delayMs) {
        this.clearReturnTimer();
        this.returnTimer = window.setTimeout(() => this.play("exploration", { fadeSeconds: 3 }), delayMs);
    }

    clearReturnTimer() {
        if (!this.returnTimer) return;

        window.clearTimeout(this.returnTimer);
        this.returnTimer = null;
    }
}

function toFrequency(root, semitoneOffset) {
    return root * Math.pow(2, semitoneOffset / 12);
}

// Singleton compartilhado entre as cenas para manter a musica consistente.
export const dynamicMusic = new DynamicMusic();
