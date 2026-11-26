function getPlayerColor(stage, acrobatId = 'neo') {
    const spec = getAcrobatSpec(acrobatId);
    if (stage <= 0) return spec.primary;
    if (stage === 1) return '#38ef7d';
    if (stage === 2) return '#fee440';
    return `hsl(${Math.floor(Date.now() / 12) % 360}, 100%, 60%)`;
}

function updateBlendedTheme() {
    const target = STAGES[currentStageIndex] || STAGES[0];
    currentTheme.skyTop = lerpColor(currentTheme.skyTop.startsWith('#') ? currentTheme.skyTop : target.skyTop, target.skyTop, 0.06);
    currentTheme.skyMid = lerpColor(currentTheme.skyMid.startsWith('#') ? currentTheme.skyMid : target.skyMid, target.skyMid, 0.06);
    currentTheme.skyBottom = lerpColor(currentTheme.skyBottom.startsWith('#') ? currentTheme.skyBottom : target.skyBottom, target.skyBottom, 0.06);
    currentTheme.topColor = target.topColor;
    currentTheme.frontColor = target.frontColor;
    currentTheme.sideColor = target.sideColor;
    currentTheme.accentColor = target.accentColor;
    currentTheme.gridColor = target.gridColor;
    currentTheme.mountainFar = target.mountainFar;
    currentTheme.mountainNear = target.mountainNear;
    currentTheme.sunTop = target.sunTop;
    currentTheme.sunBottom = target.sunBottom;
    currentTheme.theme = target.theme;
}

