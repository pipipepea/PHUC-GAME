// URL Google Apps Script chính thức
const GOOGLE_SHEET_URL = "https://script.google.com/macros/s/AKfycbxZrYN0690PqOrQddeOEsjoR9xvT-RAm__pKJ_sznSlKWKyoeyR9-yrnx4ivAxgS6BDSw/exec";

const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

// Unified 3D World-Space Constants
const WORLD_W = 420;
const WORLD_H = 740;
const PLATFORM_W = 84;
const PLATFORM_H = 16;
const ACROBAT_W = 30;
const ACROBAT_H = 38;
const DEPTH_LANES = [-115, 0, 115];
const DEPTH_NAMES = ['GẦN', 'GIỮA', 'SÂU'];

// Three.js WebGL 3D Coordinate Mapping (1 Three.js meter = 25 world px)
const SCALE_3D = 0.04;
function to3DX(wx) { return (wx - WORLD_W * 0.5) * SCALE_3D; }
function to3DY(wy) { return (WORLD_H - wy) * SCALE_3D; }
function to3DZ(wz) { return -(wz || 0) * 0.038; }

const gravity = 0.305;
const baseJump = 11.5;
const MIN_JUMP = 8.4;
const FIXED_DT = 1000 / 60;
const GAME_SPEED = 0.75;
const MAX_PARTICLES = 180;

// Stylized Acrobat Character Roster
const ACROBATS = {
    neo: {
        id: 'neo',
        name: 'PARKOUR NEO',
        style: 'WALL-FLIP & SPIN',
        primary: '#00f5d4',
        secondary: '#ff5e7e',
        scarf: '#ff9f1c',
        agility: 88,
        trick: 88,
        bounce: 86,
        accelMult: 1.02,
        jumpMult: 1.0,
        dashCd: 78,
        dashSpeed: 14.4,
        depthSpeed: 0.25
    },
    shinobi: {
        id: 'shinobi',
        name: 'AERO SHINOBI',
        style: '3D SHADOW LEAP',
        primary: '#c77dff',
        secondary: '#ff2a85',
        scarf: '#00f5d4',
        agility: 96,
        trick: 100,
        bounce: 84,
        accelMult: 1.12,
        jumpMult: 0.99,
        dashCd: 62,
        dashSpeed: 15.6,
        depthSpeed: 0.35
    },
    bboy: {
        id: 'bboy',
        name: 'SKY BREAKER',
        style: 'POWER STUNT',
        primary: '#fee440',
        secondary: '#38ef7d',
        scarf: '#ff2e4c',
        agility: 84,
        trick: 92,
        bounce: 100,
        accelMult: 0.98,
        jumpMult: 1.06,
        dashCd: 84,
        dashSpeed: 13.8,
        depthSpeed: 0.25
    }
};

// 4 AAAA Urban Parkour Worlds
const STAGES = [
    {
        id: 1,
        theme: 'towers',
        name: "STAGE 1: SKYLINE TOWERS",
        shortName: "🏙️ TÒA NHÀ",
        skyTop: "#120a2a",
        skyMid: "#4f1c51",
        skyBottom: "#ff7a59",
        sunTop: "#fee440",
        sunBottom: "#ff4d6d",
        gridColor: "#ff9f1c",
        fogColor: "#2d1438",
        mountainFar: "#24143e",
        mountainNear: "#170b2b",
        topColor: "#e2e8f0",
        frontColor: "#475569",
        sideColor: "#1e293b",
        accentColor: "#fee440",
        weather: "dust"
    },
    {
        id: 2,
        theme: 'cars',
        name: "STAGE 2: HIGHWAY OVERPASS",
        shortName: "🚗 NÓC XE",
        skyTop: "#0a192f",
        skyMid: "#1e3a5f",
        skyBottom: "#f77f00",
        sunTop: "#fff3b0",
        sunBottom: "#f77f00",
        gridColor: "#ff9f1c",
        fogColor: "#162a45",
        mountainFar: "#122640",
        mountainNear: "#0b172a",
        topColor: "#ff9f1c",
        frontColor: "#d62828",
        sideColor: "#780000",
        accentColor: "#00f5d4",
        weather: "spark"
    },
    {
        id: 3,
        theme: 'containers',
        name: "STAGE 3: CARGO PORT & RAIL",
        shortName: "🚢 CẢNG TÀU",
        skyTop: "#09203f",
        skyMid: "#24557a",
        skyBottom: "#f4a261",
        sunTop: "#fff1d0",
        sunBottom: "#e76f51",
        gridColor: "#00b4d8",
        fogColor: "#163852",
        mountainFar: "#143554",
        mountainNear: "#0d233a",
        topColor: "#0096c7",
        frontColor: "#005f73",
        sideColor: "#003845",
        accentColor: "#fee440",
        weather: "leaf"
    },
    {
        id: 4,
        theme: 'parkour',
        name: "STAGE 4: CYBER PARKOUR",
        shortName: "🤸 PARKOUR",
        skyTop: "#05020d",
        skyMid: "#1b0736",
        skyBottom: "#7209b7",
        sunTop: "#00f5d4",
        sunBottom: "#ff2a85",
        gridColor: "#00f5d4",
        fogColor: "#130629",
        mountainFar: "#14092b",
        mountainNear: "#0b041a",
        topColor: "#f8fafc",
        frontColor: "#ff2e4c",
        sideColor: "#9d0208",
        accentColor: "#00f5d4",
        weather: "spark"
    }
];

