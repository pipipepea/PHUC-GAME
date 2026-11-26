if (typeof Renderer3D !== 'undefined') {
    Renderer3D.init();
}
computeViewport();
window.addEventListener('resize', computeViewport);

let countdownTimerId = null;
let lastCanvasTapTime = 0;
let lastCanvasTapX = 0;

function showToast(text, color) {
    const toast = document.getElementById('toast-msg');
    if (!toast) return;
    toast.innerText = text;
    toast.style.color = color;
    toast.style.textShadow = `0 0 8px ${color}`;
    toast.style.border = `2px solid ${color}`;
    toast.style.boxShadow = `0 0 15px ${color}, inset 0 0 10px ${color}`;
    toast.style.opacity = '1';
    toast.style.transform = 'translateX(-50%) translateY(0) scale(1)';

    if (window.toastTimeout) clearTimeout(window.toastTimeout);
    window.toastTimeout = setTimeout(() => {
        toast.style.opacity = '0';
        toast.style.transform = 'translateX(-50%) translateY(-20px) scale(0.9)';
    }, 2000);
}

function triggerUIEffect(elementId) {
    const el = document.getElementById(elementId);
    if (el) {
        el.classList.remove('stat-pulse');
        void el.offsetWidth;
        el.classList.add('stat-pulse');
    }
}

function saveProfile() {
    const input = document.getElementById('player-name-input');
    const n = input ? input.value.trim() : '';
    myName = n ? n : 'Acrobat';
    localStorage.setItem('neonJumperName', myName);
    const ingameName = document.getElementById('my-ingame-name');
    if (ingameName) ingameName.innerText = myName;
}

function setCountdownLights(step) {
    const lights = [
        document.getElementById('light-1'),
        document.getElementById('light-2'),
        document.getElementById('light-3')
    ];
    lights.forEach((el, idx) => {
        if (!el) return;
        el.classList.remove('light-red', 'light-go');
        if (step === 'go') {
            el.classList.add('light-go');
        } else if (idx < step) {
            el.classList.add('light-red');
        }
    });
}

function returnToHome() {
    cancelAnimationFrame(gameLoopId);
    if (countdownTimerId) {
        clearInterval(countdownTimerId);
        countdownTimerId = null;
    }

    keys.left = false;
    keys.right = false;
    isGameOver = true;
    isLobby = true;
    player = null;
    currentStageIndex = selectedStartStage;
    currentTheme = Object.assign({}, STAGES[selectedStartStage]);

    if (typeof Renderer3D !== 'undefined' && Renderer3D.isReady()) {
        Renderer3D.clearWorldMeshes();
    }

    if (conn) {
        isManualHomeReturn = true;
        try { conn.close(); } catch (e) {}
        conn = null;
    }
    resetConnectButton();

    const idsToHide = [
        'ui-layer',
        'top-right-controls',
        'touch-pedals',
        'game-over',
        'countdown-screen',
        'leaderboard-modal',
        'guide-modal'
    ];
    idsToHide.forEach((id) => {
        const el = document.getElementById(id);
        if (el) el.style.display = 'none';
    });

    const hsEl = document.getElementById('lobby-highscore');
    const bcEl = document.getElementById('lobby-bestcombo');
    if (hsEl) hsEl.innerText = myHighScore;
    if (bcEl) bcEl.innerText = myBestCombo;

    const lobby = document.getElementById('mp-lobby');
    if (lobby) lobby.style.display = 'flex';

    cancelAnimationFrame(lobbyAnimId);
    lobbyLoop();
}

