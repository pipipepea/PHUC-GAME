const PROP_CODES = ["40FT", "PT-01", "BUS", "TAXI", "AC-4", "EXP-8", "RAIL", "SKY-9"];

function createPlatform(x, y, z, zDepth, type, speed, hp, variant = 0, codeLabel = "PT-01", items = {}) {
    return {
        id: nextPlatformId++,
        x: x,
        y: y,
        z: z,
        zDepth: zDepth,
        w: PLATFORM_W,
        h: PLATFORM_H,
        type: type,
        variant: variant,
        codeLabel: codeLabel,
        dx: speed,
        hp: hp,
        maxHp: hp,
        recoilY: 0,
        recoilVel: 0,
        broken: false,
        visited: false,
        hasRevive: !!items.hasRevive,
        hasShrink: !!items.hasShrink,
        hasSnow: !!items.hasSnow,
        hasWeb: !!items.hasWeb,
        hasMic: !!items.hasMic,
        hasRocket: !!items.hasRocket,
        hasSword: !!items.hasSword
    };
}

function initWorldGenerator(seed) {
    mapRng = LCG(seed);
    nextPlatformId = 1;
    highestPlatformY = WORLD_H - 95;
    nextCheckpointY = -1950;
    checkpointNum = 1;
    checkpoints = [];
    generatedCount = 0;
    simJump = baseJump;
    simScore = 0;

    platforms = [
        createPlatform(WORLD_W / 2 - PLATFORM_W / 2, highestPlatformY, 0, 128, 'normal', 0, 6, 0, "START")
    ];
    platforms[0].visited = true;

    generatePlatformsUpTo(-WORLD_H * 2);
}

function generatePlatformsUpTo(targetY) {
    if (!mapRng) return;
    while (highestPlatformY > targetY) {
        const maxSafeGap = ((simJump * simJump) / (2 * gravity)) * 0.84;
        const minGap = Math.min(60, maxSafeGap * 0.58);
        const currentY = highestPlatformY - (mapRng() * (maxSafeGap - minGap) + minGap);

        const typeRoll = mapRng();
        let type = 'normal';
        if (generatedCount > 6 && typeRoll < 0.09) {
            type = 'boost';
        } else if (generatedCount > 5 && typeRoll < 0.16) {
            type = 'kicker_left';
        } else if (generatedCount > 5 && typeRoll < 0.23) {
            type = 'kicker_right';
        } else if (generatedCount > 12 && typeRoll < 0.35) {
            type = 'fragile';
        } else if (generatedCount > 3 && typeRoll < 0.56) {
            type = 'moving';
        }

        // 55% Full-Depth 3D Bridges (z=0, zDepth=128), 45% NEAR (-115) / FAR (+115) 3D Islands
        let pZ = 0;
        let pZDepth = 128;
        if (generatedCount > 3 && mapRng() < 0.45) {
            pZ = mapRng() < 0.5 ? DEPTH_LANES[0] : DEPTH_LANES[2];
            pZDepth = 56;
        }

        const speedMag = 1.5 + Math.min(1.4, simScore * 0.01);
        const speed = type === 'moving' ? (mapRng() > 0.5 ? speedMag : -speedMag) : 0;
        const hp = type === 'fragile' ? 1 : (type === 'moving' ? 3 : (type === 'kicker_left' || type === 'kicker_right' ? 5 : 6));
        const variant = Math.floor(mapRng() * 4);
        const codeLabel = PROP_CODES[Math.floor(mapRng() * PROP_CODES.length)];

        let items = {};
        if (type === 'normal' || type === 'moving') {
            const hasHeart = (mapRng() < 0.08) && generatedCount > 10;
            const hasShrink = !hasHeart && (mapRng() < 0.08) && generatedCount > 5;
            const hasSnow = !hasHeart && !hasShrink && (mapRng() < 0.05) && generatedCount > 15;
            const hasWeb = !hasHeart && !hasShrink && !hasSnow && (mapRng() < 0.05) && generatedCount > 20;
            const hasMic = !hasHeart && !hasShrink && !hasSnow && !hasWeb && (mapRng() < 0.12);
            const hasRocket = !hasHeart && !hasShrink && !hasSnow && !hasWeb && !hasMic && (mapRng() < 0.08) && generatedCount > 5;
            const hasSword = !hasHeart && !hasShrink && !hasSnow && !hasWeb && !hasMic && !hasRocket && (mapRng() < 0.04) && generatedCount > 22;
            items = { hasRevive: hasHeart, hasShrink, hasSnow, hasWeb, hasMic, hasRocket, hasSword };
        }

        const edgePad = pZ < 0 ? 34 : 18;
        const prev = platforms[platforms.length - 1];
        const maxHorizontal = Math.max(55, Math.min(WORLD_W - PLATFORM_W, simJump * 7.5));
        let minX = Math.max(edgePad, prev.x - maxHorizontal);
        let maxX = Math.min(WORLD_W - PLATFORM_W - edgePad, prev.x + prev.w + maxHorizontal);

        if (type === 'kicker_left') {
            minX = Math.max(minX, WORLD_W * 0.38);
            if (maxX < minX) maxX = WORLD_W - PLATFORM_W - edgePad;
        } else if (type === 'kicker_right') {
            maxX = Math.min(maxX, WORLD_W * 0.62 - PLATFORM_W);
            if (maxX < minX) minX = edgePad;
        }

        const p1X = clamp(minX + mapRng() * Math.max(1, maxX - minX), edgePad, WORLD_W - PLATFORM_W - edgePad);
        platforms.push(createPlatform(p1X, currentY, pZ, pZDepth, type, speed, hp, variant, codeLabel, items));

        // Companion platform (lower clutter: 100% when island, 38% when full-depth)
        if (pZDepth < 100 || mapRng() < 0.38) {
            const p2Z = pZDepth < 100 ? (pZ < 0 ? DEPTH_LANES[2] : 0) : 0;
            const p2Depth = p2Z === 0 ? 128 : 56;
            const pad2 = p2Z < 0 ? 34 : 18;
            const p2X = clamp((p1X + WORLD_W * 0.48) % (WORLD_W - PLATFORM_W - pad2 * 2) + pad2, pad2, WORLD_W - PLATFORM_W - pad2);
            const p2Y = currentY + (mapRng() * 28 - 14);
            const p2Type = mapRng() < 0.16 && generatedCount > 15 ? 'fragile' : 'normal';
            const p2Var = Math.floor(mapRng() * 4);
            const p2Code = PROP_CODES[Math.floor(mapRng() * PROP_CODES.length)];
            platforms.push(createPlatform(p2X, p2Y, p2Z, p2Depth, p2Type, 0, p2Type === 'fragile' ? 1 : 6, p2Var, p2Code));
        }

        if (currentY <= nextCheckpointY) {
            checkpoints.push({
                y: nextCheckpointY,
                label: `ZONE ${checkpointNum}`,
                passed: false
            });
            checkpointNum++;
            nextCheckpointY -= 2600;
        }

        highestPlatformY = currentY;
        generatedCount++;
        simScore++;
        if (Math.floor(simScore / 20) > Math.floor((simScore - 1) / 20)) {
            simJump = Math.max(MIN_JUMP, simJump - 0.24);
        }
    }
}

