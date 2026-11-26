// Interactive 3D Acrobatic NPC Ecosystem (Low-Clutter Pacing)
const RIVAL_EMOJIS = ["🦊", "🤖", "😈", "🤠", "🔥"];
const RIVAL_COLORS = ["#ff4d6d", "#f7b801", "#9b5de5"];
const RIVAL_STYLES = ["neo", "shinobi", "bboy"];
const POD_CARGO = ["rocket", "heart", "shrink", "web", "snow"];

function initNPCs(seed) {
    npcRng = LCG((seed || 12345) + 7777);
    npcs = [];
    highestNpcY = WORLD_H - 420;
    nextNpcId = 1;
    spawnNPCsUpTo(-WORLD_H * 2);
}

function spawnNPCsUpTo(targetY) {
    if (!npcRng) return;
    while (highestNpcY > targetY) {
        // Low-clutter spacing: 560-860 world units so only 1-2 clean 3D NPCs appear at once
        const spacing = 560 + npcRng() * 300;
        const ny = highestNpcY - spacing;
        const roll = npcRng();
        const id = nextNpcId++;
        const laneZ = DEPTH_LANES[Math.floor(npcRng() * DEPTH_LANES.length)];
        const pad = laneZ < 0 ? 45 : 25;

        if (roll < 0.28) {
            const dir = npcRng() > 0.5 ? 1 : -1;
            npcs.push({
                id,
                kind: 'rival',
                x: pad + npcRng() * (WORLD_W - pad * 2 - 34),
                y: ny,
                z: laneZ,
                w: 30,
                h: 36,
                vx: dir * (1.7 + npcRng() * 1.4),
                vy: -8.5,
                acrobatId: RIVAL_STYLES[Math.floor(npcRng() * RIVAL_STYLES.length)],
                color: RIVAL_COLORS[Math.floor(npcRng() * RIVAL_COLORS.length)],
                emoji: RIVAL_EMOJIS[Math.floor(npcRng() * RIVAL_EMOJIS.length)],
                rotX: 0,
                rotY: 0,
                rotZ: 0,
                pose: 'tuck',
                stunTimer: 0,
                hitCooldown: 0
            });
        } else if (roll < 0.56) {
            npcs.push({
                id,
                kind: 'ring',
                x: 65 + npcRng() * (WORLD_W - 130),
                y: ny,
                z: laneZ,
                r: 26,
                rot: npcRng() * Math.PI,
                collected: false
            });
        } else if (roll < 0.74) {
            const dir = npcRng() > 0.5 ? 1 : -1;
            npcs.push({
                id,
                kind: 'drone',
                x: 50 + npcRng() * (WORLD_W - 160),
                y: ny,
                z: laneZ,
                w: 56,
                h: 22,
                vx: dir * (1.45 + npcRng() * 0.75),
                phase: npcRng() * Math.PI * 2,
                beamBonusGiven: false,
                bounceCooldown: 0
            });
        } else if (roll < 0.88) {
            npcs.push({
                id,
                kind: 'vortex',
                baseX: 60 + npcRng() * (WORLD_W - 160),
                x: 60,
                y: ny,
                z: laneZ,
                w: 44,
                h: 74,
                phase: npcRng() * Math.PI * 2,
                liftCooldown: 0
            });
        } else {
            npcs.push({
                id,
                kind: 'pod',
                x: 55 + npcRng() * (WORLD_W - 110),
                y: ny,
                z: laneZ,
                vx: (npcRng() > 0.5 ? 1 : -1) * 1.1,
                r: 16,
                rot: 0,
                cargoType: POD_CARGO[Math.floor(npcRng() * POD_CARGO.length)],
                collected: false
            });
        }

        highestNpcY = ny;
    }
}