function startCountdown(seed, solo = false) {
    isLobby = false;
    cancelAnimationFrame(lobbyAnimId);
    if (countdownTimerId) clearInterval(countdownTimerId);

    document.getElementById('mp-lobby').style.display = 'none';
    document.getElementById('game-over').style.display = 'none';
    document.getElementById('ui-layer').style.display = 'none';
    document.getElementById('top-right-controls').style.display = 'none';
    const pedals = document.getElementById('touch-pedals');
    if (pedals) pedals.style.display = 'none';

    const cdScreen = document.getElementById('countdown-screen');
    const cdText = document.getElementById('countdown-text');
    cdScreen.style.display = 'flex';

    let count = 3;
    cdText.innerText = count;
    setCountdownLights(1);
    SoundFX.playCountdown(false);

    countdownTimerId = setInterval(() => {
        count--;
        if (count === 2) {
            cdText.innerText = count;
            setCountdownLights(2);
            SoundFX.playCountdown(false);
        } else if (count === 1) {
            cdText.innerText = count;
            setCountdownLights(3);
            SoundFX.playCountdown(false);
        } else if (count === 0) {
            cdText.innerText = "GO!";
            setCountdownLights('go');
            SoundFX.playCountdown(true);
        } else {
            clearInterval(countdownTimerId);
            countdownTimerId = null;
            cdScreen.style.display = 'none';
            startGame(seed, solo);
        }
    }, 750);
}

function startGame(seed, solo = false) {
    isSoloMode = solo;
    document.getElementById('ui-layer').style.display = 'block';
    document.getElementById('top-right-controls').style.display = 'flex';
    const pedals = document.getElementById('touch-pedals');
    if (pedals) pedals.style.display = 'flex';

    if (isSoloMode || !conn || !conn.open) {
        document.getElementById('opp-score-container').style.display = 'none';
        document.getElementById('heart-display').style.display = 'block';
        document.getElementById('rocket-counter').style.display = 'block';
        document.getElementById('sword-counter').style.display = 'none';
    } else {
        document.getElementById('opp-score-container').style.display = 'block';
        document.getElementById('heart-display').style.display = 'none';
        document.getElementById('rocket-counter').style.display = 'block';
        document.getElementById('sword-counter').style.display = 'block';
    }
    initGame(seed);
}

function initGame(seed) {
    score = 0;
    combo = 0;
    maxCombo = 0;
    styleScore = 0;
    styleRank = 'D';
    styleDecayTimer = 0;
    lastTrickType = '';
    lastLandedPlatformId = -1;
    currentStageIndex = selectedStartStage;
    currentTheme = Object.assign({}, STAGES[currentStageIndex]);

    isGameOver = false;
    cameraY = 0;
    camX = 0;
    camZ = 0;
    camBank = 0;
    screenShake = 0;
    hitstopFrames = 0;
    slowTime = 0;
    micTimeRemaining = 0;
    micLevel = 0;
    lastDisplayedSwordSec = -1;
    railFlash = { left: 0, right: 0 };

    particles = [];
    trailPoints = [];
    floatingTexts = [];
    weatherParticles = [];
    shockwaves = [];
    opponentData = null;

    if (typeof Renderer3D !== 'undefined' && Renderer3D.isReady()) {
        Renderer3D.clearWorldMeshes();
    }

    oppRender = {
        x: -100,
        y: -100,
        z: 0,
        vx: 0,
        vy: 0,
        w: ACROBAT_W,
        h: ACROBAT_H,
        squash: 1,
        rotX: 0,
        rotY: 0,
        rotZ: 0,
        pose: 'normal',
        isDead: false,
        colorStage: 0,
        berserkTimer: 0,
        rocketFlying: false,
        acrobatId: 'neo',
        dashTimer: 0,
        isSlamming: false,
        styleRank: 'D',
        currentEmoji: "🤖",
        trail: []
    };

    const spec = getAcrobatSpec(selectedAcrobatId);
    player = {
        x: WORLD_W / 2 - ACROBAT_W / 2,
        y: WORLD_H - 135,
        z: 0,
        targetZ: 0,
        laneIndex: 1,
        depthHopCd: 0,
        targetX: WORLD_W / 2 - ACROBAT_W / 2,
        vx: 0,
        vy: 0,
        w: ACROBAT_W,
        h: ACROBAT_H,
        acrobatId: selectedAcrobatId,
        facing: 1,
        dashTimer: 0,
        dashCooldown: 0,
        wallKicksLeft: 1,
        wallKickCd: 0,
        isSlamming: false,
        afterimages: [],
        scarfPoints: [],
        jumpPower: baseJump * spec.jumpMult,
        shrinkBonus: 0,
        jumpBonus: 0,
        colorStage: 0,
        squash: 1.0,
        rotX: 0,
        rotY: 0,
        rotZ: 0,
        pose: 'normal',
        flipAngle: 0,
        flipDir: 1,
        isDead: false,
        webTarget: null,
        micCount: 0,
        hearts: 1,
        heartAccumulator: 0,
        rocketCount: 0,
        rocketFlying: false,
        rocketStepsLeft: 0,
        berserkTimer: 0,
        currentEmoji: "😎"
    };

    initWorldGenerator(seed);
    if (typeof initNPCs === 'function') initNPCs(seed);

    const stageBadge = document.getElementById('stage-badge');
    if (stageBadge) stageBadge.innerText = STAGES[currentStageIndex].name;
    document.getElementById('score').innerText = '0';
    document.getElementById('mic-counter').innerText = '🎤: 0/3';
    document.getElementById('heart-count').innerText = player.hearts;
    document.getElementById('rocket-count').innerText = player.rocketCount;
    document.getElementById('sword-status').innerText = 'TẮT';
    const micBarFill = document.getElementById('mic-bar-fill');
    if (micBarFill) micBarFill.style.width = '0%';
    const dashBar = document.getElementById('dash-cd-fill');
    if (dashBar) dashBar.style.width = '100%';
    updateComboUI();
    updateStyleUI();
    updateDepthUI();

    lastFrameTime = performance.now();
    accumulator = 0;
    cancelAnimationFrame(gameLoopId);
    gameLoopId = requestAnimationFrame(loop);
}

