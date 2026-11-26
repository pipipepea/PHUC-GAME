// Real-Time Three.js WebGL 3D PBR Engine for NEON JUMPER 3D
const Renderer3D = (() => {
    let ready = false;
    let renderer = null;
    let scene = null;
    let camera = null;
    let hemiLight = null;
    let sunLight = null;
    let playerLight = null;

    let textures = {};
    let envGroup = null;
    let sunMesh = null;
    let sunHalo = null;
    let cloudGroup = null;
    let leftFlankPool = [];
    let rightFlankPool = [];
    let depthRails = [];
    let currentBuiltTheme = '';

    let platformMeshes = new Map();
    let npcMeshes = new Map();
    let checkpointMeshes = new Map();

    let playerRig = null;
    let oppRig = null;
    let lobbyRigs = [];
    let lobbyPropMeshes = [];
    let lobbyRingMeshes = [];

    let dropBeam = null;
    let dropReticle = null;

    let particlePool = [];
    let shockwavePool = [];

    const raycaster = typeof THREE !== 'undefined' ? new THREE.Raycaster() : null;
    const tmpVec = typeof THREE !== 'undefined' ? new THREE.Vector3() : null;
    const tmpNdc = typeof THREE !== 'undefined' ? new THREE.Vector2() : null;
    const tmpPlane = typeof THREE !== 'undefined' ? new THREE.Plane(new THREE.Vector3(0, 0, 1), 0) : null;
    const tmpHit = typeof THREE !== 'undefined' ? new THREE.Vector3() : null;

    function createCanvasTex(w, h, drawFn, repeatX = 1, repeatY = 1) {
        const c = document.createElement('canvas');
        c.width = w;
        c.height = h;
        const g = c.getContext('2d');
        drawFn(g, w, h);
        const tex = new THREE.CanvasTexture(c);
        tex.wrapS = THREE.RepeatWrapping;
        tex.wrapT = THREE.RepeatWrapping;
        tex.repeat.set(repeatX, repeatY);
        tex.encoding = THREE.sRGBEncoding;
        return tex;
    }

    function createTextures() {
        // 1. Skyscraper Lit Windows Texture
        textures.window = createCanvasTex(256, 256, (g, w, h) => {
            g.fillStyle = '#0f172a';
            g.fillRect(0, 0, w, h);
            const cols = 8;
            const rows = 8;
            const cw = w / cols;
            const ch = h / rows;
            for (let r = 0; r < rows; r++) {
                for (let c = 0; c < cols; c++) {
                    const seed = (r * 13 + c * 7) % 11;
                    if (seed < 4) g.fillStyle = '#ffd166';
                    else if (seed < 6) g.fillStyle = '#00f5d4';
                    else if (seed < 8) g.fillStyle = '#334155';
                    else g.fillStyle = '#1e293b';
                    g.fillRect(c * cw + 4, r * ch + 4, cw - 8, ch - 8);
                }
            }
        });

        // 2. Corrugated Shipping Container Steel Texture
        textures.container = createCanvasTex(256, 128, (g, w, h) => {
            g.fillStyle = '#d8e2dc';
            g.fillRect(0, 0, w, h);
            const ribs = 16;
            const rw = w / ribs;
            for (let i = 0; i < ribs; i++) {
                g.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.22)' : 'rgba(0,0,0,0.24)';
                g.fillRect(i * rw, 6, rw * 0.75, h - 12);
            }
            g.fillStyle = 'rgba(0,0,0,0.35)';
            g.fillRect(0, 0, w, 8);
            g.fillRect(0, h - 8, w, 8);
            g.fillStyle = 'rgba(255,255,255,0.85)';
            g.font = 'bold 26px monospace';
            g.fillText('40FT', 18, h * 0.56);
        });

        // 3. Brushed Concrete / Parkour Architecture Texture
        textures.concrete = createCanvasTex(128, 128, (g, w, h) => {
            g.fillStyle = '#e2e8f0';
            g.fillRect(0, 0, w, h);
            g.strokeStyle = 'rgba(15,23,42,0.16)';
            g.lineWidth = 3;
            g.strokeRect(2, 2, w - 4, h - 4);
            g.beginPath();
            g.moveTo(w * 0.5, 0);
            g.lineTo(w * 0.5, h);
            g.moveTo(0, h * 0.5);
            g.lineTo(w, h * 0.5);
            g.stroke();
        });

        // 4. Glossy Vehicle Windshield Texture
        textures.windshield = createCanvasTex(128, 64, (g, w, h) => {
            const grad = g.createLinearGradient(0, 0, w, h);
            grad.addColorStop(0, '#0f172a');
            grad.addColorStop(0.45, '#1e293b');
            grad.addColorStop(0.55, '#7dd3fc');
            grad.addColorStop(1, '#0f172a');
            g.fillStyle = grad;
            g.fillRect(0, 0, w, h);
        });

        // 5. Kicker Hazard Stripes Texture
        textures.kicker = createCanvasTex(128, 128, (g, w, h) => {
            g.fillStyle = '#0f172a';
            g.fillRect(0, 0, w, h);
            g.fillStyle = '#00f5d4';
            for (let i = -h; i < w + h; i += 28) {
                g.beginPath();
                g.moveTo(i, 0);
                g.lineTo(i + 14, 0);
                g.lineTo(i + 14 - h * 0.5, h);
                g.lineTo(i - h * 0.5, h);
                g.closePath();
                g.fill();
            }
        });

        // 6. Retro Sun Cutout Texture
        textures.sun = createCanvasTex(256, 256, (g, w, h) => {
            const grad = g.createLinearGradient(0, 0, 0, h);
            grad.addColorStop(0, '#fee440');
            grad.addColorStop(0.55, '#ff5e7e');
            grad.addColorStop(1, '#ff2a85');
            g.fillStyle = grad;
            g.beginPath();
            g.arc(w / 2, h / 2, w * 0.48, 0, Math.PI * 2);
            g.fill();

            g.globalCompositeOperation = 'destination-out';
            for (let i = 0; i < 6; i++) {
                const by = h * (0.54 + i * 0.075);
                const bh = 3 + i * 2.4;
                g.fillRect(0, by, w, bh);
            }
            g.globalCompositeOperation = 'source-over';
        });
    }

    function buildEnvironment() {
        envGroup = new THREE.Group();
        scene.add(envGroup);

        // Retro Sun & Soft Halo
        const sunGeo = new THREE.PlaneGeometry(34, 34);
        const sunMat = new THREE.MeshBasicMaterial({ map: textures.sun, transparent: true, depthWrite: false, fog: false });
        sunMesh = new THREE.Mesh(sunGeo, sunMat);
        sunMesh.position.set(-4, 14, -75);
        envGroup.add(sunMesh);

        const haloGeo = new THREE.PlaneGeometry(66, 66);
        const haloTex = createCanvasTex(128, 128, (g, w, h) => {
            const rad = g.createRadialGradient(w / 2, h / 2, 6, w / 2, h / 2, w / 2);
            rad.addColorStop(0, 'rgba(255, 130, 90, 0.55)');
            rad.addColorStop(1, 'rgba(255, 130, 90, 0)');
            g.fillStyle = rad;
            g.fillRect(0, 0, w, h);
        });
        sunHalo = new THREE.Mesh(haloGeo, new THREE.MeshBasicMaterial({ map: haloTex, transparent: true, depthWrite: false, fog: false }));
        sunHalo.position.set(-4, 14, -78);
        envGroup.add(sunHalo);

        // Stylized Drifting 3D Low-Poly Clouds
        cloudGroup = new THREE.Group();
        const cloudMat = new THREE.MeshStandardMaterial({ color: 0xffd6e0, roughness: 0.9, metalness: 0.0, transparent: true, opacity: 0.72 });
        for (let i = 0; i < 7; i++) {
            const cg = new THREE.Group();
            const puffs = 3 + (i % 2);
            for (let p = 0; p < puffs; p++) {
                const m = new THREE.Mesh(new THREE.DodecahedronGeometry(1.4 + (p % 2) * 0.6, 0), cloudMat);
                m.position.set((p - 1) * 1.6, (p % 2) * 0.5, 0);
                m.scale.set(1.4, 0.75, 0.9);
                cg.add(m);
            }
            cg.position.set((i - 3) * 9.5, 10 + (i % 3) * 6, -38 - (i % 3) * 8);
            cg.userData.speed = 0.015 + (i % 3) * 0.006;
            cloudGroup.add(cg);
        }
        envGroup.add(cloudGroup);

        // 3 Physical Depth Lane Guide Rails (GẦN coral, GIỮA cyan, SÂU violet)
        const railSpecs = [
            { z: to3DZ(DEPTH_LANES[0]), color: 0xff5e7e },
            { z: to3DZ(DEPTH_LANES[1]), color: 0x00f5d4 },
            { z: to3DZ(DEPTH_LANES[2]), color: 0xc77dff }
        ];
        const railGeo = new THREE.BoxGeometry(0.11, 56, 0.11);
        for (let s = -1; s <= 1; s += 2) {
            for (let r = 0; r < railSpecs.length; r++) {
                const mat = new THREE.MeshBasicMaterial({ color: railSpecs[r].color, transparent: true, opacity: 0.55 });
                const rail = new THREE.Mesh(railGeo, mat);
                rail.position.set(s * 8.6, 0, railSpecs[r].z);
                envGroup.add(rail);
                depthRails.push(rail);
            }
        }

        // Flanking Architectural Pools (12 Left + 12 Right, recycled infinitely)
        leftFlankPool = [];
        rightFlankPool = [];
        for (let i = 0; i < 12; i++) {
            const lTower = createFlankTower(i, -1);
            const rTower = createFlankTower(i, 1);
            envGroup.add(lTower);
            envGroup.add(rTower);
            leftFlankPool.push(lTower);
            rightFlankPool.push(rTower);
        }
    }

    function createFlankTower(idx, side) {
        const g = new THREE.Group();
        const w = 5.5 + (idx % 3) * 1.4;
        const h = 11.5;
        const d = 12.5;
        const bodyMat = new THREE.MeshStandardMaterial({
            color: 0x1e293b,
            map: textures.window,
            emissive: 0x22223b,
            emissiveMap: textures.window,
            emissiveIntensity: 0.75,
            roughness: 0.5,
            metalness: 0.35
        });
        const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), bodyMat);
        body.receiveShadow = true;
        g.add(body);

        // Glowing Vertical Edge Accent Strip facing the arena
        const stripMat = new THREE.MeshBasicMaterial({ color: side < 0 ? 0xff5e7e : 0x00f5d4 });
        const strip = new THREE.Mesh(new THREE.BoxGeometry(0.14, h, 0.25), stripMat);
        strip.position.set(-side * (w * 0.5 + 0.05), 0, d * 0.36);
        g.add(strip);

        // Ledge cornice
        const ledgeMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.6 });
        const ledge = new THREE.Mesh(new THREE.BoxGeometry(w + 0.4, 0.35, d + 0.4), ledgeMat);
        ledge.position.y = h * 0.5;
        g.add(ledge);

        g.userData = { bodyMat, stripMat, w, h };
        g.position.set(side * (9.2 + w * 0.5 + (idx % 2) * 1.1), idx * 12.2 - 30, -1.5 - (idx % 3) * 2.5);
        return g;
    }

    function updateFlankTheme(themeName) {
        if (currentBuiltTheme === themeName) return;
        currentBuiltTheme = themeName;

        const all = leftFlankPool.concat(rightFlankPool);
        for (let i = 0; i < all.length; i++) {
            const g = all[i];
            const { bodyMat, stripMat } = g.userData;
            if (themeName === 'towers') {
                bodyMat.color.setHex(0x28354a);
                bodyMat.map = textures.window;
                bodyMat.emissive.setHex(0xffc971);
                bodyMat.emissiveIntensity = 0.55;
                stripMat.color.setHex(0xff9f1c);
            } else if (themeName === 'cars') {
                bodyMat.color.setHex(0x334155);
                bodyMat.map = textures.concrete;
                bodyMat.emissive.setHex(0xff9f1c);
                bodyMat.emissiveIntensity = 0.22;
                stripMat.color.setHex(0xff9f1c);
            } else if (themeName === 'containers') {
                const cols = [0xb5172a, 0x0077b6, 0xd97706, 0x1e3a8a];
                bodyMat.color.setHex(cols[i % cols.length]);
                bodyMat.map = textures.container;
                bodyMat.emissive.setHex(0x000000);
                bodyMat.emissiveIntensity = 0.0;
                stripMat.color.setHex(0xfee440);
            } else {
                bodyMat.color.setHex(0xf1f5f9);
                bodyMat.map = textures.concrete;
                bodyMat.emissive.setHex(0x00f5d4);
                bodyMat.emissiveIntensity = 0.25;
                stripMat.color.setHex(i % 2 === 0 ? 0xff2e4c : 0x00f5d4);
            }
            bodyMat.needsUpdate = true;
        }
    }

    function createAcrobatRig(acrobatId, isOpponent = false) {
        const spec = getAcrobatSpec(acrobatId);
        const primaryHex = isOpponent ? 0xff9f1c : parseInt(spec.primary.replace('#', ''), 16);
        const secondaryHex = isOpponent ? 0xfee440 : parseInt(spec.scarf.replace('#', ''), 16);

        const root = new THREE.Group();
        const bodyMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.4, metalness: 0.35 });
        const accentMat = new THREE.MeshStandardMaterial({ color: primaryHex, emissive: primaryHex, emissiveIntensity: 0.5, roughness: 0.3 });
        const trimMat = new THREE.MeshStandardMaterial({ color: secondaryHex, emissive: secondaryHex, emissiveIntensity: 0.45, roughness: 0.35 });

        // Jacket Torso
        const torso = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.72, 0.42), bodyMat);
        torso.position.y = 0.12;
        torso.castShadow = true;
        root.add(torso);

        // Chest Glow Stripe
        const chest = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.56, 0.45), trimMat);
        chest.position.y = 0.12;
        root.add(chest);

        // Rear Jump-Pack Thrusters
        const pack = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.44, 0.22), accentMat);
        pack.position.set(0, 0.14, -0.26);
        root.add(pack);

        // Helmet & Neon Visor
        const headGroup = new THREE.Group();
        headGroup.position.set(0, 0.68, 0.04);
        const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.28, 16, 12), bodyMat);
        helmet.castShadow = true;
        headGroup.add(helmet);

        const visor = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.15, 0.24), accentMat);
        visor.position.set(0, 0.02, 0.16);
        headGroup.add(visor);
        root.add(headGroup);

        // Articulated Arms
        const armL = new THREE.Group();
        armL.position.set(-0.42, 0.38, 0);
        const armLMesh = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.58, 0.18), accentMat);
        armLMesh.position.y = -0.24;
        armLMesh.castShadow = true;
        armL.add(armLMesh);
        root.add(armL);

        const armR = new THREE.Group();
        armR.position.set(0.42, 0.38, 0);
        const armRMesh = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.58, 0.18), accentMat);
        armRMesh.position.y = -0.24;
        armRMesh.castShadow = true;
        armR.add(armRMesh);
        root.add(armR);

        // Articulated Legs & Glowing Sneakers
        const legL = new THREE.Group();
        legL.position.set(-0.18, -0.22, 0);
        const legLMesh = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.54, 0.22), bodyMat);
        legLMesh.position.y = -0.24;
        legLMesh.castShadow = true;
        const shoeL = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.16, 0.32), accentMat);
        shoeL.position.set(0, -0.5, 0.05);
        legL.add(legLMesh, shoeL);
        root.add(legL);

        const legR = new THREE.Group();
        legR.position.set(0.18, -0.22, 0);
        const legRMesh = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.54, 0.22), bodyMat);
        legRMesh.position.y = -0.24;
        legRMesh.castShadow = true;
        const shoeR = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.16, 0.32), accentMat);
        shoeR.position.set(0, -0.5, 0.05);
        legR.add(legRMesh, shoeR);
        root.add(legR);

        // Corkscrew Spin Halo & Slam Energy Cone
        const spinRing = new THREE.Mesh(
            new THREE.TorusGeometry(0.85, 0.06, 8, 24),
            new THREE.MeshBasicMaterial({ color: primaryHex, transparent: true, opacity: 0.85 })
        );
        spinRing.rotation.x = Math.PI * 0.5;
        spinRing.visible = false;
        root.add(spinRing);

        const slamCone = new THREE.Mesh(
            new THREE.ConeGeometry(0.8, 1.8, 12, 1, true),
            new THREE.MeshBasicMaterial({ color: 0xff9f1c, transparent: true, opacity: 0.45, side: THREE.DoubleSide })
        );
        slamCone.position.y = 0.2;
        slamCone.visible = false;
        root.add(slamCone);

        // 3D Flowing Scarf Ribbon Mesh (world-space)
        const scarfSegments = 10;
        const scarfGeo = new THREE.BufferGeometry();
        const scarfPos = new Float32Array(scarfSegments * 2 * 3);
        const scarfIdx = [];
        for (let i = 0; i < scarfSegments - 1; i++) {
            const a = i * 2;
            const b = a + 1;
            const c = a + 2;
            const d = a + 3;
            scarfIdx.push(a, b, c, b, d, c);
        }
        scarfGeo.setAttribute('position', new THREE.BufferAttribute(scarfPos, 3));
        scarfGeo.setIndex(scarfIdx);
        const scarfMat = new THREE.MeshBasicMaterial({ color: secondaryHex, side: THREE.DoubleSide, transparent: true, opacity: 0.92 });
        const scarfMesh = new THREE.Mesh(scarfGeo, scarfMat);
        scarfMesh.frustumCulled = false;

        root.userData = {
            armL, armR, legL, legR, spinRing, slamCone,
            accentMat, trimMat, scarfMesh, scarfGeo, scarfPos, scarfSegments,
            acrobatId
        };
        return root;
    }

    function updateAcrobatRig(rig, entity, isOpponent = false) {
        const cx = to3DX(entity.x + (entity.w || ACROBAT_W) * 0.5);
        const cy = to3DY(entity.y + (entity.h || ACROBAT_H) * 0.5);
        const cz = to3DZ(entity.z || 0);

        rig.position.set(cx, cy, cz);
        rig.visible = !entity.isDead;

        const sq = clamp(entity.squash || 1, 0.58, 1.32);
        rig.scale.set(2 - sq, sq, 2 - sq);
        rig.rotation.set(entity.rotX || 0, entity.rotY || 0, -(entity.rotZ || 0));

        const { armL, armR, legL, legR, spinRing, slamCone, scarfMesh, scarfGeo, scarfPos, scarfSegments } = rig.userData;
        const pose = entity.pose || 'normal';
        const isTuck = pose === 'tuck' || pose === 'slam';

        if (isTuck) {
            legL.rotation.x = -1.1;
            legR.rotation.x = -0.9;
            armL.rotation.z = -0.5;
            armR.rotation.z = 0.5;
            armL.rotation.x = -0.8;
            armR.rotation.x = -0.8;
        } else if (pose === 'glide') {
            legL.rotation.x = 0.35;
            legR.rotation.x = -0.4;
            armL.rotation.z = -1.25;
            armR.rotation.z = 1.25;
            armL.rotation.x = 0;
            armR.rotation.x = 0;
        } else {
            legL.rotation.x = 0.25;
            legR.rotation.x = -0.25;
            armL.rotation.z = -0.75;
            armR.rotation.z = 0.75;
            armL.rotation.x = 0.1;
            armR.rotation.x = -0.1;
        }

        spinRing.visible = pose === 'corkscrew' || pose === 'depth_vault' || (entity.dashTimer || 0) > 0;
        if (spinRing.visible) spinRing.rotation.z += 0.25;
        slamCone.visible = !!entity.isSlamming;

        // Update 3D Scarf Ribbon
        if (scarfMesh) {
            scarfMesh.visible = !entity.isDead && !isOpponent && entity.scarfPoints && entity.scarfPoints.length >= 2;
            if (scarfMesh.visible) {
                const pts = entity.scarfPoints;
                for (let i = 0; i < scarfSegments; i++) {
                    const p = pts[Math.min(i, pts.length - 1)];
                    const t = 1 - i / scarfSegments;
                    const halfW = 0.16 * t + 0.03;
                    const sx = to3DX(p.x);
                    const sy = to3DY(p.y);
                    const sz = to3DZ(p.z);
                    const idx = i * 6;
                    scarfPos[idx] = sx - halfW;
                    scarfPos[idx + 1] = sy;
                    scarfPos[idx + 2] = sz;
                    scarfPos[idx + 3] = sx + halfW;
                    scarfPos[idx + 4] = sy;
                    scarfPos[idx + 5] = sz;
                }
                scarfGeo.attributes.position.needsUpdate = true;
            }
        }
    }

    function buildPowerupOrb(p) {
        let color = 0xffffff;
        if (p.hasMic) color = 0xff0055;
        else if (p.hasRocket) color = 0xff5500;
        else if (p.hasSword) color = 0xff2e4c;
        else if (p.hasRevive) color = 0xf72585;
        else if (p.hasSnow) color = 0x00f0ff;
        else if (p.hasWeb) color = 0xffffff;
        else if (p.hasShrink) color = 0x00f5d4;
        else return null;

        const grp = new THREE.Group();
        const core = new THREE.Mesh(
            new THREE.OctahedronGeometry(0.32, 0),
            new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.9, roughness: 0.2, metalness: 0.4 })
        );
        const halo = new THREE.Mesh(
            new THREE.TorusGeometry(0.45, 0.04, 8, 20),
            new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.7 })
        );
        grp.add(core, halo);
        grp.position.set(0, 0.85, 0);
        return grp;
    }

    function buildPlatformMesh(p, themeName) {
        const g = new THREE.Group();
        const w = p.w * SCALE_3D;
        const h = p.h * SCALE_3D;
        const d = Math.min(2.9, Math.max(1.85, (p.zDepth || 56) * 0.036));
        const isKicker = p.type === 'kicker_left' || p.type === 'kicker_right';

        let rimColor = p.z < -20 ? 0xff5e7e : (p.z > 20 ? 0xc77dff : 0x00f5d4);
        if (p.type === 'boost') rimColor = 0xfee440;
        else if (isKicker) rimColor = 0x00f5d4;

        let spinPart = null;

        if (isKicker) {
            // Angled 3D Stunt Kicker Wedge
            const wedge = new THREE.Mesh(
                new THREE.BoxGeometry(w, h * 0.9, d),
                new THREE.MeshStandardMaterial({ map: textures.kicker, roughness: 0.35, metalness: 0.4 })
            );
            wedge.rotation.z = p.type === 'kicker_right' ? 0.26 : -0.26;
            wedge.castShadow = true;
            wedge.receiveShadow = true;
            g.add(wedge);
        } else if (themeName === 'cars' && p.type !== 'fragile') {
            // Real Sculpted 3D Vehicle
            const carCols = [0xf77f00, 0xd62828, 0x0077b6, 0xe2e8f0];
            const col = p.type === 'boost' ? 0xfee440 : carCols[(p.variant || 0) % carCols.length];
            const chassisMat = new THREE.MeshStandardMaterial({ color: col, roughness: 0.3, metalness: 0.6 });
            const glassMat = new THREE.MeshStandardMaterial({ map: textures.windshield, roughness: 0.15, metalness: 0.8 });
            const tireMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.85 });

            const chassis = new THREE.Mesh(new THREE.BoxGeometry(w, h * 0.72, d * 0.92), chassisMat);
            chassis.position.y = -0.05;
            chassis.castShadow = true;
            chassis.receiveShadow = true;
            g.add(chassis);

            const cabin = new THREE.Mesh(new THREE.BoxGeometry(w * 0.62, h * 0.58, d * 0.8), glassMat);
            cabin.position.y = h * 0.52;
            cabin.castShadow = true;
            cabin.receiveShadow = true;
            g.add(cabin);

            const roof = new THREE.Mesh(new THREE.BoxGeometry(w * 0.56, 0.1, d * 0.76), chassisMat);
            roof.position.y = h * 0.82;
            roof.receiveShadow = true;
            g.add(roof);

            // 4 Wheels
            const wheelGeo = new THREE.CylinderGeometry(0.24, 0.24, 0.16, 12);
            const wxOffsets = [-w * 0.32, w * 0.32];
            const wzOffsets = [-d * 0.46, d * 0.46];
            for (let x = 0; x < 2; x++) {
                for (let z = 0; z < 2; z++) {
                    const wh = new THREE.Mesh(wheelGeo, tireMat);
                    wh.rotation.x = Math.PI * 0.5;
                    wh.position.set(wxOffsets[x], -h * 0.38, wzOffsets[z]);
                    g.add(wh);
                }
            }

            // Headlights & Taillights
            const headMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
            const tailMat = new THREE.MeshBasicMaterial({ color: 0xff2e4c });
            const hl = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.14, d * 0.65), headMat);
            hl.position.set(w * 0.5, -0.04, 0);
            const tl = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.14, d * 0.65), tailMat);
            tl.position.set(-w * 0.5, -0.04, 0);
            g.add(hl, tl);
        } else if (themeName === 'containers' && p.type !== 'fragile') {
            // Real Corrugated Steel 3D Shipping Container
            const contCols = [0xef233c, 0x0096c7, 0xff9f1c, 0x3a86ff];
            const col = p.type === 'boost' ? 0x2ecc71 : contCols[(p.variant || 0) % contCols.length];
            const contMat = new THREE.MeshStandardMaterial({
                color: col,
                map: textures.container,
                roughness: 0.48,
                metalness: 0.55
            });
            const box = new THREE.Mesh(new THREE.BoxGeometry(w, h * 1.45, d * 0.92), contMat);
            box.position.y = -h * 0.15;
            box.castShadow = true;
            box.receiveShadow = true;
            g.add(box);

            // Corner Steel Frame Caps
            const capMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.8, roughness: 0.3 });
            const capGeo = new THREE.BoxGeometry(0.24, h * 1.52, 0.24);
            const cxOff = [-w * 0.48, w * 0.48];
            const czOff = [-d * 0.44, d * 0.44];
            for (let x = 0; x < 2; x++) {
                for (let z = 0; z < 2; z++) {
                    const cap = new THREE.Mesh(capGeo, capMat);
                    cap.position.set(cxOff[x], -h * 0.15, czOff[z]);
                    g.add(cap);
                }
            }
        } else if (themeName === 'parkour') {
            // Mirror's Edge Architectural Block + Neon Trim
            const isFrag = p.type === 'fragile';
            const blkMat = new THREE.MeshStandardMaterial({
                color: isFrag ? 0x93c5fd : 0xf8fafc,
                map: textures.concrete,
                roughness: isFrag ? 0.15 : 0.42,
                metalness: isFrag ? 0.7 : 0.15,
                transparent: isFrag,
                opacity: isFrag ? 0.65 : 1.0
            });
            const slab = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), blkMat);
            slab.castShadow = true;
            slab.receiveShadow = true;
            g.add(slab);

            if (p.type === 'moving') {
                const podMat = new THREE.MeshBasicMaterial({ color: 0x00f5d4 });
                const podL = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.42, 0.16, 12), podMat);
                podL.position.set(-w * 0.32, -h * 0.55, 0);
                const podR = podL.clone();
                podR.position.x = w * 0.32;
                g.add(podL, podR);
            }
        } else {
            // Skyline Towers: Rooftop Balcony Slab + Handrail + Spinning HVAC Fan
            const isFrag = p.type === 'fragile';
            const deckMat = new THREE.MeshStandardMaterial({
                color: isFrag ? 0xbae6fd : 0xcbd5e1,
                map: textures.concrete,
                roughness: isFrag ? 0.15 : 0.65,
                metalness: isFrag ? 0.6 : 0.2,
                transparent: isFrag,
                opacity: isFrag ? 0.62 : 1.0
            });
            const slab = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), deckMat);
            slab.castShadow = true;
            slab.receiveShadow = true;
            g.add(slab);

            if (!isFrag) {
                const railMat = new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.7, roughness: 0.35 });
                const topBar = new THREE.Mesh(new THREE.BoxGeometry(w, 0.08, 0.08), railMat);
                topBar.position.set(0, h * 0.5 + 0.38, -d * 0.44);
                g.add(topBar);

                // HVAC Unit on one corner
                const acBox = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.32, 0.52), railMat);
                acBox.position.set(-w * 0.3, h * 0.5 + 0.16, -d * 0.22);
                g.add(acBox);
                spinPart = new THREE.Mesh(
                    new THREE.BoxGeometry(0.42, 0.04, 0.1),
                    new THREE.MeshBasicMaterial({ color: 0x00f5d4 })
                );
                spinPart.position.set(-w * 0.3, h * 0.5 + 0.34, -d * 0.22);
                g.add(spinPart);
            }
        }

        // Active-Lane Emissive Rim Highlight along Top Front Edge
        const rimMat = new THREE.MeshBasicMaterial({ color: rimColor, transparent: true, opacity: 0.95 });
        const rim = new THREE.Mesh(new THREE.BoxGeometry(w + 0.08, 0.1, 0.12), rimMat);
        rim.position.set(0, h * 0.52, d * 0.46);
        g.add(rim);

        // Boost Trampoline Glowing Pad
        if (p.type === 'boost') {
            const pad = new THREE.Mesh(
                new THREE.CylinderGeometry(0.65, 0.75, 0.16, 16),
                new THREE.MeshBasicMaterial({ color: 0xfee440 })
            );
            pad.position.set(0, h * 0.5 + 0.08, 0);
            g.add(pad);
        }

        // Power-up Holographic Orb
        const orb = buildPowerupOrb(p);
        if (orb) g.add(orb);

        g.userData = {
            theme: themeName,
            rimMat,
            rimColor,
            orb,
            spinPart,
            hasOrb: !!orb
        };
        return g;
    }

    function buildNPCMesh(n) {
        const g = new THREE.Group();
        if (n.kind === 'ring') {
            const ring = new THREE.Mesh(
                new THREE.TorusGeometry(0.95, 0.14, 12, 28),
                new THREE.MeshStandardMaterial({ color: 0xfee440, emissive: 0xff9f1c, emissiveIntensity: 0.7, roughness: 0.2, metalness: 0.85 })
            );
            const inner = new THREE.Mesh(
                new THREE.TorusGeometry(0.75, 0.05, 8, 24),
                new THREE.MeshBasicMaterial({ color: 0x00f5d4 })
            );
            g.add(ring, inner);
        } else if (n.kind === 'rival') {
            const rig = createAcrobatRig(n.acrobatId || 'neo', true);
            g.add(rig);
            g.userData.rig = rig;
        } else if (n.kind === 'drone') {
            const body = new THREE.Mesh(
                new THREE.CylinderGeometry(0.9, 1.15, 0.34, 16),
                new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.8, roughness: 0.25 })
            );
            const dome = new THREE.Mesh(
                new THREE.SphereGeometry(0.5, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.5),
                new THREE.MeshBasicMaterial({ color: 0x00f5d4 })
            );
            dome.position.y = 0.14;
            const beam = new THREE.Mesh(
                new THREE.ConeGeometry(1.8, 4.6, 16, 1, true),
                new THREE.MeshBasicMaterial({ color: 0x00f5d4, transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false })
            );
            beam.position.y = -2.4;
            g.add(body, dome, beam);
            g.userData.beam = beam;
        } else if (n.kind === 'vortex') {
            const rings = [];
            for (let r = 0; r < 5; r++) {
                const t = r / 4;
                const m = new THREE.Mesh(
                    new THREE.TorusGeometry(0.45 + t * 0.55, 0.06, 8, 20),
                    new THREE.MeshBasicMaterial({ color: 0x00f5d4, transparent: true, opacity: 0.3 + t * 0.45 })
                );
                m.rotation.x = Math.PI * 0.5;
                m.position.y = (t - 0.5) * 2.5;
                g.add(m);
                rings.push(m);
            }
            g.userData.rings = rings;
        } else if (n.kind === 'pod') {
            const crystal = new THREE.Mesh(
                new THREE.OctahedronGeometry(0.55, 0),
                new THREE.MeshStandardMaterial({ color: 0x2ecc71, emissive: 0x2ecc71, emissiveIntensity: 0.75, roughness: 0.2, metalness: 0.5 })
            );
            g.add(crystal);
            g.userData.crystal = crystal;
        }
        return g;
    }

    function initParticlesAndDropGuide() {
        // Drop-light beam & landing target reticle
        dropBeam = new THREE.Mesh(
            new THREE.CylinderGeometry(0.06, 0.28, 1, 10, 1, true),
            new THREE.MeshBasicMaterial({ color: 0x00f5d4, transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false })
        );
        dropBeam.visible = false;
        scene.add(dropBeam);

        dropReticle = new THREE.Mesh(
            new THREE.RingGeometry(0.32, 0.58, 24),
            new THREE.MeshBasicMaterial({ color: 0x00f5d4, side: THREE.DoubleSide, transparent: true, opacity: 0.85 })
        );
        dropReticle.rotation.x = -Math.PI * 0.5;
        dropReticle.visible = false;
        scene.add(dropReticle);

        // Pooled 3D particle cubes
        const pGeo = new THREE.BoxGeometry(0.16, 0.16, 0.16);
        for (let i = 0; i < 80; i++) {
            const pm = new THREE.Mesh(pGeo, new THREE.MeshBasicMaterial({ color: 0xfee440, transparent: true }));
            pm.visible = false;
            scene.add(pm);
            particlePool.push(pm);
        }

        // Pooled 3D shockwave rings
        const sGeo = new THREE.RingGeometry(0.8, 1.0, 24);
        for (let i = 0; i < 6; i++) {
            const sm = new THREE.Mesh(sGeo, new THREE.MeshBasicMaterial({ color: 0xff9f1c, side: THREE.DoubleSide, transparent: true }));
            sm.rotation.x = -Math.PI * 0.5;
            sm.visible = false;
            scene.add(sm);
            shockwavePool.push(sm);
        }
    }

    function updateSkyAndLighting(st, targetY, focusX, focusZ) {
        scene.background = new THREE.Color(st.skyTop);
        if (!scene.fog) scene.fog = new THREE.FogExp2(st.fogColor, 0.011);
        else scene.fog.color.lerp(new THREE.Color(st.fogColor), 0.06);

        if (sunMesh) sunMesh.position.set(-2 + focusX * 0.2, targetY + 12, -74);
        if (sunHalo) sunHalo.position.set(-2 + focusX * 0.2, targetY + 12, -77);

        if (cloudGroup) {
            for (let i = 0; i < cloudGroup.children.length; i++) {
                const c = cloudGroup.children[i];
                c.position.x += c.userData.speed;
                if (c.position.x > 34) c.position.x = -34;
                c.position.y = targetY + 8 + (i % 3) * 6;
            }
        }

        // Scroll flanking towers seamlessly
        const towerSpan = 12 * 12.2;
        const recycleFlanks = (pool) => {
            for (let i = 0; i < pool.length; i++) {
                const t = pool[i];
                while (t.position.y < targetY - 40) t.position.y += towerSpan;
                while (t.position.y > targetY + towerSpan - 40) t.position.y -= towerSpan;
            }
        };
        recycleFlanks(leftFlankPool);
        recycleFlanks(rightFlankPool);
        updateFlankTheme(st.theme || 'towers');

        for (let i = 0; i < depthRails.length; i++) {
            depthRails[i].position.y = targetY;
        }

        // Track sun shadow camera to player height
        if (sunLight) {
            sunLight.position.set(14, targetY + 24, 18);
            sunLight.target.position.set(0, targetY, 0);
            sunLight.target.updateMatrixWorld();
        }
        if (playerLight) {
            playerLight.position.set(focusX, targetY + 1.5, focusZ + 1.5);
        }
    }

    function syncCamera(focusX, targetY, focusZ) {
        const vw = viewport.viewW || window.innerWidth;
        const vh = viewport.viewH || window.innerHeight;
        const aspect = vw / Math.max(1, vh);
        // Slightly wider FOV on narrow portrait mobile so flanking walls stay comfortably inside frame
        const targetFov = aspect < 0.75 ? 58 : 46;
        if (Math.abs(camera.fov - targetFov) > 0.2) {
            camera.fov = targetFov;
            camera.updateProjectionMatrix();
        }

        if (cameraMode === 1) {
            // HIGH 3D: Steeper elevated perspective showing depth separation clearly
            camera.position.set(focusX * 0.28 + 2.4, targetY + 11.2, 22.5 + focusZ * 0.2);
            camera.lookAt(focusX * 0.14, targetY - 0.8, 0);
        } else {
            // 3/4 Dynamic 3D: Cinematic diagonal elevated camera
            camera.position.set(focusX * 0.32 + 6.2, targetY + 5.8, 22.8 + focusZ * 0.25);
            camera.lookAt(focusX * 0.16, targetY + 0.6, 0);
        }
        if (screenShake > 0.2) {
            camera.position.x += (Math.random() - 0.5) * screenShake * 0.04;
            camera.position.y += (Math.random() - 0.5) * screenShake * 0.04;
        }
    }

    function syncPlatforms(themeName, activeTop, activeBottom) {
        const seen = new Set();
        for (let i = 0; i < platforms.length; i++) {
            const p = platforms[i];
            if (p.broken || p.y > activeBottom || p.y < activeTop) continue;
            seen.add(p.id);

            let mesh = platformMeshes.get(p.id);
            if (!mesh || mesh.userData.theme !== themeName) {
                if (mesh) scene.remove(mesh);
                mesh = buildPlatformMesh(p, themeName);
                scene.add(mesh);
                platformMeshes.set(p.id, mesh);
            }

            mesh.position.set(
                to3DX(p.x + p.w * 0.5),
                to3DY(p.y + (p.recoilY || 0) + p.h * 0.5),
                to3DZ(p.z)
            );

            const canLand = !player || Math.abs(player.z - p.z) <= p.zDepth + 16;
            mesh.userData.rimMat.opacity = p.visited ? 0.25 : (canLand ? 0.98 : 0.28);
            mesh.userData.rimMat.color.setHex(p.visited ? 0x475569 : (canLand ? 0xffffff : mesh.userData.rimColor));

            if (mesh.userData.spinPart) {
                mesh.userData.spinPart.rotation.y += 0.18;
            }
            if (mesh.userData.orb) {
                const hasItem = p.hasMic || p.hasRocket || p.hasSword || p.hasRevive || p.hasSnow || p.hasWeb || p.hasShrink;
                mesh.userData.orb.visible = hasItem;
                if (hasItem) {
                    mesh.userData.orb.rotation.y += 0.05;
                    mesh.userData.orb.position.y = 0.82 + Math.sin(Date.now() * 0.006 + p.id) * 0.14;
                }
            }
        }

        platformMeshes.forEach((mesh, id) => {
            if (!seen.has(id)) {
                scene.remove(mesh);
                platformMeshes.delete(id);
            }
        });
    }

    function syncNPCs(activeTop, activeBottom) {
        const seen = new Set();
        for (let i = 0; i < npcs.length; i++) {
            const n = npcs[i];
            if (n.y < activeTop || n.y > activeBottom || n.collected) continue;
            seen.add(n.id);

            let mesh = npcMeshes.get(n.id);
            if (!mesh) {
                mesh = buildNPCMesh(n);
                scene.add(mesh);
                npcMeshes.set(n.id, mesh);
            }

            if (n.kind === 'rival') {
                const rig = mesh.userData.rig;
                if (rig) {
                    updateAcrobatRig(rig, n, true);
                    rig.rotation.x = n.rotX || 0;
                    rig.rotation.z = -(n.rotZ || 0);
                }
            } else {
                const wx = n.kind === 'drone' || n.kind === 'vortex' ? n.x + n.w * 0.5 : n.x;
                const wy = n.kind === 'drone' || n.kind === 'vortex' ? n.y + n.h * 0.5 : n.y;
                mesh.position.set(to3DX(wx), to3DY(wy), to3DZ(n.z));

                if (n.kind === 'ring') {
                    mesh.rotation.y = n.rot;
                } else if (n.kind === 'drone') {
                    mesh.rotation.y = Math.sin(n.phase) * 0.25;
                    if (mesh.userData.beam) mesh.userData.beam.visible = !n.beamBonusGiven;
                } else if (n.kind === 'vortex' && mesh.userData.rings) {
                    mesh.userData.rings.forEach((r, idx) => {
                        r.position.x = Math.sin(n.phase + idx) * 0.22;
                    });
                } else if (n.kind === 'pod' && mesh.userData.crystal) {
                    mesh.userData.crystal.rotation.y += 0.06;
                    mesh.userData.crystal.rotation.x += 0.03;
                }
            }
        }

        npcMeshes.forEach((mesh, id) => {
            if (!seen.has(id)) {
                scene.remove(mesh);
                npcMeshes.delete(id);
            }
        });
    }

    function syncCheckpoints(activeTop, activeBottom) {
        const seen = new Set();
        for (let i = 0; i < checkpoints.length; i++) {
            const cp = checkpoints[i];
            if (cp.y < activeTop || cp.y > activeBottom) continue;
            seen.add(cp.label);

            let mesh = checkpointMeshes.get(cp.label);
            if (!mesh) {
                mesh = new THREE.Mesh(
                    new THREE.BoxGeometry(16.8, 0.35, 8.8),
                    new THREE.MeshBasicMaterial({ color: 0xfee440, transparent: true, opacity: 0.22, wireframe: true })
                );
                scene.add(mesh);
                checkpointMeshes.set(cp.label, mesh);
            }
            mesh.position.set(0, to3DY(cp.y), 0);
            mesh.material.opacity = cp.passed ? 0.08 : 0.28;
        }
        checkpointMeshes.forEach((mesh, lbl) => {
            if (!seen.has(lbl)) {
                scene.remove(mesh);
                checkpointMeshes.delete(lbl);
            }
        });
    }

    function syncParticlesAndDropGuide() {
        // Drop-light beam & landing target ring
        if (player && !player.isDead && typeof findLandingShadow === 'function') {
            const hit = findLandingShadow(player);
            if (hit) {
                const px = to3DX(player.x + player.w * 0.5);
                const pyTop = to3DY(player.y + player.h);
                const pyBot = to3DY(hit.y - 2);
                const pz = to3DZ(player.z);
                const h = Math.max(0.1, pyTop - pyBot);

                dropBeam.visible = h > 0.3;
                dropBeam.scale.set(1, h, 1);
                dropBeam.position.set(px, pyBot + h * 0.5, pz);

                dropReticle.visible = true;
                dropReticle.position.set(px, pyBot + 0.06, pz);
            } else {
                dropBeam.visible = false;
                dropReticle.visible = false;
            }
        } else {
            dropBeam.visible = false;
            dropReticle.visible = false;
        }

        // Particles
        for (let i = 0; i < particlePool.length; i++) {
            const pm = particlePool[i];
            if (i < particles.length) {
                const pt = particles[i];
                pm.visible = true;
                pm.position.set(to3DX(pt.x), to3DY(pt.y), to3DZ(pt.z || 0));
                pm.material.color.set(pt.color);
                pm.material.opacity = clamp(pt.life / (pt.maxLife || 1), 0, 1);
                const sc = clamp(pt.size * 0.35, 0.4, 2.2);
                pm.scale.set(sc, sc, sc);
            } else {
                pm.visible = false;
            }
        }

        // Shockwaves
        for (let i = 0; i < shockwavePool.length; i++) {
            const sm = shockwavePool[i];
            if (i < shockwaves.length) {
                const sw = shockwaves[i];
                sm.visible = true;
                sm.position.set(to3DX(sw.x), to3DY(sw.y - 4), to3DZ(sw.z));
                const sc = sw.r * SCALE_3D;
                sm.scale.set(sc, sc, 1);
                sm.material.color.set(sw.color);
                sm.material.opacity = clamp(sw.life, 0, 1);
            } else {
                sm.visible = false;
            }
        }
    }

    function clearWorldMeshes() {
        platformMeshes.forEach((m) => scene.remove(m));
        platformMeshes.clear();
        npcMeshes.forEach((m) => scene.remove(m));
        npcMeshes.clear();
        checkpointMeshes.forEach((m) => scene.remove(m));
        checkpointMeshes.clear();
        if (playerRig) {
            if (playerRig.userData.scarfMesh) scene.remove(playerRig.userData.scarfMesh);
            scene.remove(playerRig);
            playerRig = null;
        }
        if (oppRig) {
            scene.remove(oppRig);
            oppRig = null;
        }
        if (dropBeam) dropBeam.visible = false;
        if (dropReticle) dropReticle.visible = false;
        particlePool.forEach((p) => { p.visible = false; });
        shockwavePool.forEach((s) => { s.visible = false; });
    }

    function clearLobbyMeshes() {
        lobbyRigs.forEach((r) => scene.remove(r));
        lobbyRigs = [];
        lobbyPropMeshes.forEach((m) => scene.remove(m));
        lobbyPropMeshes = [];
        lobbyRingMeshes.forEach((m) => scene.remove(m));
        lobbyRingMeshes = [];
    }

    function init() {
        if (typeof THREE === 'undefined') return false;
        const webglCanvas = document.getElementById('webglCanvas');
        if (!webglCanvas) return false;

        try {
            renderer = new THREE.WebGLRenderer({
                canvas: webglCanvas,
                antialias: true,
                powerPreference: 'high-performance'
            });
            renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
            renderer.setSize(window.innerWidth, window.innerHeight, false);
            renderer.outputEncoding = THREE.sRGBEncoding;
            renderer.toneMapping = THREE.ACESFilmicToneMapping;
            renderer.toneMappingExposure = 1.18;
            renderer.shadowMap.enabled = true;
            renderer.shadowMap.type = THREE.PCFSoftShadowMap;

            scene = new THREE.Scene();
            camera = new THREE.PerspectiveCamera(46, window.innerWidth / Math.max(1, window.innerHeight), 0.5, 240);

            hemiLight = new THREE.HemisphereLight(0xffeedd, 0x1a1033, 0.9);
            scene.add(hemiLight);

            sunLight = new THREE.DirectionalLight(0xfff1d6, 1.35);
            sunLight.castShadow = true;
            sunLight.shadow.mapSize.width = 1024;
            sunLight.shadow.mapSize.height = 1024;
            sunLight.shadow.camera.near = 2;
            sunLight.shadow.camera.far = 70;
            sunLight.shadow.camera.left = -15;
            sunLight.shadow.camera.right = 15;
            sunLight.shadow.camera.top = 18;
            sunLight.shadow.camera.bottom = -18;
            sunLight.shadow.bias = -0.001;
            scene.add(sunLight);
            scene.add(sunLight.target);

            playerLight = new THREE.PointLight(0x00f5d4, 1.4, 16);
            scene.add(playerLight);

            createTextures();
            buildEnvironment();
            initParticlesAndDropGuide();

            ready = true;
            return true;
        } catch (e) {
            ready = false;
            return false;
        }
    }

    function isReady() {
        return ready;
    }

    function resize() {
        if (!ready || !renderer || !camera) return;
        const w = window.innerWidth;
        const h = Math.max(1, window.innerHeight);
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
        renderer.setSize(w, h, false);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
    }

    function renderGame() {
        if (!ready || !player) return;
        clearLobbyMeshes();

        const st = STAGES[currentStageIndex] || STAGES[0];
        const targetY = to3DY(cameraY + WORLD_H * 0.46);
        const focusX = to3DX(player.x + player.w * 0.5);
        const focusZ = to3DZ(player.z || 0);

        updateSkyAndLighting(st, targetY, focusX, focusZ);
        syncCamera(focusX, targetY, focusZ);

        const activeTop = cameraY - 160;
        const activeBottom = cameraY + WORLD_H + 120;
        syncPlatforms(st.theme || 'towers', activeTop, activeBottom);
        syncNPCs(activeTop, activeBottom);
        syncCheckpoints(activeTop, activeBottom);

        // Local Acrobat Rig
        if (!playerRig || playerRig.userData.acrobatId !== player.acrobatId) {
            if (playerRig) {
                if (playerRig.userData.scarfMesh) scene.remove(playerRig.userData.scarfMesh);
                scene.remove(playerRig);
            }
            playerRig = createAcrobatRig(player.acrobatId, false);
            scene.add(playerRig);
            scene.add(playerRig.userData.scarfMesh);
        }
        updateAcrobatRig(playerRig, player, false);

        // Opponent Acrobat Rig
        if (opponentData) {
            if (!oppRig || oppRig.userData.acrobatId !== (opponentData.acrobatId || 'neo')) {
                if (oppRig) scene.remove(oppRig);
                oppRig = createAcrobatRig(opponentData.acrobatId || 'neo', true);
                scene.add(oppRig);
            }
            updateAcrobatRig(oppRig, oppRender, true);
        } else if (oppRig) {
            oppRig.visible = false;
        }

        syncParticlesAndDropGuide();
        renderer.render(scene, camera);
    }

    function renderLobby(demoProps) {
        if (!ready) return;
        clearWorldMeshes();

        const st = STAGES[selectedStartStage] || STAGES[0];
        const themeName = st.theme || 'towers';
        const targetY = to3DY(WORLD_H * 0.46);

        updateSkyAndLighting(st, targetY, Math.sin(lobbyTime * 0.01) * 1.4, 0);
        camera.position.set(Math.sin(lobbyTime * 0.01) * 1.5 + 5.8, targetY + 5.5, 22.5);
        camera.lookAt(0, targetY + 0.6, 0);

        // Build or refresh demo 3D props
        if (lobbyPropMeshes.length !== demoProps.length || (lobbyPropMeshes[0] && lobbyPropMeshes[0].userData.theme !== themeName)) {
            lobbyPropMeshes.forEach((m) => scene.remove(m));
            lobbyPropMeshes = [];
            for (let i = 0; i < demoProps.length; i++) {
                const p = demoProps[i];
                const m = buildPlatformMesh(p, themeName);
                m.position.set(to3DX(p.x + p.w * 0.5), to3DY(p.y + p.h * 0.5), to3DZ(p.z));
                scene.add(m);
                lobbyPropMeshes.push(m);
            }
        }

        // Demo Rings
        if (lobbyRingMeshes.length !== lobbyRings.length) {
            lobbyRingMeshes.forEach((m) => scene.remove(m));
            lobbyRingMeshes = [];
            for (let i = 0; i < lobbyRings.length; i++) {
                const m = buildNPCMesh({ kind: 'ring' });
                scene.add(m);
                lobbyRingMeshes.push(m);
            }
        }
        for (let i = 0; i < lobbyRings.length; i++) {
            const r = lobbyRings[i];
            lobbyRingMeshes[i].position.set(to3DX(r.x), to3DY(r.y), to3DZ(r.z));
            lobbyRingMeshes[i].rotation.y = r.rot;
        }

        // Demo Acrobats
        if (lobbyRigs.length !== lobbyAcrobats.length) {
            lobbyRigs.forEach((r) => scene.remove(r));
            lobbyRigs = [];
            for (let i = 0; i < lobbyAcrobats.length; i++) {
                const r = createAcrobatRig(lobbyAcrobats[i].acrobatId, false);
                scene.add(r);
                lobbyRigs.push(r);
            }
        }
        for (let i = 0; i < lobbyAcrobats.length; i++) {
            const a = lobbyAcrobats[i];
            updateAcrobatRig(lobbyRigs[i], a, true);
        }

        renderer.render(scene, camera);
    }

    function projectToScreen(wx, wy, wz = 0) {
        if (!ready || !camera) return { x: 0, y: 0, s: 1, persp: 1, depth: 0 };
        tmpVec.set(to3DX(wx), to3DY(wy), to3DZ(wz));
        tmpVec.project(camera);
        const sx = (tmpVec.x * 0.5 + 0.5) * viewport.viewW;
        const sy = (-tmpVec.y * 0.5 + 0.5) * viewport.viewH;
        const dist = camera.position.distanceTo(new THREE.Vector3(to3DX(wx), to3DY(wy), to3DZ(wz)));
        const persp = clamp(24 / Math.max(8, dist), 0.65, 1.45);
        return {
            x: sx,
            y: sy,
            s: persp * viewport.scale,
            persp: persp,
            depth: wz
        };
    }

    function raycastWorldX(clientX, targetWorldZ = 0) {
        if (!ready || !camera || !raycaster) {
            return (clientX - viewport.offsetX) / viewport.scale + camX;
        }
        const ndcX = (clientX / Math.max(1, viewport.viewW)) * 2 - 1;
        tmpNdc.set(ndcX, 0);
        raycaster.setFromCamera(tmpNdc, camera);
        tmpPlane.constant = -to3DZ(targetWorldZ);
        if (raycaster.ray.intersectPlane(tmpPlane, tmpHit)) {
            return clamp(tmpHit.x / SCALE_3D + WORLD_W * 0.5, -15, WORLD_W + 15);
        }
        return WORLD_W * 0.5;
    }

    return {
        init,
        isReady,
        resize,
        renderGame,
        renderLobby,
        clearWorldMeshes,
        projectToScreen,
        raycastWorldX
    };
})();