function spawnParticle(x, y, vx, vy, color, kind = 'spark', size = 3.5, life = 0.9, z = 0) {
    if (particles.length >= MAX_PARTICLES) return;
    particles.push({ x, y, z, vx, vy, color, kind, size, life, maxLife: life });
}

function spawnExplosion(x, y, color, z = 0) {
    for (let i = 0; i < 20 && particles.length < MAX_PARTICLES; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = 1.5 + Math.random() * 6.0;
        spawnParticle(x, y, Math.cos(ang) * spd, Math.sin(ang) * spd, color, 'spark', 2.5 + Math.random() * 2.5, 0.85, z);
    }
}

function spawnSparkBurst(x, y, z, colorA, colorB) {
    for (let i = 0; i < 10 && particles.length < MAX_PARTICLES; i++) {
        const isSoft = i % 3 === 0;
        spawnParticle(
            x + (Math.random() - 0.5) * 16,
            y,
            (Math.random() - 0.5) * 5,
            -(1.0 + Math.random() * 3.8),
            isSoft ? colorB : colorA,
            isSoft ? 'dust' : 'spark',
            isSoft ? 4 + Math.random() * 3 : 2.5 + Math.random() * 2,
            isSoft ? 0.65 : 0.85,
            z
        );
    }
}

function spawnExhaust(x, y, color = '#ff9f1c', z = 0) {
    if (particles.length >= MAX_PARTICLES) return;
    spawnParticle(
        x + (Math.random() * 14 - 7),
        y,
        (Math.random() - 0.5) * 1.6,
        Math.random() * 3.5 + 1.8,
        color,
        'flame',
        3 + Math.random() * 2.5,
        0.55,
        z
    );
}

function spawnDebris(p) {
    const color = p.type === 'fragile' ? '#e2e8f0' : currentTheme.topColor;
    for (let i = 0; i < 14 && particles.length < MAX_PARTICLES; i++) {
        spawnParticle(
            p.x + Math.random() * p.w,
            p.y + Math.random() * p.h,
            (Math.random() - 0.5) * 6,
            -(1 + Math.random() * 4),
            color,
            'debris',
            3 + Math.random() * 2.5,
            0.95,
            p.z
        );
    }
}

function spawnShockwave(x, y, z, color) {
    shockwaves.push({ x, y, z, r: 8, maxR: 72, life: 1.0, color });
}

function spawnFloatingText(x, y, text, color = '#fff', scale = 1, z = 0) {
    if (floatingTexts.length > 18) floatingTexts.shift();
    floatingTexts.push({ x, y, z, vy: -1.45, text, color, life: 1.0, scale });
}

function getStyleRankInfo(pts) {
    let best = STYLE_RANKS[0];
    for (let i = 0; i < STYLE_RANKS.length; i++) {
        if (pts >= STYLE_RANKS[i].min) best = STYLE_RANKS[i];
    }
    return best;
}

function updateStyleUI() {
    const info = getStyleRankInfo(styleScore);
    const el = document.getElementById('style-badge');
    if (el) {
        el.innerText = `STYLE ${info.rank}`;
        el.style.color = info.color;
        el.style.borderColor = info.color;
    }
}

function addStyle(pts, trickKey, label) {
    const varietyBonus = (trickKey && trickKey !== lastTrickType) ? 1.5 : 1.0;
    lastTrickType = trickKey || lastTrickType;
    const oldRank = styleRank;
    styleScore = Math.min(450, styleScore + Math.round(pts * varietyBonus));
    styleDecayTimer = 240;

    const info = getStyleRankInfo(styleScore);
    styleRank = info.rank;
    updateStyleUI();

    if (info.rank !== oldRank && ['A', 'S', 'SS', 'SSS'].includes(info.rank)) {
        if (typeof SoundFX !== 'undefined') SoundFX.playStyleUp();
        showToast(`🔥 STYLE RANK ${info.rank}! (${label})`, info.color);
    }
}

function updateDepthUI() {
    if (!player) return;
    const nearEl = document.getElementById('depth-near');
    const midEl = document.getElementById('depth-mid');
    const farEl = document.getElementById('depth-far');
    if (nearEl) nearEl.classList.toggle('active', player.laneIndex === 0);
    if (midEl) midEl.classList.toggle('active', player.laneIndex === 1);
    if (farEl) farEl.classList.toggle('active', player.laneIndex === 2);
}

function shiftDepthLane(delta) {
    if (isGameOver || !player || player.isDead || player.rocketFlying || player.webTarget) return;
    const nextIdx = clamp(player.laneIndex + delta, 0, DEPTH_LANES.length - 1);
    if (nextIdx === player.laneIndex) return;

    player.laneIndex = nextIdx;
    player.targetZ = DEPTH_LANES[nextIdx];
    player.pose = 'depth_vault';
    player.rotY += delta * Math.PI * 2;
    player.squash = 0.78;

    if (player.depthHopCd <= 0) {
        player.vy = Math.min(player.vy, -6.0);
        player.depthHopCd = 18;
    }

    updateDepthUI();
    addStyle(18, 'depth', '🌌 3D DEPTH LEAP');
    if (typeof SoundFX !== 'undefined') SoundFX.playDepthHop(delta);
    spawnSparkBurst(player.x + player.w / 2, player.y + player.h / 2, player.z, '#c77dff', '#00f5d4');
    spawnFloatingText(
        player.x + player.w / 2,
        player.y - 14,
        `🌌 LÀN ${DEPTH_NAMES[nextIdx]}!`,
        nextIdx === 0 ? '#ff5e7e' : (nextIdx === 2 ? '#c77dff' : '#00f5d4'),
        1.08,
        player.targetZ
    );
}