function loop(currentTime) {
    if (isGameOver || isLobby) return;
    if (!currentTime) currentTime = performance.now();
    let frameTime = currentTime - lastFrameTime;
    lastFrameTime = currentTime;
    if (frameTime > 250) frameTime = 250;
    accumulator += frameTime;

    while (accumulator >= FIXED_DT) {
        updatePhysics();
        accumulator -= FIXED_DT;
    }

    if (isSoloMode || !conn || !conn.open) {
        if (player.isDead) {
            gameOver();
            return;
        }
    } else if (player.isDead && opponentData && opponentData.isDead) {
        sendPlayerStateNow();
        gameOver();
        return;
    }

    draw();
    gameLoopId = requestAnimationFrame(loop);
}

function gameOver() {
    isGameOver = true;
    const pedals = document.getElementById('touch-pedals');
    if (pedals) pedals.style.display = 'none';

    let finalScore = score;
    if (score > myHighScore) {
        myHighScore = score;
        localStorage.setItem('neonJumperHighScore', myHighScore);
        document.getElementById('lobby-highscore').innerText = myHighScore;
        submitScore(myName, myHighScore);
    }
    if (maxCombo > myBestCombo) {
        myBestCombo = maxCombo;
        localStorage.setItem('neonRallyBestCombo', myBestCombo);
        const comboEl = document.getElementById('lobby-bestcombo');
        if (comboEl) comboEl.innerText = myBestCombo;
    }
    if (opponentData && opponentData.score > score) {
        finalScore = opponentData.score;
    }
    document.getElementById('final-score').innerText = finalScore;
    document.getElementById('go-highscore').innerText = myHighScore;
    document.getElementById('pc-encouragement').style.display = window.innerWidth >= 768 ? 'block' : 'none';
    document.getElementById('game-over').style.display = 'flex';
}

function toggleCameraAngle() {
    cameraMode = cameraMode === 0 ? 1 : 0;
    localStorage.setItem('neonCamMode', String(cameraMode));
    const camBtn = document.getElementById('cam-btn');
    if (camBtn) camBtn.classList.toggle('gyro-active', cameraMode === 1);
    showToast(
        cameraMode === 1 ? "🎥 Góc nhìn: CAO TOÀN CẢNH 3D" : "🎥 Góc nhìn: 3/4 DYNAMIC 3D",
        "#00f5d4"
    );
}

// Initial Profile, Acrobat & Parkour World Selector Setup
document.getElementById('player-name-input').value = myName;
document.getElementById('lobby-highscore').innerText = myHighScore;
const lobbyBestComboEl = document.getElementById('lobby-bestcombo');
if (lobbyBestComboEl) lobbyBestComboEl.innerText = myBestCombo;
if (myName) {
    document.getElementById('my-ingame-name').innerText = myName;
}