function drawRadar() {
    if (!opponentData || opponentData.isDead) return;
    const pr = project3D(oppRender.x + oppRender.w / 2, oppRender.y + oppRender.h / 2, oppRender.z || 0);
    const s = viewport.scale;
    const oppScreenX = clamp(pr.x, 30 * s, viewport.viewW - 30 * s);

    if (pr.y < 10 || pr.y > viewport.viewH - 10) {
        ctx.save();
        ctx.fillStyle = '#ff9f1c';
        ctx.font = `bold ${Math.max(10, Math.round(11 * s))}px 'Chakra Petch', sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        const nameDisplay = String(opponentData.name || "ĐỒNG ĐỘI").slice(0, 12);

        ctx.beginPath();
        if (pr.y < 10) {
            ctx.moveTo(oppScreenX, 16);
            ctx.lineTo(oppScreenX - 10 * s, 32);
            ctx.lineTo(oppScreenX + 10 * s, 32);
            ctx.fill();
            ctx.fillText(nameDisplay, oppScreenX, 44);
        } else {
            ctx.moveTo(oppScreenX, viewport.viewH - 16);
            ctx.lineTo(oppScreenX - 10 * s, viewport.viewH - 32);
            ctx.lineTo(oppScreenX + 10 * s, viewport.viewH - 32);
            ctx.fill();
            ctx.fillText(nameDisplay, oppScreenX, viewport.viewH - 44);
        }
        ctx.restore();
    }
}

function drawSpeedLines() {
    if (!player || player.isDead) return;
    if (!player.rocketFlying && player.vy > -13.5 && micLevel < 0.45 && player.dashTimer <= 0) return;

    ctx.save();
    const vw = viewport.viewW;
    const vh = viewport.viewH;
    ctx.strokeStyle = player.rocketFlying ? 'rgba(255, 180, 0, 0.25)' : 'rgba(0, 245, 212, 0.22)';
    ctx.lineWidth = 2;

    for (let i = 0; i < 8; i++) {
        const sideX = i % 2 === 0
            ? (18 + i * 16)
            : (vw - 18 - i * 16);
        const y0 = ((Date.now() * 0.9 + i * 130) % (vh + 120)) - 100;
        ctx.beginPath();
        ctx.moveTo(sideX, y0);
        ctx.lineTo(sideX, y0 + 55);
        ctx.stroke();
    }
    ctx.restore();
}

function drawPlatformOverlays() {
    const activeTop = cameraY - 120;
    const activeBottom = cameraY + WORLD_H + 80;

    for (let i = 0; i < platforms.length; i++) {
        const p = platforms[i];
        if (p.broken || p.y > activeBottom || p.y < activeTop) continue;

        const canLandNow = !player || Math.abs(player.z - p.z) <= p.zDepth + 16;
        const pr = project3D(p.x + p.w * 0.5, p.y + (p.recoilY || 0) - 18, p.z);
        const s = pr.s;

        // Clean directional depth tag only on nearby off-lane platforms
        if (!canLandNow && player && Math.abs(p.y - player.y) < 340) {
            const arrowLabel = p.z > player.z ? '▲ SÂU' : '▼ GẦN';
            const arrowColor = p.z > player.z ? '#c77dff' : '#ff5e7e';
            ctx.save();
            ctx.globalAlpha = 0.9;
            ctx.fillStyle = 'rgba(10, 8, 22, 0.82)';
            ctx.fillRect(pr.x - 21 * s, pr.y + 8 * s, 42 * s, 13 * s);
            ctx.fillStyle = arrowColor;
            ctx.font = `bold ${Math.max(8, Math.round(9 * s))}px 'Orbitron', sans-serif`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(arrowLabel, pr.x, pr.y + 14.5 * s);
            ctx.restore();
        }

        // Crisp Power-up Icon floating above 3D orb
        let icon = null;
        if (p.hasMic) icon = "🎤";
        else if (p.hasRocket) icon = "🚀";
        else if (p.hasSword) icon = "⚔️";
        else if (p.hasRevive) icon = "💖";
        else if (p.hasSnow) icon = "❄️";
        else if (p.hasWeb) icon = "🕸️";
        else if (p.hasShrink) icon = "⚡";

        if (icon) {
            const bounce = Math.sin(Date.now() / 190 + p.id) * 3 * s;
            ctx.save();
            ctx.globalAlpha = canLandNow ? 1 : 0.65;
            ctx.font = `${Math.round(18 * s)}px Arial`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(icon, pr.x, pr.y - 12 * s + bounce);
            ctx.restore();
        }
    }
}

function draw2DFallback() {
    const st = STAGES[currentStageIndex] || STAGES[0];
    const grad = ctx.createLinearGradient(0, 0, 0, viewport.viewH);
    grad.addColorStop(0, st.skyTop);
    grad.addColorStop(1, st.skyBottom);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, viewport.viewW, viewport.viewH);

    for (let i = 0; i < platforms.length; i++) {
        const p = platforms[i];
        if (p.broken || p.y > cameraY + WORLD_H + 60 || p.y < cameraY - 80) continue;
        const pr = project3D(p.x + p.w * 0.5, p.y, p.z);
        const sw = p.w * pr.s;
        const sh = p.h * pr.s;
        ctx.fillStyle = p.visited ? '#475569' : st.topColor;
        ctx.fillRect(pr.x - sw * 0.5, pr.y, sw, sh);
    }

    if (player && !player.isDead) {
        const pp = project3D(player.x + player.w * 0.5, player.y + player.h * 0.5, player.z);
        ctx.fillStyle = getPlayerColor(player.colorStage, player.acrobatId);
        ctx.fillRect(pp.x - 14 * pp.s, pp.y - 18 * pp.s, 28 * pp.s, 36 * pp.s);
    }
}

function draw() {
    updateBlendedTheme();
    ctx.setTransform(viewport.dpr, 0, 0, viewport.dpr, 0, 0);
    ctx.clearRect(0, 0, viewport.viewW, viewport.viewH);

    const webglActive = typeof Renderer3D !== 'undefined' && Renderer3D.isReady();
    if (webglActive) {
        Renderer3D.renderGame();
    } else {
        draw2DFallback();
    }

    if (slowTime > 0) {
        ctx.fillStyle = "rgba(0, 200, 255, 0.08)";
        ctx.fillRect(0, 0, viewport.viewW, viewport.viewH);
    }
    if (micTimeRemaining > 0) {
        ctx.fillStyle = "rgba(255, 0, 85, 0.08)";
        ctx.fillRect(0, 0, viewport.viewW, viewport.viewH);
    }

    drawSpeedLines();
    drawPlatformOverlays();

    // Off-lane directional tags for nearby Rings & Supply Pods
    const activeTop = cameraY - 120;
    const activeBottom = cameraY + WORLD_H + 80;
    for (let i = 0; i < npcs.length; i++) {
        const n = npcs[i];
        if (n.y >= activeTop && n.y <= activeBottom && typeof drawSingleNPC3D === 'function') {
            drawSingleNPC3D(n);
        }
    }

    // Web Grapple Cable
    if (player.webTarget && !player.webTarget.broken) {
        ctx.save();
        const p1 = project3D(player.x + player.w / 2, player.y + player.h / 2, player.z);
        const p2 = project3D(player.webTarget.x + player.webTarget.w / 2, player.webTarget.y + player.webTarget.h / 2, player.webTarget.z);
        ctx.strokeStyle = '#00f5d4';
        ctx.lineWidth = Math.max(2, 2.5 * p1.s);
        ctx.beginPath();
        ctx.moveTo(p1.x, p1.y);
        ctx.lineTo(p2.x, p2.y);
        ctx.stroke();
        ctx.restore();
    }

    // Dead teammate marker
    if (opponentData && opponentData.isDead) {
        const pr = project3D(oppRender.x + oppRender.w / 2, oppRender.y + oppRender.h / 2, oppRender.z || 0);
        ctx.save();
        ctx.font = `${Math.round(26 * pr.s)}px Arial`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText("💀", pr.x, pr.y);
        ctx.font = `bold ${Math.max(10, Math.round(12 * pr.s))}px 'Chakra Petch', sans-serif`;
        ctx.fillStyle = "#ff9f1c";
        ctx.fillText("ê cứu tui", pr.x, pr.y - 24 * pr.s);
        ctx.restore();
    }

    // Floating Trick & Style Popups
    ctx.save();
    for (let i = 0; i < floatingTexts.length; i++) {
        const ft = floatingTexts[i];
        const pr = project3D(ft.x, ft.y, ft.z || 0);
        ctx.globalAlpha = clamp(ft.life, 0, 1);
        ctx.fillStyle = ft.color;
        ctx.font = `bold ${Math.round(14 * pr.s * (ft.scale || 1))}px 'Orbitron', sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(ft.text, pr.x, pr.y);
    }
    ctx.restore();

    drawRadar();
}