function grantPodSupply(cargoType, x, y, z) {
    if (!player) return;
    if (cargoType === 'rocket') {
        player.rocketCount++;
        document.getElementById('rocket-count').innerText = player.rocketCount;
        triggerUIEffect('rocket-counter');
        if (player.rocketCount >= 6) {
            player.rocketCount = 0;
            document.getElementById('rocket-count').innerText = 0;
            player.rocketFlying = true;
            player.rocketStepsLeft = 65;
        }
    } else if (cargoType === 'heart' && isSoloMode) {
        if (player.hearts < 4) {
            player.hearts++;
            document.getElementById('heart-count').innerText = player.hearts;
            triggerUIEffect('heart-display');
        } else {
            score += 5;
        }
    } else if (cargoType === 'shrink') {
        player.shrinkBonus = Math.min(12, player.shrinkBonus + 3);
        player.jumpBonus = Math.min(4.5, player.jumpBonus + 0.9);
    } else if (cargoType === 'snow') {
        slowTime = 240;
    } else {
        score += 5;
    }
    player.dashCooldown = 0;
    addStyle(24, 'pod', '🎁 SUPPLY POD');
    checkEvol();
    if (typeof SoundFX !== 'undefined') SoundFX.playPowerup('heart');
    spawnExplosion(x, y, '#2ecc71', z);
    spawnFloatingText(x, y - 16, "🎁 SUPPLY POD! +DASH", "#2ecc71", 1.15, z);
}