function syncAcrobatCardsUI() {
    document.querySelectorAll('.acrobat-card').forEach((card) => {
        const aid = card.getAttribute('data-acrobat');
        card.classList.toggle('selected', aid === selectedAcrobatId);
    });
}
syncAcrobatCardsUI();

document.querySelectorAll('.acrobat-card').forEach((card) => {
    card.addEventListener('click', () => {
        SoundFX.unlock();
        const aid = card.getAttribute('data-acrobat');
        if (!ACROBATS[aid]) return;
        selectedAcrobatId = aid;
        localStorage.setItem('neonAcrobatId', selectedAcrobatId);
        syncAcrobatCardsUI();
        SoundFX.playPowerup('web');
        showToast(`🌀 Đã chọn phong cách ${ACROBATS[aid].name}!`, ACROBATS[aid].primary);
    });
});

function syncWorldPillsUI() {
    document.querySelectorAll('.world-pill').forEach((pill) => {
        const idx = parseInt(pill.getAttribute('data-stage'), 10);
        pill.classList.toggle('selected', idx === selectedStartStage);
    });
}
syncWorldPillsUI();

document.querySelectorAll('.world-pill').forEach((pill) => {
    pill.addEventListener('click', () => {
        SoundFX.unlock();
        const idx = parseInt(pill.getAttribute('data-stage'), 10);
        if (isNaN(idx) || !STAGES[idx]) return;
        selectedStartStage = idx;
        currentStageIndex = idx;
        currentTheme = Object.assign({}, STAGES[idx]);
        localStorage.setItem('neonStartStage', String(idx));
        syncWorldPillsUI();
        SoundFX.playPowerup('heart');
        showToast(`🌆 Khu vực: ${STAGES[idx].name}`, STAGES[idx].accentColor);
    });
});

const namePromptModal = document.getElementById('name-prompt-modal');
const firstNameInput = document.getElementById('first-name-input');
const saveNameBtn = document.getElementById('save-name-btn');

if (!myName || myName === '') {
    namePromptModal.style.display = 'flex';
}

saveNameBtn.onclick = () => {
    SoundFX.unlock();
    const n = firstNameInput.value.trim();
    if (n) {
        myName = n;
        localStorage.setItem('neonJumperName', myName);
        document.getElementById('player-name-input').value = myName;
        document.getElementById('my-ingame-name').innerText = myName;
        namePromptModal.style.display = 'none';
        showToast("✅ Đã lưu hồ sơ!", "#2ecc71");
    } else {
        showToast("⚠️ Vui lòng nhập tên!", "#ff9f1c");
    }
};

document.getElementById('show-lb-btn').onclick = () => {
    SoundFX.unlock();
    document.getElementById('leaderboard-modal').style.display = 'block';
    fetchLeaderboard();
};
document.getElementById('close-lb-btn').onclick = () => {
    document.getElementById('leaderboard-modal').style.display = 'none';
};

const showGuideBtn = document.getElementById('show-guide-btn');
const closeGuideBtn = document.getElementById('close-guide-btn');
const guideModal = document.getElementById('guide-modal');
if (showGuideBtn && guideModal) {
    showGuideBtn.onclick = () => {
        SoundFX.unlock();
        guideModal.style.display = 'block';
    };
}
if (closeGuideBtn && guideModal) {
    closeGuideBtn.onclick = () => {
        guideModal.style.display = 'none';
    };
}

document.getElementById('home-btn').onclick = () => {
    SoundFX.unlock();
    returnToHome();
};

const ingameHomeBtn = document.getElementById('ingame-home-btn');
if (ingameHomeBtn) {
    ingameHomeBtn.onclick = () => {
        SoundFX.unlock();
        returnToHome();
    };
}

const camBtn = document.getElementById('cam-btn');
if (camBtn) {
    camBtn.classList.toggle('gyro-active', cameraMode === 1);
    camBtn.onclick = () => {
        SoundFX.unlock();
        toggleCameraAngle();
    };
}