const STYLE_RANKS = [
    { min: 0, rank: 'D', color: '#94a3b8' },
    { min: 30, rank: 'C', color: '#38ef7d' },
    { min: 70, rank: 'B', color: '#00f5d4' },
    { min: 120, rank: 'A', color: '#fee440' },
    { min: 180, rank: 'S', color: '#ff9f1c' },
    { min: 260, rank: 'SS', color: '#ff5e7e' },
    { min: 360, rank: 'SSS', color: '#c77dff' }
];

const FACE_EMOJIS = ["😎", "🤠", "🤩", "😈", "🥳", "🤖", "🥶", "😡", "🔥", "⚡", "🌀", "🦊"];

// Viewport Transform State
const viewport = {
    viewW: window.innerWidth,
    viewH: window.innerHeight,
    dpr: Math.min(window.devicePixelRatio || 1, 2),
    scale: 1,
    offsetX: 0,
    offsetY: 0
};

function computeViewport() {
    viewport.viewW = window.innerWidth;
    viewport.viewH = window.innerHeight;
    viewport.dpr = Math.min(window.devicePixelRatio || 1, 2);
    viewport.scale = Math.min(viewport.viewW / WORLD_W, viewport.viewH / WORLD_H);
    viewport.offsetX = (viewport.viewW - WORLD_W * viewport.scale) / 2;
    viewport.offsetY = viewport.viewH - WORLD_H * viewport.scale;

    canvas.width = Math.floor(viewport.viewW * viewport.dpr);
    canvas.height = Math.floor(viewport.viewH * viewport.dpr);
    canvas.style.width = viewport.viewW + "px";
    canvas.style.height = viewport.viewH + "px";

    if (typeof Renderer3D !== 'undefined' && Renderer3D.isReady()) {
        Renderer3D.resize();
    }
}

// 3D Camera State & Projection (Delegates to WebGL Camera when ready)
let cameraY = 0;
let camX = 0;
let camZ = 0;
let camBank = 0;
let cameraMode = parseInt(localStorage.getItem('neonCamMode'), 10) === 1 ? 1 : 0;

function project3D(wx, wy, wz = 0) {
    if (typeof Renderer3D !== 'undefined' && Renderer3D.isReady()) {
        return Renderer3D.projectToScreen(wx, wy, wz);
    }
    const focal = 540;
    const relZ = wz - camZ;
    const persp = focal / Math.max(200, focal + relZ);
    const dx = (wx - WORLD_W * 0.5) - camX;
    const depthYShift = relZ * -0.14;
    const dy = ((wy + depthYShift) - cameraY) - WORLD_H * 0.5;
    return {
        x: viewport.offsetX + (WORLD_W * 0.5 + dx * persp) * viewport.scale,
        y: viewport.offsetY + (WORLD_H * 0.5 + dy * persp) * viewport.scale,
        s: persp * viewport.scale,
        persp: persp,
        depth: relZ
    };
}

function screenToWorldX(sx) {
    if (typeof Renderer3D !== 'undefined' && Renderer3D.isReady()) {
        return Renderer3D.raycastWorldX(sx, player ? player.z : 0);
    }
    return (sx - viewport.offsetX) / viewport.scale + camX;
}

// Math & Color Helpers
function clamp(v, min, max) {
    return v < min ? min : (v > max ? max : v);
}

function lerp(a, b, t) {
    return a + (b - a) * t;
}

