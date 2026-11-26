let connectTimeoutId = null;

function initPeerClient(id) {
    if (typeof Peer === 'undefined') {
        const idDisplay = document.getElementById('my-id-display');
        if (idDisplay) idDisplay.innerText = "OFFLINE";
        return null;
    }
    const p = new Peer(id);
    initPeerEvents(p);
    return p;
}

peer = initPeerClient(myPeerId);

function resetConnectButton() {
    if (connectTimeoutId) {
        clearTimeout(connectTimeoutId);
        connectTimeoutId = null;
    }
    const btn = document.getElementById('connect-btn');
    if (btn) {
        btn.disabled = false;
        btn.innerText = "Vào Phòng & Chơi";
    }
}

function initPeerEvents(p) {
    if (!p) return;
    p.on('open', (id) => {
        const display = document.getElementById('my-id-display');
        if (display) display.innerText = id;
    });
    p.on('error', (err) => {
        resetConnectButton();
        if (err.type === 'unavailable-id') {
            showToast("⚠️ Mã phòng bị trùng, hãy nhấn 🔄 lấy mã mới!", "#ff9f1c");
        } else if (err.type === 'peer-unavailable') {
            showToast("❌ Không tìm thấy mã phòng này!", "#ff2e4c");
        } else {
            showToast("⚠️ Lỗi kết nối mạng P2P!", "#ff2e4c");
        }
    });
    p.on('connection', (connection) => {
        conn = connection;
        setupConnection();
    });
}

function sendPlayerStateNow() {
    if (!conn || !conn.open || !player) return;
    conn.send({
        type: 'update',
        player: {
            name: myName,
            x: player.x,
            y: player.y,
            z: player.z,
            targetZ: player.targetZ,
            vx: player.vx,
            vy: player.vy,
            w: player.w,
            h: player.h,
            squash: player.squash,
            rotX: player.rotX,
            rotY: player.rotY,
            rotZ: player.rotZ,
            pose: player.pose,
            isDead: player.isDead,
            score: score,
            colorStage: player.colorStage,
            berserkTimer: player.berserkTimer,
            rocketFlying: player.rocketFlying,
            acrobatId: player.acrobatId,
            dashTimer: player.dashTimer,
            isSlamming: player.isSlamming,
            styleRank: styleRank,
            currentEmoji: player.currentEmoji,
            trail: trailPoints.map(pt => ({ x: pt.x, y: pt.y, z: pt.z || 0 }))
        }
    });
}

function setupConnection() {
    if (!conn) return;
    conn.on('data', (data) => {
        if (!data || typeof data !== 'object') return;

        if (data.type === 'ready') {
            resetConnectButton();
            saveProfile();
            requestMic();
            const seed = Math.floor(Math.random() * 999999);
            conn.send({ type: 'start', seed: seed });
            startCountdown(seed, false);
        } else if (data.type === 'start') {
            resetConnectButton();
            const seed = typeof data.seed === 'number' ? data.seed : Math.floor(Math.random() * 999999);
            startCountdown(seed, false);
        } else if (data.type === 'update') {
            if (!data.player || typeof data.player !== 'object') return;
            opponentData = data.player;
            const oppNameEl = document.getElementById('opp-name');
            const oppScoreEl = document.getElementById('opp-score');
            const nextName = String(opponentData.name || 'Đồng đội').slice(0, 12);
            const nextScore = String(Math.max(0, Number(opponentData.score) || 0));
            if (oppNameEl && oppNameEl.innerText !== nextName) oppNameEl.innerText = nextName;
            if (oppScoreEl && oppScoreEl.innerText !== nextScore) oppScoreEl.innerText = nextScore;
        } else if (data.type === 'revive') {
            if (!player) return;
            player.isDead = false;
            player.vy = -baseJump * 1.45;
            if (opponentData) {
                player.x = opponentData.x;
                player.y = opponentData.y;
                player.z = opponentData.z || 0;
                player.targetZ = player.z;
                cameraY = Math.min(cameraY, player.y - WORLD_H * 0.45);
            }
            score = Math.max(0, score - 20);
            document.getElementById('score').innerText = score;
            if (typeof SoundFX !== 'undefined') SoundFX.playPowerup('heart');
            if (typeof spawnExplosion === 'function') {
                spawnExplosion(player.x + player.w / 2, player.y + player.h / 2, '#ff9f1c', player.z);
            }
            showToast("💖 ĐƯỢC ĐỒNG ĐỘI CỨU SỐNG (-20 ĐIỂM)!", "#ff9f1c");
        } else if (data.type === 'slow') {
            slowTime = 300;
            showToast("❄️ ĐỒNG ĐỘI KÍCH HOẠT ĐÓNG BĂNG!", "#80d0ff");
        } else if (data.type === 'berserk_hit') {
            if (typeof SoundFX !== 'undefined') SoundFX.playCrash();
            screenShake = 8;
            showToast("⚔️ BẠN VỪA HẠ GỤC ĐỒNG ĐỘI!", "#ff9f1c");
        } else if (data.type === 'kill') {
            if (player && !player.isDead) {
                player.isDead = true;
                player.h = ACROBAT_H;
                player.w = ACROBAT_W;
                player.shrinkBonus = 0;
                player.jumpBonus = 0;
                player.colorStage = 0;
                player.jumpPower = baseJump;
                if (typeof SoundFX !== 'undefined') SoundFX.playCrash();
                if (typeof spawnExplosion === 'function') {
                    spawnExplosion(player.x + player.w / 2, player.y + player.h / 2, '#ff2e4c', player.z);
                }
                sendPlayerStateNow();
                showToast("⚔️ BẠN ĐÃ CHẠM ĐUÔI CUỒNG SÁT!", "#ff2e4c");
            }
        }
    });

    conn.on('close', () => {
        resetConnectButton();
        conn = null;
        if (isManualHomeReturn) {
            isManualHomeReturn = false;
            return;
        }
        showToast("⚠️ Đồng đội đã ngắt kết nối!", "#ff9f1c");
        if (!isLobby && !isGameOver) {
            isSoloMode = true;
            const oppBox = document.getElementById('opp-score-container');
            const heartBox = document.getElementById('heart-display');
            if (oppBox) oppBox.style.display = 'none';
            if (heartBox) heartBox.style.display = 'block';
        }
    });

    conn.on('error', () => {
        resetConnectButton();
        if (!isManualHomeReturn) {
            showToast("⚠️ Lỗi đường truyền với đồng đội!", "#ff2e4c");
        }
    });
}