document.getElementById('copy-btn').onclick = () => {
    SoundFX.unlock();
    if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(myPeerId).then(() => {
            showToast("✅ Đã sao chép mã phòng!", "#2ecc71");
        }).catch(() => {
            showToast(`📋 Mã phòng của bạn: ${myPeerId}`, "#66fcf1");
        });
    } else {
        const tmp = document.createElement('textarea');
        tmp.value = myPeerId;
        document.body.appendChild(tmp);
        tmp.select();
        try {
            document.execCommand('copy');
            showToast("✅ Đã sao chép mã phòng!", "#2ecc71");
        } catch (e) {
            showToast(`📋 Mã phòng của bạn: ${myPeerId}`, "#66fcf1");
        }
        document.body.removeChild(tmp);
    }
};

document.getElementById('refresh-btn').onclick = () => {
    SoundFX.unlock();
    document.getElementById('my-id-display').innerText = "ĐANG TẠO...";
    if (peer) peer.destroy();
    setTimeout(() => {
        myPeerId = generateId();
        peer = initPeerClient(myPeerId);
        showToast("🔄 Đã lấy mã mới!", "#66fcf1");
    }, 400);
};

document.getElementById('connect-btn').onclick = async () => {
    SoundFX.unlock();
    saveProfile();
    const targetId = document.getElementById('peer-id-input').value.toUpperCase().trim();
    if (!targetId) {
        showToast("⚠️ Vui lòng nhập mã bạn bè!", "#ff9f1c");
        return;
    }
    if (targetId === myPeerId) {
        showToast("⚠️ Không thể tự kết nối với mã của mình!", "#ff9f1c");
        return;
    }
    if (!peer) {
        showToast("❌ Chế độ mạng P2P chưa sẵn sàng!", "#ff2e4c");
        return;
    }

    const btn = document.getElementById('connect-btn');
    btn.disabled = true;
    btn.innerText = "Đang kết nối...";
    requestMic();

    if (connectTimeoutId) clearTimeout(connectTimeoutId);
    connectTimeoutId = setTimeout(() => {
        if (!conn || !conn.open) {
            resetConnectButton();
            showToast("⏱️ Quá thời gian chờ kết nối!", "#ff2e4c");
        }
    }, 8000);

    conn = peer.connect(targetId);
    setupConnection();
    conn.on('open', () => {
        resetConnectButton();
        btn.innerText = "Đã tìm thấy!";
        conn.send({ type: 'ready' });
    });
};

document.getElementById('solo-btn').onclick = async () => {
    SoundFX.unlock();
    saveProfile();
    await requestMic();
    startCountdown(Math.floor(Math.random() * 999999), true);
};

document.getElementById('restart-btn').addEventListener('click', () => {
    SoundFX.unlock();
    const seed = Math.floor(Math.random() * 999999);
    if (conn && conn.open) {
        conn.send({ type: 'start', seed: seed });
        startCountdown(seed, false);
    } else {
        startCountdown(seed, true);
    }
});

const muteBtn = document.getElementById('mute-btn');
if (muteBtn) {
    muteBtn.innerText = SoundFX.isMuted() ? "🔇" : "🔊";
    muteBtn.classList.toggle('muted-active', SoundFX.isMuted());
    muteBtn.onclick = () => {
        const nowMuted = SoundFX.toggleMute();
        muteBtn.innerText = nowMuted ? "🔇" : "🔊";
        muteBtn.classList.toggle('muted-active', nowMuted);
        showToast(nowMuted ? "🔇 Đã tắt âm thanh" : "🔊 Đã bật âm thanh Synth", "#66fcf1");
    };
}

const gyroBtn = document.getElementById('gyro-btn');
function handleOrientation(e) {
    if (e.gamma === null || e.gamma === undefined) return;
    gyroSupported = true;
    let gamma = e.gamma;
    if (gamma > 45) gamma = 45;
    if (gamma < -45) gamma = -45;
    gyroGamma = gamma;
}

function enableGyro() {
    useGyro = true;
    gyroSupported = false;
    inputMode = 'gyro';
    gyroBtn.classList.add('gyro-active');
    window.addEventListener('deviceorientation', handleOrientation);
    showToast("📱 Bật cảm biến lắc: ĐIỂM GẤP ĐÔI! ⚡", "#2ecc71");

    setTimeout(() => {
        if (useGyro && !gyroSupported) {
            useGyro = false;
            inputMode = 'pointer';
            gyroBtn.classList.remove('gyro-active');
            window.removeEventListener('deviceorientation', handleOrientation);
            showToast("📱 Thiết bị không có cảm biến nghiêng!", "#ff9f1c");
        }
    }, 1200);
}