function triggerAirDash(dirOverride = 0) {
    if (isGameOver || !player || player.isDead || player.rocketFlying || player.webTarget) return;
    if (player.dashCooldown > 0) return;

    const spec = getAcrobatSpec(player.acrobatId);
    const dir = dirOverride !== 0
        ? Math.sign(dirOverride)
        : (keys.right ? 1 : (keys.left ? -1 : (Math.abs(player.vx) > 0.6 ? Math.sign(player.vx) : (player.facing || 1))));

    player.facing = dir;
    player.dashTimer = 11;
    player.dashCooldown = spec.dashCd;
    player.isSlamming = false;
    player.pose = 'corkscrew';
    player.rotY = dir * Math.PI * 2;
    player.vx = dir * spec.dashSpeed;
    player.vy = Math.min(player.vy, -5.4);
    player.rotZ = dir * 0.42;
    player.squash = 1.24;
    screenShake = 5;

    addStyle(22, 'dash', '🌀 CORKSCREW');
    if (typeof SoundFX !== 'undefined') SoundFX.playDash();
    for (let i = 0; i < 10; i++) {
        spawnParticle(
            player.x + player.w / 2,
            player.y + player.h / 2,
            -dir * (2 + Math.random() * 4),
            (Math.random() - 0.5) * 3,
            spec.primary,
            'spark',
            3,
            0.55,
            player.z
        );
    }
    spawnFloatingText(player.x + player.w / 2, player.y - 12, "🌀 CORKSCREW!", spec.primary, 1.05, player.z);
}

function triggerSlam() {
    if (isGameOver || !player || player.isDead || player.rocketFlying || player.webTarget) return;
    if (player.isSlamming) return;

    player.isSlamming = true;
    player.dashTimer = 0;
    player.pose = 'slam';
    player.vy = Math.max(player.vy, 16.5);
    player.vx *= 0.25;
    player.squash = 1.3;
    if (typeof SoundFX !== 'undefined') SoundFX.playStomp();
}

function findLandingShadow(entity) {
    if (!entity || entity.isDead) return null;
    const cx = entity.x + entity.w / 2;
    const bottom = entity.y + entity.h;
    let bestY = Infinity;
    let bestPlat = null;

    for (let i = 0; i < platforms.length; i++) {
        const p = platforms[i];
        if (p.broken || p.y < bottom - 4 || p.y > cameraY + WORLD_H + 40) continue;
        if (Math.abs(entity.z - p.z) > p.zDepth + 16) continue;
        if (cx >= p.x - 10 && cx <= p.x + p.w + 10) {
            if (p.y < bestY) {
                bestY = p.y;
                bestPlat = p;
            }
        }
    }
    return bestPlat ? { y: bestY, p: bestPlat } : null;
}

function updateWeatherParticles() {
    while (weatherParticles.length < 36) {
        weatherParticles.push({
            x: Math.random() * WORLD_W,
            y: cameraY + Math.random() * WORLD_H,
            z: (Math.random() - 0.5) * 220,
            vx: (Math.random() - 0.5) * 0.8,
            vy: 0.7 + Math.random() * 1.4,
            size: 1.5 + Math.random() * 2.2
        });
    }
    const minY = cameraY - 40;
    const maxY = cameraY + WORLD_H + 40;
    for (let i = 0; i < weatherParticles.length; i++) {
        const w = weatherParticles[i];
        const wind = currentStageIndex === 2 ? 0.55 : (currentStageIndex === 0 ? -0.35 : 0.15);
        w.x += (w.vx + wind) * GAME_SPEED;
        w.y += w.vy * GAME_SPEED;
        if (w.x < 0) w.x += WORLD_W;
        if (w.x > WORLD_W) w.x -= WORLD_W;
        if (w.y > maxY) {
            w.y = minY + Math.random() * 20;
            w.x = Math.random() * WORLD_W;
        } else if (w.y < minY) {
            w.y = maxY - Math.random() * 20;
        }
    }
}

function updateComboUI() {
    const el = document.getElementById('combo-display');
    if (!el) return;
    if (combo >= 2) {
        el.style.display = 'inline-block';
        el.innerText = `🔥 x${combo}`;
    } else {
        el.style.display = 'none';
    }
}

function checkEvol() {
    const spec = getAcrobatSpec(player.acrobatId);
    const expectedLevel = Math.floor(score / 20);
    const baseH = Math.min(46, ACROBAT_H + expectedLevel * 2);
    const oldStage = player.colorStage;

    player.h = Math.max(20, baseH - player.shrinkBonus);
    player.w = Math.max(20, ACROBAT_W - Math.round(player.shrinkBonus * 0.55));
    player.colorStage = Math.floor(score / 40);
    player.jumpPower = (Math.max(MIN_JUMP, baseJump - expectedLevel * 0.24) * spec.jumpMult) + player.jumpBonus;

    if (player.colorStage > oldStage && player.colorStage > 0) {
        const newColor = getPlayerColor(player.colorStage, player.acrobatId);
        showToast("✨ TIẾN HÓA PHONG CÁCH!", newColor);
        spawnExplosion(player.x + player.w / 2, player.y + player.h / 2, newColor, player.z);
    }

    const nextStageIdx = (selectedStartStage + Math.floor(score / 40)) % STAGES.length;
    if (nextStageIdx !== currentStageIndex) {
        currentStageIndex = nextStageIdx;
        const stageObj = STAGES[currentStageIndex];
        const badge = document.getElementById('stage-badge');
        if (badge) badge.innerText = stageObj.name;
        if (typeof SoundFX !== 'undefined') SoundFX.playStageUp();
        showToast(`🌌 ${stageObj.name}!`, stageObj.accentColor);
        screenShake = 6;
    }

    document.getElementById('score').innerText = score;
    updateComboUI();
}

