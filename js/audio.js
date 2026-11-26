// Procedural Retro-Synthwave Web Audio SFX Engine
const SoundFX = (() => {
    let sfxCtx = null;
    let muted = localStorage.getItem('neonJumperMuted') === '1';
    let lastTurboTickAt = 0;

    function getCtx() {
        if (muted) return null;
        try {
            if (!sfxCtx) {
                const AudioCtx = window.AudioContext || window.webkitAudioContext;
                if (!AudioCtx) return null;
                sfxCtx = new AudioCtx();
            }
            if (sfxCtx.state === 'suspended') {
                sfxCtx.resume().catch(() => {});
            }
            return sfxCtx;
        } catch (e) {
            return null;
        }
    }

    function unlock() {
        try {
            if (!sfxCtx) {
                const AudioCtx = window.AudioContext || window.webkitAudioContext;
                if (AudioCtx) sfxCtx = new AudioCtx();
            }
            if (sfxCtx && sfxCtx.state === 'suspended') {
                sfxCtx.resume().catch(() => {});
            }
        } catch (e) {
            // Ignore unlock error
        }
    }

    function isMuted() {
        return muted;
    }

    function toggleMute() {
        muted = !muted;
        localStorage.setItem('neonJumperMuted', muted ? '1' : '0');
        if (!muted) unlock();
        return muted;
    }

    function playTone(freqStart, freqEnd, duration, type = 'sine', gainVal = 0.14, delay = 0) {
        const c = getCtx();
        if (!c) return;
        try {
            const t0 = c.currentTime + delay;
            const osc = c.createOscillator();
            const gain = c.createGain();
            osc.type = type;
            osc.frequency.setValueAtTime(freqStart, t0);
            if (freqEnd !== freqStart) {
                osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), t0 + duration);
            }
            gain.gain.setValueAtTime(0.0001, t0);
            gain.gain.linearRampToValueAtTime(gainVal, t0 + 0.01);
            gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
            osc.connect(gain);
            gain.connect(c.destination);
            osc.start(t0);
            osc.stop(t0 + duration + 0.02);
        } catch (e) {
            // Ignore synthesis failure
        }
    }

    function playNoise(duration, filterFreq, gainVal = 0.12, q = 1.2) {
        const c = getCtx();
        if (!c) return;
        try {
            const sampleCount = Math.max(1, Math.floor(c.sampleRate * duration));
            const buffer = c.createBuffer(1, sampleCount, c.sampleRate);
            const data = buffer.getChannelData(0);
            for (let i = 0; i < sampleCount; i++) {
                data[i] = Math.random() * 2 - 1;
            }
            const src = c.createBufferSource();
            src.buffer = buffer;

            const filter = c.createBiquadFilter();
            filter.type = 'bandpass';
            filter.frequency.setValueAtTime(filterFreq, c.currentTime);
            filter.Q.setValueAtTime(q, c.currentTime);

            const gain = c.createGain();
            gain.gain.setValueAtTime(gainVal, c.currentTime);
            gain.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + duration);

            src.connect(filter);
            filter.connect(gain);
            gain.connect(c.destination);
            src.start();
        } catch (e) {
            // Ignore noise failure
        }
    }

    function playBounce(comboCount = 0, isBoost = false) {
        if (muted) return;
        playTone(150, 56, 0.08, 'sine', 0.14);
        const pitch = 260 + Math.min(comboCount, 12) * 30;
        playTone(pitch, pitch * 1.38, 0.09, 'triangle', 0.09);
        if (isBoost) {
            playTone(340, 960, 0.2, 'sawtooth', 0.1, 0.02);
            playNoise(0.16, 1300, 0.09);
        }
    }

    function playBreak() {
        if (muted) return;
        playNoise(0.16, 800, 0.16, 0.9);
        playTone(160, 60, 0.13, 'square', 0.07);
    }

    function playPowerup(type) {
        if (muted) return;
        if (type === 'rocket' || type === 'mic') {
            playTone(300, 660, 0.12, 'sawtooth', 0.09);
            playTone(460, 1020, 0.16, 'triangle', 0.09, 0.07);
        } else if (type === 'sword') {
            playTone(240, 480, 0.1, 'sawtooth', 0.1);
            playTone(360, 720, 0.14, 'sawtooth', 0.1, 0.07);
        } else if (type === 'snow') {
            playTone(740, 520, 0.14, 'sine', 0.1);
            playTone(980, 680, 0.16, 'sine', 0.08, 0.06);
        } else if (type === 'web') {
            playTone(360, 820, 0.13, 'triangle', 0.1);
        } else {
            playTone(440, 554, 0.09, 'triangle', 0.11);
            playTone(554, 740, 0.13, 'triangle', 0.11, 0.07);
        }
    }

    function playTurboTick() {
        if (muted) return;
        const now = performance.now();
        if (now - lastTurboTickAt < 95) return;
        lastTurboTickAt = now;
        playNoise(0.08, 950, 0.07, 0.7);
        playTone(120, 165, 0.07, 'sawtooth', 0.04);
    }

    function playCountdown(isGo) {
        if (muted) return;
        if (isGo) {
            playTone(880, 940, 0.28, 'square', 0.11);
            playTone(440, 660, 0.22, 'triangle', 0.09);
        } else {
            playTone(440, 430, 0.14, 'square', 0.09);
        }
    }

    function playCrash() {
        if (muted) return;
        playNoise(0.32, 360, 0.22, 0.6);
        playTone(190, 38, 0.35, 'sawtooth', 0.14);
    }

    function playStageUp() {
        if (muted) return;
        playTone(440, 440, 0.1, 'triangle', 0.11, 0);
        playTone(554, 554, 0.1, 'triangle', 0.11, 0.09);
        playTone(659, 880, 0.22, 'triangle', 0.13, 0.18);
    }

    function playDash() {
        if (muted) return;
        playTone(560, 1480, 0.12, 'sawtooth', 0.09);
        playNoise(0.13, 1500, 0.1, 1.4);
    }

    function playWallKick() {
        if (muted) return;
        playTone(280, 820, 0.12, 'triangle', 0.12);
        playNoise(0.08, 1800, 0.08, 2.0);
    }

    function playStomp() {
        if (muted) return;
        playTone(160, 34, 0.15, 'sine', 0.16);
        playNoise(0.11, 520, 0.12, 0.8);
    }

    function playOvertake() {
        if (muted) return;
        playTone(523, 659, 0.09, 'triangle', 0.11, 0);
        playTone(659, 784, 0.14, 'triangle', 0.12, 0.07);
    }

    function playCameraFlash() {
        if (muted) return;
        playNoise(0.05, 2400, 0.07, 2.5);
        playTone(1200, 1500, 0.09, 'sine', 0.08, 0.02);
    }

    function playVortex() {
        if (muted) return;
        playTone(300, 620, 0.2, 'sine', 0.09);
        playNoise(0.18, 900, 0.06, 1.5);
    }

    function playDepthHop(dir) {
        if (muted) return;
        if (dir > 0) {
            playTone(520, 340, 0.11, 'triangle', 0.1);
        } else {
            playTone(340, 560, 0.11, 'triangle', 0.1);
        }
    }

    function playRing() {
        if (muted) return;
        playTone(659, 659, 0.08, 'triangle', 0.11, 0);
        playTone(880, 880, 0.08, 'triangle', 0.11, 0.06);
        playTone(1318, 1318, 0.14, 'sine', 0.12, 0.12);
    }

    function playStyleUp() {
        if (muted) return;
        playTone(523, 523, 0.08, 'triangle', 0.09, 0);
        playTone(659, 659, 0.08, 'triangle', 0.09, 0.05);
        playTone(784, 1046, 0.15, 'triangle', 0.11, 0.1);
    }

    return {
        unlock,
        isMuted,
        toggleMute,
        playBounce,
        playBreak,
        playPowerup,
        playTurboTick,
        playCountdown,
        playCrash,
        playStageUp,
        playDash,
        playWallKick,
        playStomp,
        playOvertake,
        playCameraFlash,
        playVortex,
        playDepthHop,
        playRing,
        playStyleUp
    };
})();