gyroBtn.onclick = () => {
    SoundFX.unlock();
    if (useGyro) {
        useGyro = false;
        inputMode = 'pointer';
        gyroBtn.classList.remove('gyro-active');
        window.removeEventListener('deviceorientation', handleOrientation);
        if (player) player.targetX = player.x;
        showToast("📱 Đã tắt cảm biến lắc", "#66fcf1");
    } else {
        if (typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission === 'function') {
            DeviceOrientationEvent.requestPermission()
                .then(state => { if (state === 'granted') enableGyro(); })
                .catch(() => showToast("❌ Không được cấp quyền cảm biến!", "#ff2e4c"));
        } else {
            enableGyro();
        }
    }
};

function bindPedal(elId, fn) {
    const el = document.getElementById(elId);
    if (!el) return;
    const handler = (e) => {
        e.preventDefault();
        e.stopPropagation();
        SoundFX.unlock();
        fn();
    };
    el.addEventListener('touchstart', handler, { passive: false });
    el.addEventListener('pointerdown', handler);
}

bindPedal('depth-in-btn', () => shiftDepthLane(1));
bindPedal('depth-out-btn', () => shiftDepthLane(-1));
bindPedal('dash-btn', () => triggerAirDash());
bindPedal('slam-btn', () => triggerSlam());

function handleMovement(xClient) {
    if (!player || isGameOver || useGyro || player.isDead) return;
    inputMode = 'pointer';
    player.targetX = screenToWorldX(xClient) - player.w / 2;
}

canvas.addEventListener('touchmove', (e) => {
    e.preventDefault();
    SoundFX.unlock();
    if (e.touches[0]) handleMovement(e.touches[0].clientX);
}, { passive: false });

canvas.addEventListener('touchstart', (e) => {
    e.preventDefault();
    SoundFX.unlock();
    if (!e.touches[0]) return;
    const tx = e.touches[0].clientX;
    const now = performance.now();
    if (now - lastCanvasTapTime < 260 && Math.abs(tx - lastCanvasTapX) < 70 && player && !isGameOver) {
        const dir = screenToWorldX(tx) >= player.x + player.w / 2 ? 1 : -1;
        triggerAirDash(dir);
        lastCanvasTapTime = 0;
    } else {
        lastCanvasTapTime = now;
        lastCanvasTapX = tx;
    }
    handleMovement(tx);
}, { passive: false });

canvas.addEventListener('mousemove', (e) => handleMovement(e.clientX));

window.addEventListener('keydown', (e) => {
    const activeTag = document.activeElement && document.activeElement.tagName;
    if (activeTag === 'INPUT' || activeTag === 'TEXTAREA') return;
    SoundFX.unlock();

    if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
        keys.left = true;
        inputMode = 'keyboard';
    } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
        keys.right = true;
        inputMode = 'keyboard';
    } else if (e.code === 'KeyW' || e.code === 'ArrowUp') {
        if (!isLobby && !isGameOver) {
            e.preventDefault();
            shiftDepthLane(1);
        }
    } else if (e.code === 'KeyS' || e.code === 'ArrowDown') {
        if (!isLobby && !isGameOver) {
            e.preventDefault();
            shiftDepthLane(-1);
        }
    } else if (e.code === 'Space' || e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
        if (!isLobby && !isGameOver) {
            e.preventDefault();
            triggerAirDash();
        }
    } else if (e.code === 'KeyE' || e.code === 'KeyQ') {
        if (!isLobby && !isGameOver) {
            e.preventDefault();
            triggerSlam();
        }
    } else if (e.code === 'KeyC') {
        if (!isLobby && !isGameOver) {
            toggleCameraAngle();
        }
    } else if (e.code === 'Escape') {
        if (!isLobby) {
            returnToHome();
        } else {
            document.getElementById('leaderboard-modal').style.display = 'none';
            if (guideModal) guideModal.style.display = 'none';
        }
    }
});

window.addEventListener('keyup', (e) => {
    if (e.code === 'ArrowLeft' || e.code === 'KeyA') keys.left = false;
    else if (e.code === 'ArrowRight' || e.code === 'KeyD') keys.right = false;
});

lobbyLoop();