function updatePhysics() {
    if (hitstopFrames > 0) {
        hitstopFrames--;
        return;
    }

    if (screenShake > 0.1) screenShake *= 0.85;
    else screenShake = 0;

    if (railFlash.left > 0) railFlash.left--;
    if (railFlash.right > 0) railFlash.right--;

    if (slowTime > 0) slowTime--;
    if (micTimeRemaining > 0) micTimeRemaining--;

    if (styleDecayTimer > 0) {
        styleDecayTimer--;
    } else if (styleScore > 0) {
        styleScore = Math.max(0, styleScore - 1);
        const info = getStyleRankInfo(styleScore);
        if (info.rank !== styleRank) {
            styleRank = info.rank;
            updateStyleUI();
        }
    }

    if (player.berserkTimer > 0) {
        player.berserkTimer--;
        const secondsLeft = Math.ceil(player.berserkTimer / 60);
        if (secondsLeft !== lastDisplayedSwordSec) {
            lastDisplayedSwordSec = secondsLeft;
            const swordEl = document.getElementById('sword-status');
            if (swordEl) swordEl.innerText = `${secondsLeft}s`;
        }
        if (player.berserkTimer === 0) {
            lastDisplayedSwordSec = -1;
            const swordEl = document.getElementById('sword-status');
            if (swordEl) swordEl.innerText = "TẮT";
            showToast("⚔️ HẾT THỜI GIAN CUỒNG SÁT!", "#66fcf1");
        }
    }

    micLevel = 0;
    if (micTimeRemaining > 0 && micPermissionGranted && analyser && dataArray && !player.isDead) {
        analyser.getByteFrequencyData(dataArray);
        let sum = 0;
        for (let i = 0; i < dataArray.length; i++) sum += dataArray[i];
        const average = sum / dataArray.length;
        micLevel = clamp(average / 120, 0, 1);
        if (average > 48) {
            player.vy = Math.max(player.vy - 1.35, -player.jumpPower * 1.55);
            spawnExhaust(player.x + player.w * 0.3, player.y + player.h, '#ff0055', player.z);
            spawnExhaust(player.x + player.w * 0.7, player.y + player.h, '#ff9f1c', player.z);
            if (typeof SoundFX !== 'undefined') SoundFX.playTurboTick();
        }
    }
    const micBarFill = document.getElementById('mic-bar-fill');
    if (micBarFill) {
        const pct = micTimeRemaining > 0 ? Math.max(10, Math.round(micLevel * 100)) : 0;
        micBarFill.style.width = `${pct}%`;
    }

    if (opponentData) {
        oppRender.x = lerp(oppRender.x, opponentData.x, 0.75);
        oppRender.y = lerp(oppRender.y, opponentData.y, 0.75);
        oppRender.z = lerp(oppRender.z, opponentData.z || 0, 0.5);
        oppRender.vx = opponentData.vx || 0;
        oppRender.vy = opponentData.vy || 0;
        oppRender.w = opponentData.w || ACROBAT_W;
        oppRender.h = opponentData.h || ACROBAT_H;
        oppRender.squash = lerp(oppRender.squash, opponentData.squash || 1, 0.5);
        oppRender.rotX = lerp(oppRender.rotX, opponentData.rotX || 0, 0.45);
        oppRender.rotY = lerp(oppRender.rotY, opponentData.rotY || 0, 0.45);
        oppRender.rotZ = lerp(oppRender.rotZ, opponentData.rotZ || 0, 0.45);
        oppRender.pose = opponentData.pose || 'normal';
        oppRender.isDead = !!opponentData.isDead;
        oppRender.colorStage = opponentData.colorStage || 0;
        oppRender.berserkTimer = opponentData.berserkTimer || 0;
        oppRender.rocketFlying = !!opponentData.rocketFlying;
        oppRender.acrobatId = opponentData.acrobatId || 'neo';
        oppRender.dashTimer = opponentData.dashTimer || 0;
        oppRender.isSlamming = !!opponentData.isSlamming;
        oppRender.styleRank = opponentData.styleRank || 'D';
        oppRender.currentEmoji = opponentData.currentEmoji || "🤖";
        oppRender.trail = opponentData.trail || [];
    }

    if (!player.isDead && player.dashTimer <= 0 && opponentData && !opponentData.isDead && opponentData.berserkTimer > 0 && opponentData.trail) {
        const px = player.x + player.w / 2;
        const py = player.y + player.h / 2;
        for (let i = 0; i < opponentData.trail.length; i++) {
            const pt = opponentData.trail[i];
            if (Math.abs(player.z - (pt.z || 0)) < 62 && Math.hypot(px - pt.x, py - pt.y) < 22) {
                player.isDead = true;
                player.h = ACROBAT_H;
                player.w = ACROBAT_W;
                player.shrinkBonus = 0;
                player.jumpBonus = 0;
                player.colorStage = 0;
                player.jumpPower = baseJump;
                screenShake = 14;
                hitstopFrames = 4;
                if (typeof SoundFX !== 'undefined') SoundFX.playCrash();
                spawnExplosion(px, py, '#ff2e4c', player.z);
                showToast("⚔️ BẠN ĐÃ CHẠM ĐUÔI CUỒNG SÁT!", "#ff2e4c");
                sendPlayerStateNow();
                if (conn && conn.open) conn.send({ type: 'berserk_hit' });
                break;
            }
        }
    }

    const spec = getAcrobatSpec(player.acrobatId);
    if (player.dashCooldown > 0) player.dashCooldown--;
    if (player.depthHopCd > 0) player.depthHopCd--;
    if (player.wallKickCd > 0) player.wallKickCd--;

    player.z = lerp(player.z, player.targetZ, spec.depthSpeed * GAME_SPEED);

    const dashBar = document.getElementById('dash-cd-fill');
    if (dashBar) {
        const readyPct = player.dashCooldown <= 0
            ? 100
            : Math.round((1 - player.dashCooldown / spec.dashCd) * 100);
        dashBar.style.width = `${readyPct}%`;
    }
    const dashBtn = document.getElementById('dash-btn');
    if (dashBtn) {
        dashBtn.classList.toggle('pedal-ready', player.dashCooldown <= 0);
    }

    for (let i = player.afterimages.length - 1; i >= 0; i--) {
        player.afterimages[i].alpha -= 0.14;
        if (player.afterimages[i].alpha <= 0) player.afterimages.splice(i, 1);
    }

    if (!player.isDead) {
        if (player.rocketFlying) {
            player.vy = -14.5;
            player.y += player.vy * GAME_SPEED;
            player.x += player.vx * 0.4 * GAME_SPEED;
            player.isSlamming = false;
            player.pose = 'glide';
            player.rotY += 0.25 * GAME_SPEED;
            spawnExhaust(player.x + player.w * 0.3, player.y + player.h, '#ff5500', player.z);
            spawnExhaust(player.x + player.w * 0.7, player.y + player.h, '#fee440', player.z);
            if (typeof SoundFX !== 'undefined') SoundFX.playTurboTick();
            player.rocketStepsLeft -= GAME_SPEED;
            if (player.rocketStepsLeft <= 0) {
                player.rocketFlying = false;
                player.vy = -player.jumpPower;
            }
        } else if (player.webTarget) {
            const tx = player.webTarget.x + player.webTarget.w / 2 - player.w / 2;
            const ty = player.webTarget.y - player.h;
            player.x = lerp(player.x, tx, 0.22 * GAME_SPEED);
            player.y = lerp(player.y, ty, 0.22 * GAME_SPEED);
            player.targetZ = player.webTarget.z;
            player.z = lerp(player.z, player.targetZ, 0.25 * GAME_SPEED);
            player.vy = 0;
            player.vx = (tx - player.x) * 0.22;
            player.isSlamming = false;
            player.pose = 'glide';
            if (Math.abs(player.y - ty) < 14 || player.webTarget.broken) {
                if (!player.webTarget.broken) player.webTarget.visited = true;
                player.webTarget = null;
                player.vy = -player.jumpPower * 1.45;
                player.squash = 0.72;
                player.dashCooldown = 0;
                player.wallKicksLeft = 1;
                player.pose = 'tuck';
                if (typeof SoundFX !== 'undefined') SoundFX.playBounce(combo, true);
            }
        } else if (player.dashTimer > 0) {
            player.dashTimer--;
            player.x += player.vx * GAME_SPEED;
            player.y += player.vy * 0.25 * GAME_SPEED;
            player.vy += gravity * 0.25 * GAME_SPEED;
            player.afterimages.push({
                x: player.x + player.w / 2,
                y: player.y + player.h / 2,
                z: player.z,
                rotZ: player.rotZ,
                alpha: 0.55
            });
            if (player.afterimages.length > 6) player.afterimages.shift();
        } else {
            if (useGyro) {
                player.vx = clamp((player.vx + (gyroGamma / 45) * 1.45 * spec.accelMult * GAME_SPEED) * 0.88, -11.5, 11.5);
            } else if (keys.left || keys.right) {
                const dir = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
                if (dir !== 0) player.facing = dir;
                player.vx = clamp((player.vx + dir * 1.25 * spec.accelMult * GAME_SPEED) * 0.88, -11.5, 11.5);
                player.targetX = player.x;
            } else if (inputMode === 'pointer') {
                const desiredVx = clamp((player.targetX - player.x) * 0.24 * spec.accelMult, -13, 13);
                player.vx = lerp(player.vx, desiredVx, 0.45 * GAME_SPEED);
                if (Math.abs(player.vx) > 0.6) player.facing = Math.sign(player.vx);
            } else {
                player.vx *= 0.88;
            }

            player.x += player.vx * GAME_SPEED;
            player.vy += gravity * (player.isSlamming ? 1.55 : 1.0) * GAME_SPEED;
            player.y += player.vy * GAME_SPEED;
        }

        // Wall-Flip (1 per mid-air jump; resets on landing — prevents infinite wall-bounce climbing!)
        const highSpeedWallHit = Math.abs(player.vx) >= 7.5 || player.dashTimer > 0;
        if (player.x < 8) {
            if (highSpeedWallHit) {
                player.x = 8;
                player.dashTimer = 0;
                if (player.wallKicksLeft > 0 && player.wallKickCd <= 0) {
                    player.wallKicksLeft--;
                    player.wallKickCd = 20;
                    player.vx = Math.min(7.2, Math.abs(player.vx) * 0.65 + 1.2);
                    player.vy = Math.min(player.vy, -player.jumpPower * 0.74);
                    player.facing = 1;
                    player.isSlamming = false;
                    player.pose = 'wallflip';
                    player.flipAngle = Math.PI * 2;
                    player.flipDir = 1;
                    railFlash.left = 18;
                    screenShake = 5;
                    score += 1;
                    addStyle(22, 'wallflip', '⚡ WALL FLIP');
                    checkEvol();
                    if (typeof SoundFX !== 'undefined') SoundFX.playWallKick();
                    spawnExplosion(12, player.y + player.h / 2, '#00f5d4', player.z);
                    spawnFloatingText(48, player.y - 10, "⚡ WALL FLIP +1!", "#00f5d4", 1.05, player.z);
                } else {
                    player.vx = Math.abs(player.vx) * 0.35;
                    railFlash.left = 8;
                }
            } else if (player.x + player.w < 0) {
                player.x = WORLD_W;
            }
        } else if (player.x + player.w > WORLD_W - 8) {
            if (highSpeedWallHit) {
                player.x = WORLD_W - 8 - player.w;
                player.dashTimer = 0;
                if (player.wallKicksLeft > 0 && player.wallKickCd <= 0) {
                    player.wallKicksLeft--;
                    player.wallKickCd = 20;
                    player.vx = -Math.min(7.2, Math.abs(player.vx) * 0.65 + 1.2);
                    player.vy = Math.min(player.vy, -player.jumpPower * 0.74);
                    player.facing = -1;
                    player.isSlamming = false;
                    player.pose = 'wallflip';
                    player.flipAngle = Math.PI * 2;
                    player.flipDir = -1;
                    railFlash.right = 18;
                    screenShake = 5;
                    score += 1;
                    addStyle(22, 'wallflip', '⚡ WALL FLIP');
                    checkEvol();
                    if (typeof SoundFX !== 'undefined') SoundFX.playWallKick();
                    spawnExplosion(WORLD_W - 12, player.y + player.h / 2, '#00f5d4', player.z);
                    spawnFloatingText(WORLD_W - 48, player.y - 10, "⚡ WALL FLIP +1!", "#00f5d4", 1.05, player.z);
                } else {
                    player.vx = -Math.abs(player.vx) * 0.35;
                    railFlash.right = 8;
                }
            } else if (player.x > WORLD_W) {
                player.x = -player.w;
            }
        }

        player.rotZ = lerp(player.rotZ, clamp(player.vx * 0.042, -0.35, 0.35), 0.22 * GAME_SPEED);
        player.rotY = lerp(player.rotY, 0, 0.14 * GAME_SPEED);
        player.squash = lerp(player.squash, 1.0, 0.16 * GAME_SPEED);

        if (player.flipAngle > 0) {
            const spinSpeed = 0.18 * GAME_SPEED;
            player.rotX += spinSpeed;
            player.flipAngle -= spinSpeed;
            if (player.flipAngle <= 0) {
                player.rotX = 0;
                player.flipAngle = 0;
                if (!player.isSlamming) player.pose = 'glide';
            }
        } else {
            player.rotX = lerp(player.rotX, 0, 0.2 * GAME_SPEED);
            if (!player.isSlamming && player.dashTimer <= 0) {
                player.pose = player.vy < 0 ? 'glide' : 'normal';
            }
        }

        if (player.berserkTimer > 0 && Math.random() < 0.65) {
            spawnExhaust(player.x + player.w / 2, player.y + player.h, '#ff2e4c', player.z);
        }

        const neckX = player.x + player.w / 2;
        const neckY = player.y + player.h * 0.35;
        const neckZ = player.z;
        if (player.scarfPoints.length === 0) {
            for (let s = 0; s < 10; s++) player.scarfPoints.push({ x: neckX, y: neckY, z: neckZ });
        }
        player.scarfPoints[0] = { x: neckX, y: neckY, z: neckZ };
        for (let s = 1; s < player.scarfPoints.length; s++) {
            const prev = player.scarfPoints[s - 1];
            const cur = player.scarfPoints[s];
            const flutter = Math.sin(Date.now() * 0.015 + s * 0.8) * 1.4;
            cur.x = lerp(cur.x, prev.x - player.vx * 0.45 + flutter, 0.42 * GAME_SPEED);
            cur.y = lerp(cur.y, prev.y - player.vy * 0.28 + 2.2, 0.42 * GAME_SPEED);
            cur.z = lerp(cur.z, prev.z, 0.35 * GAME_SPEED);
        }

        if (player.y > cameraY + WORLD_H + 50) {
            if (isSoloMode || !conn || !conn.open) {
                if (player.hearts > 1) {
                    player.hearts--;
                    document.getElementById('heart-count').innerText = player.hearts;
                    player.y = cameraY + WORLD_H - 95;
                    player.vy = -player.jumpPower * 1.55;
                    player.isSlamming = false;
                    player.dashCooldown = 0;
                    player.wallKicksLeft = 1;
                    player.pose = 'tuck';
                    player.flipAngle = Math.PI * 2;
                    player.squash = 0.7;
                    screenShake = 10;
                    if (typeof SoundFX !== 'undefined') SoundFX.playBounce(0, true);
                    spawnExplosion(player.x + player.w / 2, cameraY + WORLD_H - 20, '#f72585', player.z);
                    showToast(`💔 CÒN ${player.hearts} MẠNG — BẬT CỨU NGUY!`, "#f72585");
                } else {
                    player.hearts = 0;
                    document.getElementById('heart-count').innerText = 0;
                    player.isDead = true;
                    player.micCount = 0;
                    document.getElementById('mic-counter').innerText = `🎤: 0/3`;
                    screenShake = 12;
                    if (typeof SoundFX !== 'undefined') SoundFX.playCrash();
                    spawnExplosion(player.x + player.w / 2, cameraY + WORLD_H - 10, '#f72585', player.z);
                }
            } else {
                player.isDead = true;
                player.micCount = 0;
                document.getElementById('mic-counter').innerText = `🎤: 0/3`;
                screenShake = 12;
                if (typeof SoundFX !== 'undefined') SoundFX.playCrash();
                spawnExplosion(player.x + player.w / 2, cameraY + WORLD_H - 10, '#f72585', player.z);
                sendPlayerStateNow();
            }
        }
    } else if (opponentData && !opponentData.isDead) {
        player.x = oppRender.x;
        player.y = oppRender.y;
        player.z = oppRender.z;
    }

    if (!player.isDead) {
        trailPoints.unshift({
            x: player.x + player.w / 2,
            y: player.y + player.h * 0.6,
            z: player.z
        });
        while (trailPoints.length > 22) trailPoints.pop();
    } else if (trailPoints.length > 0) {
        trailPoints.pop();
    }

    for (let i = shockwaves.length - 1; i >= 0; i--) {
        const sw = shockwaves[i];
        sw.r += 4.2 * GAME_SPEED;
        sw.life -= 0.06 * GAME_SPEED;
        if (sw.life <= 0) shockwaves.splice(i, 1);
    }

    for (let i = particles.length - 1; i >= 0; i--) {
        const pt = particles[i];
        pt.x += pt.vx * GAME_SPEED;
        pt.y += pt.vy * GAME_SPEED;
        if (pt.kind === 'debris') {
            pt.vy += 0.2 * GAME_SPEED;
        } else if (pt.kind === 'dust') {
            pt.vx *= 0.94;
            pt.vy -= 0.03 * GAME_SPEED;
            pt.size += 0.08 * GAME_SPEED;
        }
        pt.life -= 0.025 * GAME_SPEED;
        if (pt.life <= 0) particles.splice(i, 1);
    }

    for (let i = floatingTexts.length - 1; i >= 0; i--) {
        const ft = floatingTexts[i];
        ft.y += ft.vy * GAME_SPEED;
        ft.vy *= 0.95;
        ft.life -= 0.024 * GAME_SPEED;
        if (ft.life <= 0) floatingTexts.splice(i, 1);
    }

    networkTimer++;
    if (conn && conn.open && networkTimer >= 3) {
        networkTimer = 0;
        sendPlayerStateNow();
    }

    const activeBottom = cameraY + WORLD_H + 80;
    for (let i = 0; i < platforms.length; i++) {
        const p = platforms[i];
        if (p.broken) continue;

        if (Math.abs(p.recoilY) > 0.02 || Math.abs(p.recoilVel) > 0.02) {
            p.recoilVel += -0.38 * p.recoilY;
            p.recoilVel *= 0.72;
            p.recoilY += p.recoilVel;
        } else {
            p.recoilY = 0;
            p.recoilVel = 0;
        }

        if (p.dx !== 0) {
            const currentDx = slowTime > 0 ? p.dx * 0.2 : p.dx;
            p.x += currentDx * GAME_SPEED;
            const mPad = p.z < 0 ? 34 : 14;
            if (p.x < mPad) { p.x = mPad; p.dx *= -1; }
            if (p.x + p.w > WORLD_W - mPad) { p.x = WORLD_W - mPad - p.w; p.dx *= -1; }
        }

        if (p.y > activeBottom || p.y < cameraY - 120) continue;

        if (!player.isDead && player.vy > 0 && !player.webTarget && !player.rocketFlying) {
            const zMatch = Math.abs(player.z - p.z) <= p.zDepth + 16;
            if (!zMatch) continue;

            const prevBottom = player.y + player.h - player.vy * GAME_SPEED;
            const currBottom = player.y + player.h;
            if (currBottom >= p.y && prevBottom <= p.y + p.h + 6) {
                if (player.x + player.w > p.x - 4 && player.x < p.x + p.w + 4) {
                    const wasSlamming = player.isSlamming;
                    player.isSlamming = false;
                    player.wallKicksLeft = 1;

                    p.recoilVel = Math.min(5.2, player.vy * 0.38);
                    player.squash = wasSlamming ? 0.58 : 0.68;

                    spawnSparkBurst(
                        player.x + player.w / 2,
                        p.y,
                        p.z,
                        currentTheme.topColor,
                        currentTheme.accentColor
                    );
                    if (wasSlamming) {
                        spawnShockwave(player.x + player.w / 2, p.y, p.z, '#ff9f1c');
                    }

                    p.hp--;
                    if (p.hp <= 0) {
                        p.broken = true;
                        spawnDebris(p);
                        if (typeof SoundFX !== 'undefined') SoundFX.playBreak();
                    }

                    let hasInteracted = false;
                    const newFace = FACE_EMOJIS[Math.floor(Math.random() * FACE_EMOJIS.length)];

                    if (p.hasMic) {
                        p.hasMic = false;
                        player.micCount++;
                        hasInteracted = true;
                        document.getElementById('mic-counter').innerText = `🎤: ${player.micCount}/3`;
                        triggerUIEffect('mic-counter');
                        if (player.micCount >= 3) {
                            player.micCount = 0;
                            document.getElementById('mic-counter').innerText = `🎤: 0/3`;
                            micTimeRemaining = 140;
                            if (typeof SoundFX !== 'undefined') SoundFX.playPowerup('mic');
                            showToast("🎤 THỔI MẠNH ĐỂ BAY JETPACK!", "#ff0055");
                        } else {
                            if (typeof SoundFX !== 'undefined') SoundFX.playPowerup('mic');
                            showToast("🎤 NHẶT MIC (" + player.micCount + "/3)", "#ff0055");
                        }
                    }

                    if (p.hasRocket) {
                        p.hasRocket = false;
                        player.rocketCount++;
                        hasInteracted = true;
                        document.getElementById('rocket-count').innerText = player.rocketCount;
                        spawnExplosion(p.x + p.w / 2, p.y - 12, '#ff5500', p.z);
                        triggerUIEffect('rocket-counter');
                        if (typeof SoundFX !== 'undefined') SoundFX.playPowerup('rocket');
                        if (player.rocketCount >= 6) {
                            player.rocketCount = 0;
                            document.getElementById('rocket-count').innerText = 0;
                            player.rocketFlying = true;
                            player.rocketStepsLeft = 65;
                            screenShake = 6;
                            showToast("🚀 SIÊU TÊN LỬA KHỞI ĐỘNG!", "#ff5500");
                        } else {
                            showToast(`🚀 THU TÊN LỬA (${player.rocketCount}/6)`, "#ff5500");
                        }
                    }

                    if (p.hasSword) {
                        p.hasSword = false;
                        player.berserkTimer = 300;
                        lastDisplayedSwordSec = -1;
                        hasInteracted = true;
                        spawnExplosion(p.x + p.w / 2, p.y - 12, '#e74c3c', p.z);
                        triggerUIEffect('sword-counter');
                        if (typeof SoundFX !== 'undefined') SoundFX.playPowerup('sword');
                        showToast(
                            isSoloMode ? "⚔️ OVERDRIVE! (+1 ĐIỂM MỖI CÚ NHẢY)" : "⚔️ CHẾ ĐỘ CUỒNG SÁT!",
                            "#e74c3c"
                        );
                    }

                    if (p.hasRevive) {
                        p.hasRevive = false;
                        hasInteracted = true;
                        triggerUIEffect('heart-display');
                        if (typeof SoundFX !== 'undefined') SoundFX.playPowerup('heart');
                        if (isSoloMode || !conn || !conn.open) {
                            if (player.hearts < 4) {
                                player.heartAccumulator++;
                                if (player.heartAccumulator >= 2) {
                                    player.heartAccumulator = 0;
                                    player.hearts++;
                                    document.getElementById('heart-count').innerText = player.hearts;
                                    showToast(`💖 +1 MẠNG (${player.hearts}/4)!`, "#f72585");
                                } else {
                                    showToast("💖 MẢNH TIM (1/2)", "#f72585");
                                }
                                spawnExplosion(p.x + p.w / 2, p.y - 12, '#f72585', p.z);
                            } else {
                                score += 2;
                                checkEvol();
                                showToast("💖 ĐẦY MÁU (+2 ĐIỂM)!", "#f72585");
                            }
                        } else {
                            if (opponentData && opponentData.isDead) {
                                conn.send({ type: 'revive' });
                                showToast("💖 ĐÃ CỨU ĐỒNG ĐỘI!", "#ff9f1c");
                            } else {
                                showToast("💖 NHẶT ĐƯỢC TIM!", "#f72585");
                            }
                            spawnExplosion(p.x + p.w / 2, p.y - 12, '#f72585', p.z);
                        }
                    }

                    if (p.hasShrink) {
                        p.hasShrink = false;
                        hasInteracted = true;
                        player.shrinkBonus = Math.min(12, player.shrinkBonus + 3);
                        player.jumpBonus = Math.min(4.5, player.jumpBonus + 1.1);
                        checkEvol();
                        if (typeof SoundFX !== 'undefined') SoundFX.playPowerup('shrink');
                        spawnExplosion(p.x + p.w / 2, p.y - 12, '#00f0ff', p.z);
                        showToast("⚡ THU NHỎ & TĂNG NHẢY!", "#00f0ff");
                    }

                    if (p.hasSnow) {
                        p.hasSnow = false;
                        slowTime = 300;
                        hasInteracted = true;
                        if (typeof SoundFX !== 'undefined') SoundFX.playPowerup('snow');
                        showToast("❄️ ĐÓNG BĂNG KHÔNG GIAN!", "#80d0ff");
                        if (conn && conn.open) conn.send({ type: 'slow' });
                    }

                    if (p.hasWeb) {
                        p.hasWeb = false;
                        hasInteracted = true;
                        let targetIdx = Math.min(i + 8, platforms.length - 1);
                        while (targetIdx > i && platforms[targetIdx].broken) targetIdx--;
                        if (targetIdx > i) {
                            player.webTarget = platforms[targetIdx];
                            for (let j = i; j <= targetIdx; j++) {
                                if (!platforms[j].visited) {
                                    platforms[j].visited = true;
                                    score += (useGyro ? 2 : 1);
                                }
                            }
                            checkEvol();
                        }
                        if (typeof SoundFX !== 'undefined') SoundFX.playPowerup('web');
                        showToast("🕸️ MÓC TƠ SIÊU TỐC!", "#fff");
                    }

                    if (hasInteracted) {
                        player.currentEmoji = newFace;
                    }

                    if (!player.webTarget && !player.rocketFlying) {
                        const isBoostPad = p.type === 'boost';
                        const isKicker = p.type === 'kicker_left' || p.type === 'kicker_right';
                        let mult = isBoostPad ? 1.62 : (isKicker ? 1.24 : 1.0);
                        if (wasSlamming) mult *= 1.35;

                        player.vy = -player.jumpPower * mult;
                        player.flipAngle = isBoostPad ? Math.PI * 4 : Math.PI * 2;
                        player.pose = 'tuck';

                        if (isKicker) {
                            const kDir = p.type === 'kicker_right' ? 1 : -1;
                            player.vx = kDir * 11.8;
                            player.facing = kDir;
                            player.flipDir = kDir;
                            player.dashCooldown = 0;
                            screenShake = 5;
                            addStyle(20, 'kicker', '↗️ KICKER FLIP');
                        } else if (isBoostPad) {
                            player.flipDir = player.vx >= 0 ? 1 : -1;
                            addStyle(24, 'boost', '✨ 720° TWIST');
                        } else if (wasSlamming) {
                            addStyle(25, 'slam', '💥 METEOR SLAM');
                        } else {
                            player.flipDir = player.vx >= 0 ? 1 : -1;
                            addStyle(8, 'bounce', 'JUMP');
                        }

                        if (!p.visited) {
                            p.visited = true;
                            if (p.id !== lastLandedPlatformId) {
                                combo++;
                                if (combo > maxCombo) maxCombo = combo;
                            }
                            let gained = useGyro ? 2 : 1;
                            if (isBoostPad) gained += 2;
                            else if (isKicker) gained += 1;
                            if (wasSlamming) gained += 1;
                            if (combo >= 5) gained += 1;
                            if (styleRank === 'S' || styleRank === 'SS') gained += 1;
                            else if (styleRank === 'SSS') gained += 2;
                            if (isSoloMode && player.berserkTimer > 0) gained += 1;

                            score += gained;
                            checkEvol();

                            // Clean uncluttered popups: only show for stunts, combos >= 3, boost, kicker, slam
                            if (isBoostPad || isKicker || wasSlamming || combo >= 3) {
                                const popupColor = isBoostPad ? '#fee440' : (isKicker ? '#00f5d4' : (wasSlamming ? '#ff9f1c' : '#ff9f1c'));
                                let label = `+${gained} 🔥x${combo}`;
                                if (isBoostPad) label = `✨ 720° +${gained}`;
                                else if (isKicker) label = `${p.type === 'kicker_right' ? '↗️' : '↖️'} KICKER +${gained}`;
                                else if (wasSlamming) label = `💥 SLAM +${gained}`;
                                spawnFloatingText(player.x + player.w / 2, p.y - 16, label, popupColor, (isBoostPad || wasSlamming) ? 1.2 : 1.05, p.z);
                            }
                        } else if (p.id === lastLandedPlatformId) {
                            combo = 0;
                            updateComboUI();
                        }

                        lastLandedPlatformId = p.id;
                        if (isBoostPad || wasSlamming) {
                            screenShake = Math.max(screenShake, 7);
                            spawnExplosion(p.x + p.w / 2, p.y, isBoostPad ? '#fee440' : '#ff9f1c', p.z);
                        }
                        if (typeof SoundFX !== 'undefined') SoundFX.playBounce(combo, isBoostPad || isKicker);
                    }
                    break;
                }
            }
        }
    }

    for (let i = 0; i < checkpoints.length; i++) {
        const cp = checkpoints[i];
        if (!cp.passed && !player.isDead && player.y <= cp.y) {
            cp.passed = true;
            score += 5;
            addStyle(30, 'portal', '🌀 PORTAL');
            checkEvol();
            if (typeof SoundFX !== 'undefined') SoundFX.playStageUp();
            spawnFloatingText(WORLD_W / 2, cp.y - 18, `🌀 ${cp.label} +5!`, "#fee440", 1.22, 0);
        }
    }

    const focusX = (player.isDead && opponentData && !opponentData.isDead) ? oppRender.x : player.x;
    const focusY = (player.isDead && opponentData && !opponentData.isDead) ? oppRender.y : player.y;
    const focusZ = (player.isDead && opponentData && !opponentData.isDead) ? oppRender.z : player.z;

    const targetCamY = focusY - WORLD_H * 0.46;
    if (targetCamY < cameraY) {
        cameraY = lerp(cameraY, targetCamY, 0.22 * GAME_SPEED);
    }
    camX = lerp(camX, (focusX + player.w / 2 - WORLD_W * 0.5) * 0.14, 0.12 * GAME_SPEED);
    camZ = lerp(camZ, focusZ * 0.28, 0.12 * GAME_SPEED);
    camBank = lerp(camBank, clamp(player.vx * 0.0035, -0.035, 0.035), 0.12 * GAME_SPEED);

    generatePlatformsUpTo(cameraY - WORLD_H * 1.5);
    const pruneThreshold = Math.max(cameraY, opponentData ? opponentData.y : cameraY) + WORLD_H + 550;
    while (platforms.length > 0 && platforms[0].y > pruneThreshold) {
        platforms.shift();
    }
    while (checkpoints.length > 0 && checkpoints[0].y > pruneThreshold) {
        checkpoints.shift();
    }

    updateWeatherParticles();
    updateNPCs();
}