async function requestMic() {
    if (micPermissionGranted && analyser) {
        if (audioContext && audioContext.state === 'suspended') {
            audioContext.resume().catch(() => {});
        }
        return true;
    }
    try {
        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
            micPermissionGranted = false;
            return false;
        }
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        audioContext = new AudioCtx();
        analyser = audioContext.createAnalyser();
        microphone = audioContext.createMediaStreamSource(stream);
        microphone.connect(analyser);
        analyser.fftSize = 256;
        dataArray = new Uint8Array(analyser.frequencyBinCount);
        micPermissionGranted = true;
        return true;
    } catch (err) {
        micPermissionGranted = false;
        return false;
    }
}

function submitScore(name, scoreVal) {
    if (!GOOGLE_SHEET_URL || scoreVal <= 0) return;
    const safeName = encodeURIComponent(name || 'Acrobat');
    const token = btoa(`${Math.floor(scoreVal)}_PT_SECRET_2026`);
    const fetchUrl = `${GOOGLE_SHEET_URL}?action=add&name=${safeName}&score=${scoreVal}&token=${token}`;
    fetch(fetchUrl, { mode: 'no-cors' }).catch(() => {});
}

function fetchLeaderboard() {
    const lbContent = document.getElementById('lb-content');
    if (!GOOGLE_SHEET_URL) {
        lbContent.innerHTML = `<div class="lb-loading" style="color:#f72585;">Chưa cấu hình Link!</div>`;
        return;
    }
    lbContent.innerHTML = `<div class="lb-loading">Đang đọc dữ liệu từ Sheets...</div>`;
    fetch(`${GOOGLE_SHEET_URL}?action=get`)
        .then(response => response.json())
        .then(entries => {
            lbContent.innerHTML = '';
            if (!entries || entries.length === 0) {
                lbContent.innerHTML = `<div class="lb-loading">Bảng xếp hạng trống!</div>`;
                return;
            }
            entries.forEach((entry, index) => {
                const row = document.createElement('div');
                row.className = 'lb-entry';
                const rank = document.createElement('div');
                rank.className = 'lb-rank';
                rank.textContent = `#${index + 1}`;
                const name = document.createElement('div');
                name.className = 'lb-name';
                name.textContent = String(entry.name || 'Người Chơi').slice(0, 12);
                const points = document.createElement('div');
                points.className = 'lb-score';
                points.textContent = String(Math.max(0, Number(entry.score) || 0));
                row.append(rank, name, points);
                lbContent.appendChild(row);
            });
        })
        .catch(() => {
            lbContent.innerHTML = `<div class="lb-loading" style="color:#f72585;">Lỗi kết nối máy chủ Google!</div>`;
        });
}