function hexToRgb(hex) {
    const clean = hex.replace('#', '');
    const num = parseInt(clean, 16);
    return {
        r: (num >> 16) & 255,
        g: (num >> 8) & 255,
        b: num & 255
    };
}

function lerpColor(hexA, hexB, t) {
    const a = hexToRgb(hexA);
    const b = hexToRgb(hexB);
    const r = Math.round(lerp(a.r, b.r, t));
    const g = Math.round(lerp(a.g, b.g, t));
    const bl = Math.round(lerp(a.b, b.b, t));
    return `rgb(${r},${g},${bl})`;
}

function LCG(seed) {
    let s = (Math.floor(seed) >>> 0) || 123456;
    return function () {
        s = (s * 1664525 + 1013904223) % 4294967296;
        return s / 4294967296;
    };
}

// Persistent Profile, Acrobat & Parkour District Selection
let myName = localStorage.getItem('neonJumperName') || '';
let myHighScore = parseInt(localStorage.getItem('neonJumperHighScore'), 10) || 0;
let myBestCombo = parseInt(localStorage.getItem('neonRallyBestCombo'), 10) || 0;
let savedAcrobat = localStorage.getItem('neonAcrobatId') || 'neo';
let selectedAcrobatId = ACROBATS[savedAcrobat] ? savedAcrobat : 'neo';
let savedStage = parseInt(localStorage.getItem('neonStartStage'), 10);
let selectedStartStage = (savedStage >= 0 && savedStage < STAGES.length) ? savedStage : 0;

function getAcrobatSpec(id = selectedAcrobatId) {
    return ACROBATS[id] || ACROBATS.neo;
}

const generateId = () => Math.random().toString(36).substring(2, 8).toUpperCase();
let myPeerId = generateId();
let peer = null;
let conn = null;
let isManualHomeReturn = false;
let opponentData = null;
let oppRender = {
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

// Audio / Mic State
let audioContext = null;
let analyser = null;
let microphone = null;
let dataArray = null;
let micPermissionGranted = false;

// Lobby Animation State (3D Parkour Demo)
let lobbyAnimId = 0;
let isLobby = true;
let lobbyTime = 0;
let lobbyAcrobats = [
    { x: 105, y: 540, z: -105, vy: -7.5, vx: 1.45, acrobatId: 'neo', emoji: "😎", rotX: 0, rotY: 0, rotZ: 0, pose: 'tuck' },
    { x: 210, y: 495, z: 0, vy: -6.2, vx: -1.3, acrobatId: 'shinobi', emoji: "🦊", rotX: 0, rotY: 0, rotZ: 0, pose: 'corkscrew' },
    { x: 315, y: 530, z: 105, vy: -8.1, vx: 1.55, acrobatId: 'bboy', emoji: "🤩", rotX: 0, rotY: 0, rotZ: 0, pose: 'glide' }
];
let lobbyRings = [
    { x: 140, y: 245, z: -70, rot: 0 },
    { x: 285, y: 185, z: 75, rot: 1.5 }
];

// Core Gameplay State
let player = null;
let platforms = [];
let npcs = [];
let checkpoints = [];
let shockwaves = [];
let railFlash = { left: 0, right: 0 };

let score = 0;
let combo = 0;
let maxCombo = 0;
let styleScore = 0;
let styleRank = 'D';
let styleDecayTimer = 0;
let lastTrickType = '';
let lastLandedPlatformId = -1;
let currentStageIndex = selectedStartStage;
let currentTheme = Object.assign({}, STAGES[selectedStartStage]);

let isGameOver = false;
let gameLoopId = 0;
let useGyro = false;
let gyroGamma = 0;
let gyroSupported = false;

let screenShake = 0;
let hitstopFrames = 0;
let slowTime = 0;
let micTimeRemaining = 0;
let micLevel = 0;

let particles = [];
let trailPoints = [];
let floatingTexts = [];
let weatherParticles = [];

// Endless Map & NPC Generation State
let mapRng = null;
let npcRng = null;
let highestPlatformY = 0;
let highestNpcY = 0;
let nextCheckpointY = -1950;
let checkpointNum = 1;
let generatedCount = 0;
let simJump = baseJump;
let simScore = 0;
let nextPlatformId = 1;
let nextNpcId = 1;

// Loop & Input State
let lastFrameTime = performance.now();
let accumulator = 0;
let networkTimer = 0;
let lastDisplayedSwordSec = -1;
let isSoloMode = false;
let keys = { left: false, right: false };
let inputMode = 'pointer';