const LOBBY_DEMO_PROPS = [
    { id: 901, x: 52, y: 560, z: -105, zDepth: 56, w: 84, h: 16, type: 'normal', variant: 0, codeLabel: '40FT', hp: 6, maxHp: 6 },
    { id: 902, x: 168, y: 510, z: 0, zDepth: 110, w: 84, h: 16, type: 'normal', variant: 1, codeLabel: 'TAXI', hp: 6, maxHp: 6 },
    { id: 903, x: 280, y: 550, z: 105, zDepth: 56, w: 84, h: 16, type: 'boost', variant: 2, codeLabel: 'PT-01', hp: 6, maxHp: 6 }
];

function lobbyLoop() {
    if (!isLobby) return;
    lobbyTime += 1;
    cameraY = 0;
    camX = Math.sin(lobbyTime * 0.01) * 18;
    camZ = 0;
    currentStageIndex = selectedStartStage;
    updateBlendedTheme();

    for (let i = 0; i < lobbyRings.length; i++) {
        lobbyRings[i].rot += 0.04;
    }

    const demoDeckY = WORLD_H - 145;
    for (let i = 0; i < lobbyAcrobats.length; i++) {
        const a = lobbyAcrobats[i];
        a.vy += 0.24;
        a.y += a.vy;
        a.x += a.vx;
        a.rotX += 0.14;
        a.rotY += (i === 1 ? 0.12 : 0);
        a.rotZ = clamp(a.vx * 0.08, -0.25, 0.25);

        if (a.x < 40) { a.x = 40; a.vx = Math.abs(a.vx); }
        if (a.x > WORLD_W - 40) { a.x = WORLD_W - 40; a.vx = -Math.abs(a.vx); }
        if (a.y > demoDeckY) {
            a.y = demoDeckY;
            a.vy = -(7.6 + (i % 3) * 1.1);
            a.rotX = 0;
        }
    }

    ctx.setTransform(viewport.dpr, 0, 0, viewport.dpr, 0, 0);
    ctx.clearRect(0, 0, viewport.viewW, viewport.viewH);

    if (typeof Renderer3D !== 'undefined' && Renderer3D.isReady()) {
        Renderer3D.renderLobby(LOBBY_DEMO_PROPS);
    } else {
        const st = STAGES[selectedStartStage] || STAGES[0];
        const grad = ctx.createLinearGradient(0, 0, 0, viewport.viewH);
        grad.addColorStop(0, st.skyTop);
        grad.addColorStop(1, st.skyBottom);
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, viewport.viewW, viewport.viewH);
    }

    lobbyAnimId = requestAnimationFrame(lobbyLoop);
}