function updateNPCs() {
    spawnNPCsUpTo(cameraY - WORLD_H * 1.4);

    const pruneY = cameraY + WORLD_H + 450;
    while (npcs.length > 0 && npcs[0].y > pruneY) {
        npcs.shift();
    }

    const activeTop = cameraY - 140;
    const activeBottom = cameraY + WORLD_H + 100;

    for (let i = 0; i < npcs.length; i++) {
        const n = npcs[i];
        if (n.hitCooldown > 0) n.hitCooldown--;
        if (n.bounceCooldown > 0) n.bounceCooldown--;
        if (n.liftCooldown > 0) n.liftCooldown--;

        if (n.kind === 'rival') {
            if (n.stunTimer > 0) n.stunTimer--;
            n.vy += gravity * 0.92 * GAME_SPEED;
            n.x += n.vx * GAME_SPEED;
            n.y += n.vy * GAME_SPEED;
            n.rotX += (n.vy < 0 ? 0.14 : 0.04) * GAME_SPEED;
            n.rotZ = clamp(n.vx * 0.06, -0.3, 0.3);

            const rPad = n.z < 0 ? 34 : 18;
            if (n.x < rPad) { n.x = rPad; n.vx = Math.abs(n.vx); }
            if (n.x + n.w > WORLD_W - rPad) { n.x = WORLD_W - rPad - n.w; n.vx = -Math.abs(n.vx); }

            if (n.vy > 0 && n.stunTimer === 0 && n.y >= activeTop && n.y <= activeBottom) {
                const prevBottom = n.y + n.h - n.vy * GAME_SPEED;
                const currBottom = n.y + n.h;
                for (let j = 0; j < platforms.length; j++) {
                    const p = platforms[j];
                    if (p.broken || Math.abs(p.y - n.y) > 90 || Math.abs(p.z - n.z) > p.zDepth + 14) continue;
                    if (currBottom >= p.y && prevBottom <= p.y + p.h + 4) {
                        if (n.x + n.w > p.x && n.x < p.x + p.w) {
                            n.vy = -10.6;
                            n.rotX = 0;
                            p.recoilVel = Math.max(p.recoilVel, 2.0);
                            break;
                        }
                    }
                }
            }
            if (n.y > cameraY + WORLD_H - 30 && n.stunTimer === 0 && n.vy > 0) {
                n.vy = -11.5;
            }
        } else if (n.kind === 'ring') {
            n.rot += 0.05 * GAME_SPEED;
        } else if (n.kind === 'drone') {
            n.x += n.vx * GAME_SPEED;
            n.phase += 0.05 * GAME_SPEED;
            if (n.x < 28) { n.x = 28; n.vx = Math.abs(n.vx); }
            if (n.x + n.w > WORLD_W - 28) { n.x = WORLD_W - 28 - n.w; n.vx = -Math.abs(n.vx); }
        } else if (n.kind === 'vortex') {
            n.phase += 0.12 * GAME_SPEED;
            n.x = clamp(n.baseX + Math.sin(n.phase * 0.5) * 32, 24, WORLD_W - n.w - 24);
        } else if (n.kind === 'pod') {
            n.x += n.vx * GAME_SPEED;
            n.rot += 0.06 * GAME_SPEED;
            if (n.x < 28) { n.x = 28; n.vx = Math.abs(n.vx); }
            if (n.x + n.r > WORLD_W - 28) { n.x = WORLD_W - 28 - n.r; n.vx = -Math.abs(n.vx); }
        }

        if (!player || player.isDead || n.y < activeTop || n.y > activeBottom) continue;

        const px = player.x + player.w / 2;
        const py = player.y + player.h / 2;
        const zClose = Math.abs(player.z - n.z) < 62;

        if (n.kind === 'rival' && n.hitCooldown === 0 && zClose) {
            const overlaps =
                player.x < n.x + n.w &&
                player.x + player.w > n.x &&
                player.y < n.y + n.h &&
                player.y + player.h > n.y;

            if (overlaps) {
                n.hitCooldown = 18;
                if (player.vy > 0 && (player.y + player.h - player.vy * GAME_SPEED <= n.y + n.h * 0.68 || player.isSlamming)) {
                    player.vy = -player.jumpPower * 1.42;
                    player.isSlamming = false;
                    player.dashCooldown = 0;
                    player.wallKicksLeft = 1;
                    player.pose = 'tuck';
                    player.rotX = Math.PI * 2;
                    n.stunTimer = 50;
                    n.vy = 4;
                    combo++;
                    if (combo > maxCombo) maxCombo = combo;
                    score += 5;
                    addStyle(32, 'vault', '🏆 HEAD VAULT');
                    checkEvol();
                    screenShake = 7;
                    if (typeof SoundFX !== 'undefined') SoundFX.playOvertake();
                    spawnExplosion(n.x + n.w / 2, n.y, '#fee440', n.z);
                    spawnFloatingText(px, player.y - 12, "🏆 HEAD VAULT +5!", "#fee440", 1.18, player.z);
                } else if (player.dashTimer > 0) {
                    n.vx = (player.facing || 1) * 9.5;
                    n.stunTimer = 60;
                    n.vy = -4;
                    combo++;
                    if (combo > maxCombo) maxCombo = combo;
                    score += 4;
                    addStyle(28, 'stylepass', '🌀 STYLE PASS');
                    checkEvol();
                    screenShake = 6;
                    if (typeof SoundFX !== 'undefined') SoundFX.playOvertake();
                    spawnExplosion(n.x + n.w / 2, n.y + n.h / 2, '#00f5d4', n.z);
                    spawnFloatingText(px, player.y - 12, "🌀 STYLE PASS +4!", "#00f5d4", 1.15, player.z);
                } else {
                    const pushDir = px < n.x + n.w / 2 ? -1 : 1;
                    player.vx = pushDir * 6.0;
                    n.vx = -pushDir * 4.5;
                    player.vy = Math.min(player.vy, -6.5);
                    if (typeof SoundFX !== 'undefined') SoundFX.playBounce(0, false);
                    spawnSparkBurst(px, py, player.z, '#ff4d6d', '#fff');
                }
            }
        } else if (n.kind === 'ring' && !n.collected && zClose) {
            if (Math.hypot(px - n.x, py - n.y) < n.r + 16) {
                n.collected = true;
                player.vy = Math.min(player.vy, -player.jumpPower * 1.25);
                player.dashCooldown = 0;
                player.wallKicksLeft = 1;
                player.isSlamming = false;
                player.pose = 'corkscrew';
                player.rotY = Math.PI * 2;
                combo++;
                if (combo > maxCombo) maxCombo = combo;
                score += 5;
                addStyle(35, 'ring', '⭕ SKY RING');
                checkEvol();
                if (typeof SoundFX !== 'undefined') SoundFX.playRing();
                spawnExplosion(n.x, n.y, '#fee440', n.z);
                spawnFloatingText(n.x, n.y - 16, "⭕ RING BOOST +5!", "#fee440", 1.2, n.z);
            }
        } else if (n.kind === 'drone' && zClose) {
            const cx = n.x + n.w / 2;
            if (!n.beamBonusGiven) {
                const inBeamY = py > n.y + n.h && py < n.y + n.h + 125;
                const halfBeamW = lerp(12, 44, clamp((py - (n.y + n.h)) / 125, 0, 1));
                if (inBeamY && Math.abs(px - cx) < halfBeamW) {
                    n.beamBonusGiven = true;
                    score += 3;
                    addStyle(20, 'spotlight', '✨ SPOTLIGHT');
                    checkEvol();
                    if (typeof SoundFX !== 'undefined') SoundFX.playCameraFlash();
                    spawnFloatingText(px, py - 18, "✨ SPOTLIGHT +3!", "#ffffff", 1.08, n.z);
                }
            }
            if (n.bounceCooldown === 0 && player.vy > 0) {
                if (player.x + player.w > n.x && player.x < n.x + n.w &&
                    player.y + player.h >= n.y - 4 && player.y + player.h - player.vy * GAME_SPEED <= n.y + n.h) {
                    n.bounceCooldown = 35;
                    player.vy = -player.jumpPower * 1.38;
                    player.isSlamming = false;
                    player.dashCooldown = 0;
                    player.wallKicksLeft = 1;
                    player.pose = 'tuck';
                    player.rotX = Math.PI * 2;
                    score += 4;
                    combo++;
                    if (combo > maxCombo) maxCombo = combo;
                    addStyle(26, 'drone', '🛸 DOME BOUNCE');
                    checkEvol();
                    if (typeof SoundFX !== 'undefined') SoundFX.playBounce(combo, true);
                    spawnExplosion(cx, n.y, '#00f5d4', n.z);
                    spawnFloatingText(cx, n.y - 16, "🛸 DOME BOUNCE +4!", "#00f5d4", 1.12, n.z);
                }
            }
        } else if (n.kind === 'vortex' && zClose) {
            if (player.x + player.w > n.x && player.x < n.x + n.w &&
                player.y + player.h > n.y && player.y < n.y + n.h) {
                player.vy = Math.min(player.vy - 1.95, -12.0);
                player.vx += Math.sin(n.phase * 1.5) * 0.85;
                player.isSlamming = false;
                player.dashCooldown = 0;
                player.rotY += 0.3;
                if (n.liftCooldown === 0) {
                    n.liftCooldown = 28;
                    addStyle(20, 'vortex', '🌪️ SKY THERMAL');
                    if (typeof SoundFX !== 'undefined') SoundFX.playVortex();
                    spawnFloatingText(px, py - 18, "🌪️ SKY THERMAL!", currentTheme.accentColor, 1.08, n.z);
                }
            }
        } else if (n.kind === 'pod' && !n.collected && zClose) {
            if (Math.hypot(px - n.x, py - n.y) < n.r + 18) {
                n.collected = true;
                grantPodSupply(n.cargoType, n.x, n.y, n.z);
            }
        }
    }
}

function drawDepthTagOnNPC(sx, sy, s, n) {
    if (!player) return;
    const label = n.z > player.z ? '▲ SÂU' : '▼ GẦN';
    const col = n.z > player.z ? '#c77dff' : '#ff5e7e';
    ctx.save();
    ctx.font = `bold ${Math.max(8, Math.round(8.5 * s))}px 'Orbitron', sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(10, 8, 22, 0.85)';
    ctx.fillRect(sx - 20 * s, sy - 6 * s, 40 * s, 12 * s);
    ctx.fillStyle = col;
    ctx.fillText(label, sx, sy);
    ctx.restore();
}

function drawSingleNPC3D(n) {
    const sameLane = !player || Math.abs(player.z - n.z) < 62;
    if (sameLane) return;

    if (n.kind === 'ring' && !n.collected) {
        const pr = project3D(n.x, n.y, n.z);
        drawDepthTagOnNPC(pr.x, pr.y - 22 * pr.s, pr.s, n);
    } else if (n.kind === 'pod' && !n.collected) {
        const pr = project3D(n.x, n.y, n.z);
        drawDepthTagOnNPC(pr.x, pr.y - 20 * pr.s, pr.s, n);
    }
}
