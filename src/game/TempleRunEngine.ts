import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { soundEngine } from './audio';
import { getCharacterById, getCostumeForCharacter } from './characters';
import { getKingdomById, KINGDOMS } from './kingdoms';
import {
  buildExplorerMesh,
  buildGuardianMesh,
  createStoneTrackTexture,
  ExplorerAnimState,
  ExplorerRig,
  GuardianRig,
  updateExplorerPose,
  updateGuardianPose,
} from './models';
import {
  ActivePowerUpState,
  ChallengeDefinition,
  GameMode,
  GameSettings,
  HudTelemetry,
  KingdomDefinition,
  KingdomId,
  ObstacleKind,
  PowerUpType,
  RunResult,
  SaveGameData,
} from './types';

type Heading = 0 | 1 | 2 | 3; // 0: -Z, 1: +X, 2: +Z, 3: -X

const LANE_POSITIONS = [-2.2, 0, 2.2];
const TRACK_WIDTH = 6.8;
const STRAIGHT_LEN = 26;
const TURN_LEN = 7.2;

// Pre-allocated scratch math objects (Zero GC in render loop)
const _vForward = new THREE.Vector3();
const _vRight = new THREE.Vector3();
const _vPlayerWorld = new THREE.Vector3();
const _vGuardianWorld = new THREE.Vector3();
const _vCamTarget = new THREE.Vector3();
const _vCamPos = new THREE.Vector3();
const _vScratch = new THREE.Vector3();
const _vScratch2 = new THREE.Vector3();

function setDirVectors(heading: Heading, outForward: THREE.Vector3, outRight: THREE.Vector3) {
  switch (heading) {
    case 0:
      outForward.set(0, 0, -1);
      outRight.set(1, 0, 0);
      break;
    case 1:
      outForward.set(1, 0, 0);
      outRight.set(0, 0, 1);
      break;
    case 2:
      outForward.set(0, 0, 1);
      outRight.set(-1, 0, 0);
      break;
    case 3:
      outForward.set(-1, 0, 0);
      outRight.set(0, 0, -1);
      break;
  }
}

function headingToYaw(heading: Heading): number {
  switch (heading) {
    case 0:
      return 0;
    case 1:
      return -Math.PI / 2;
    case 2:
      return Math.PI;
    case 3:
      return Math.PI / 2;
  }
}

interface ObstacleInstance {
  id: number;
  kind: ObstacleKind;
  sLocal: number;
  length: number;
  lanes: number[]; // blocked lanes (-1,0,1)
  requiresJump?: boolean;
  requiresSlide?: boolean;
  mesh: THREE.Object3D;
  dynamicMesh?: THREE.Object3D;
  dynamicMesh2?: THREE.Object3D;
  hitResolved: boolean;
  passed: boolean;
  phaseOffset: number;
}

interface CollectibleInstance {
  id: number;
  kind: 'coin' | 'gem' | 'artifact' | 'powerup';
  powerUpType?: PowerUpType;
  sLocal: number;
  laneX: number;
  y: number;
  mesh: THREE.Object3D;
  collected: boolean;
  worldPos: THREE.Vector3;
}

interface TrackSegment {
  index: number;
  origin: THREE.Vector3;
  heading: Heading;
  length: number;
  kind: 'straight' | 'turn_left' | 'turn_right';
  targetHeading: Heading;
  group: THREE.Group;
  obstacles: ObstacleInstance[];
  collectibles: CollectibleInstance[];
  kingdomId: KingdomId;
}

export interface EngineCallbacks {
  onTelemetry: (hud: HudTelemetry) => void;
  onRunEnd: (result: RunResult) => void;
}

export interface StartRunConfig {
  mode: GameMode;
  kingdom: KingdomId;
  challenge?: ChallengeDefinition;
  saveData: SaveGameData;
  useHeadstart?: boolean;
}

export class TempleRunEngine {
  private container: HTMLElement;
  private callbacks: EngineCallbacks;

  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private keyLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private isSoftwareGl: boolean;

  private frameId = 0;
  private destroyed = false;
  private clock = new THREE.Clock();
  private lastHudEmit = 0;

  // Mode: 'menu_backdrop' | 'cinematic' | 'playing' | 'paused' | 'ended'
  private engineMode: 'menu_backdrop' | 'cinematic' | 'playing' | 'paused' | 'ended' = 'menu_backdrop';

  // Run Config & State
  private runConfig: StartRunConfig | null = null;
  private activeKingdom: KingdomDefinition = KINGDOMS[0];
  private settings: GameSettings;

  // World & Track
  private worldGroup = new THREE.Group();
  private segments: TrackSegment[] = [];
  private nextSegmentOrigin = new THREE.Vector3(0, 0, 0);
  private nextSegmentHeading: Heading = 0;
  private nextSegmentIndex = 0;
  private turnBalance = 0;
  private obstacleIdCounter = 1;
  private collectibleIdCounter = 1;
  private trackTextures = new Map<KingdomId, THREE.CanvasTexture>();

  // Ambient particles
  private ambientParticles: THREE.Points | null = null;
  private ambientPositions: Float32Array | null = null;

  // Actors
  private explorerRig: ExplorerRig | null = null;
  private guardianRig: GuardianRig | null = null;
  private relicAltarGroup: THREE.Group | null = null;

  // Player Physics & State
  private currentSegArrayIdx = 0;
  private segProgress = 2; // s along current segment
  private currentLane = 0; // -1, 0, 1
  private laneX = 0;
  private playerY = 0;
  private velY = 0;
  private jumpsUsed = 0;
  private slideTimer = 0;
  private stumbleTimer = 0;
  private invulnTimer = 0;
  private specialMoveTimer = 0;
  private specialMoveType: 'wall_run_left' | 'wall_run_right' | 'rope_swing' | 'zipline' | 'climb' | null = null;
  private bufferedTurn: { dir: -1 | 1; timer: number } | null = null;

  // Gameplay Telemetry
  private distance = 0;
  private score = 0;
  private coins = 0;
  private gems = 0;
  private artifacts = 0;
  private obstaclesDodged = 0;
  private health = 3;
  private maxHealth = 3;
  private baseSpeed = 14;
  private currentSpeed = 14;
  private sprintTimer = 0;
  private timeRemaining: number | null = null;
  private damageTaken = false;

  // Power-ups & Special
  private activePowerUps = new Map<PowerUpType, { remaining: number; duration: number }>();
  private specialCharge = 0;
  private specialActiveTimer = 0;
  private actionPrompt: string | null = null;
  private actionPromptTimer = 0;

  // Guardian AI State
  private guardianDistance = 12; // meters behind player
  private guardianState: 'STALKING' | 'SURGING' | 'ROARING' | 'ATTACK_SLAM' = 'STALKING';
  private guardianAttackCooldown = 7;
  private guardianAnimTime = 0;

  // Camera & Cinematics
  private cameraYaw = 0;
  private cameraShakeTimer = 0;
  private cameraShakeIntensity = 0;
  private cinematicTimer = 0;
  private cinematicDuration = 3.6;
  private cinematicPhase: 'intro' | 'victory' = 'intro';
  private animTime = 0;
  private footstepAccum = 0;

  // Shared Geometries & Materials
  private coinGeo = new THREE.CylinderGeometry(0.32, 0.32, 0.09, 14);
  private coinMat = new THREE.MeshStandardMaterial({
    color: 0xfbbf24,
    emissive: 0xd97706,
    emissiveIntensity: 0.35,
    metalness: 0.9,
    roughness: 0.2,
  });
  private gemGeo = new THREE.OctahedronGeometry(0.36, 0);
  private gemMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0284c7,
    emissiveIntensity: 0.75,
    metalness: 0.3,
    roughness: 0.1,
  });
  private artifactGeo = new THREE.TorusKnotGeometry(0.32, 0.1, 48, 8);
  private artifactMat = new THREE.MeshStandardMaterial({
    color: 0xfef08a,
    emissive: 0xf59e0b,
    emissiveIntensity: 1.1,
    metalness: 0.95,
    roughness: 0.15,
  });

  // Bound event listeners
  private resizeObserver: ResizeObserver;
  private handleKeyDownBound: (e: KeyboardEvent) => void;
  private touchStartX = 0;
  private touchStartY = 0;
  private touchActive = false;

  constructor(container: HTMLElement, settings: GameSettings, callbacks: EngineCallbacks) {
    this.container = container;
    this.settings = settings;
    this.callbacks = callbacks;

    // Detect software WebGL per Three.js skill directive
    this.isSoftwareGl = (() => {
      const gl = document.createElement('canvas').getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl && settings.graphicsQuality === 'high',
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, settings.graphicsQuality === 'high' ? 2 : 1.35)
    );
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);

    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(
      62,
      (container.clientWidth || window.innerWidth) / (container.clientHeight || window.innerHeight),
      0.1,
      240
    );

    // Mandatory studio environment map via RoomEnvironment
    const pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    pmremGenerator.dispose();

    // Lighting rig (warm key + cool/ground hemisphere + fog)
    this.hemiLight = new THREE.HemisphereLight(0x7dd3fc, 0x1e3a28, 1.0);
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight(0xffe4b5, 2.3);
    this.keyLight.position.set(18, 32, 16);
    this.keyLight.castShadow = !this.isSoftwareGl;
    this.keyLight.shadow.mapSize.width = 1024;
    this.keyLight.shadow.mapSize.height = 1024;
    this.keyLight.shadow.camera.near = 2;
    this.keyLight.shadow.camera.far = 90;
    const d = 24;
    this.keyLight.shadow.camera.left = -d;
    this.keyLight.shadow.camera.right = d;
    this.keyLight.shadow.camera.top = d;
    this.keyLight.shadow.camera.bottom = -d;
    this.keyLight.shadow.bias = -0.0005;
    this.keyLight.shadow.normalBias = 0.02;
    this.scene.add(this.keyLight);
    this.scene.add(this.keyLight.target);

    this.scene.add(this.worldGroup);

    // Pre-generate procedural stone textures for all 6 kingdoms
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    for (const k of KINGDOMS) {
      this.trackTextures.set(
        k.id,
        createStoneTrackTexture(
          k.palette.stoneHex,
          k.palette.trimHex,
          k.palette.accentEmissiveHex,
          maxAniso,
          k.footstepSurface
        )
      );
    }

    // Build ambient floating particles
    this.initAmbientParticles();

    // WebGL context loss guard
    this.renderer.domElement.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
    });

    // Resize handling
    this.resizeObserver = new ResizeObserver(() => this.onResize());
    this.resizeObserver.observe(container);

    // Keyboard & Touch input
    this.handleKeyDownBound = (e) => this.onKeyDown(e);
    window.addEventListener('keydown', this.handleKeyDownBound);

    const canvas = this.renderer.domElement;
    canvas.addEventListener('touchstart', this.onTouchStart, { passive: true });
    canvas.addEventListener('touchmove', this.onTouchMove, { passive: true });
    canvas.addEventListener('touchend', this.onTouchEnd, { passive: true });
    canvas.addEventListener('mousedown', this.onMouseDown);
    canvas.addEventListener('mouseup', this.onMouseUp);

    // Initial menu backdrop scene
    this.setupMenuBackdrop(KingdomId.JUNGLE, 'kaelen', 'kaelen_classic');

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.clock.start();
    this.tick();
  }

  private initAmbientParticles() {
    const count = 220;
    const geo = new THREE.BufferGeometry();
    this.ambientPositions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      this.ambientPositions[i * 3] = (Math.random() - 0.5) * 44;
      this.ambientPositions[i * 3 + 1] = Math.random() * 14;
      this.ambientPositions[i * 3 + 2] = (Math.random() - 0.5) * 54;
    }
    geo.setAttribute('position', new THREE.BufferAttribute(this.ambientPositions, 3));
    const mat = new THREE.PointsMaterial({
      color: 0xa7f3d0,
      size: 0.18,
      transparent: true,
      opacity: 0.65,
    });
    this.ambientParticles = new THREE.Points(geo, mat);
    this.scene.add(this.ambientParticles);
  }

  private onResize() {
    if (this.destroyed) return;
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  public updateSettings(settings: GameSettings) {
    this.settings = settings;
    soundEngine.updateSettings(settings);
    if (!this.isSoftwareGl) {
      this.renderer.setPixelRatio(
        Math.min(window.devicePixelRatio, settings.graphicsQuality === 'high' ? 2 : 1.35)
      );
    }
  }

  public applyKingdomAtmosphere(kingdomId: KingdomId) {
    const kingdom = getKingdomById(kingdomId);
    this.activeKingdom = kingdom;
    const p = kingdom.palette;

    this.scene.background = new THREE.Color(p.skyHex);
    this.scene.fog = new THREE.FogExp2(p.fogHex, p.fogDensity);
    this.keyLight.color.setHex(p.keyLightHex);
    this.keyLight.intensity = p.keyIntensity;
    this.hemiLight.color.setHex(p.hemiSkyHex);
    this.hemiLight.groundColor.setHex(p.hemiGroundHex);
    this.hemiLight.intensity = p.hemiIntensity;

    if (this.ambientParticles) {
      (this.ambientParticles.material as THREE.PointsMaterial).color.setHex(p.ambientParticleHex);
    }
  }

  public setupMenuBackdrop(kingdomId: KingdomId, charId: string, costumeId?: string) {
    this.engineMode = 'menu_backdrop';
    this.clearWorld();
    this.applyKingdomAtmosphere(kingdomId);

    // Spawn explorer on scenic temple bridge
    const char = getCharacterById(charId);
    const costume = getCostumeForCharacter(charId, costumeId);
    this.explorerRig = buildExplorerMesh(char, costume);
    this.explorerRig.root.position.set(0, 0, -4);
    this.scene.add(this.explorerRig.root);

    // Spawn Altar + Guardian silhouette in background
    this.buildRelicAltar(new THREE.Vector3(0, 0, -14));
    this.guardianRig = buildGuardianMesh(this.activeKingdom.palette);
    this.guardianRig.root.position.set(0, 0, -24);
    this.scene.add(this.guardianRig.root);

    // Generate scenic road
    this.nextSegmentOrigin.set(0, 0, 10);
    this.nextSegmentHeading = 0;
    this.nextSegmentIndex = 0;
    for (let i = 0; i < 4; i++) {
      this.spawnStraightSegment(true);
    }
  }

  public startRun(config: StartRunConfig) {
    soundEngine.unlock();
    this.runConfig = config;
    this.settings = config.saveData.settings;
    this.clearWorld();
    this.applyKingdomAtmosphere(config.kingdom);

    const char = getCharacterById(config.saveData.selectedCharacterId);
    const costumeId = config.saveData.selectedCostumes[char.id];
    const costume = getCostumeForCharacter(char.id, costumeId);

    this.explorerRig = buildExplorerMesh(char, costume);
    this.scene.add(this.explorerRig.root);

    this.guardianRig = buildGuardianMesh(this.activeKingdom.palette);
    this.scene.add(this.guardianRig.root);

    // Reset physics & telemetry
    this.currentSegArrayIdx = 0;
    this.segProgress = 4;
    this.currentLane = 0;
    this.laneX = 0;
    this.playerY = 0;
    this.velY = 0;
    this.jumpsUsed = 0;
    this.slideTimer = 0;
    this.stumbleTimer = 0;
    this.invulnTimer = 0;
    this.specialMoveTimer = 0;
    this.specialMoveType = null;
    this.bufferedTurn = null;

    this.distance = 0;
    this.score = 0;
    this.coins = 0;
    this.gems = 0;
    this.artifacts = 0;
    this.obstaclesDodged = 0;
    this.health = 3;
    this.maxHealth = 3;
    this.baseSpeed = 14.5 * char.baseStats.agility;
    this.currentSpeed = this.baseSpeed;
    this.sprintTimer = 0;
    this.damageTaken = false;
    this.timeRemaining = config.mode === GameMode.CHALLENGE && config.challenge ? config.challenge.timeLimitSeconds : null;

    this.activePowerUps.clear();
    this.specialCharge = 35;
    this.specialActiveTimer = 0;
    this.actionPrompt = null;
    this.actionPromptTimer = 0;

    this.guardianDistance = 12;
    this.guardianState = 'STALKING';
    this.guardianAttackCooldown = 7;

    this.cameraYaw = 0;
    this.cameraShakeTimer = 0;

    // Build initial track
    this.nextSegmentOrigin.set(0, 0, 8);
    this.nextSegmentHeading = 0;
    this.nextSegmentIndex = 0;
    this.turnBalance = 0;

    for (let i = 0; i < 9; i++) {
      // First 2 segments are safe intro causeway
      const safe = i < 2;
      if (!safe && i % 4 === 3) {
        this.spawnTurnSegment();
      } else {
        this.spawnStraightSegment(safe);
      }
    }

    if (config.useHeadstart) {
      this.activatePowerUp(PowerUpType.SPEED_BOOST);
      this.activatePowerUp(PowerUpType.SHIELD);
      this.showPrompt('Relic Headstart Activated!');
    }

    // Build Relic Altar for intro cinematic
    this.buildRelicAltar(new THREE.Vector3(0, 0, -2));

    if (this.settings.cinematicsEnabled) {
      this.engineMode = 'cinematic';
      this.cinematicPhase = 'intro';
      this.cinematicTimer = 0;
      this.cinematicDuration = 3.6;
      soundEngine.playGuardianRoar();
    } else {
      this.engineMode = 'playing';
      if (this.relicAltarGroup) {
        this.scene.remove(this.relicAltarGroup);
        this.relicAltarGroup = null;
      }
    }

    soundEngine.setMusicContext(this.activeKingdom.id, 0.25);
    soundEngine.startMusic();
    this.emitHud();
  }

  public skipCinematic() {
    if (this.engineMode === 'cinematic' && this.cinematicPhase === 'intro') {
      this.engineMode = 'playing';
      if (this.relicAltarGroup) {
        this.scene.remove(this.relicAltarGroup);
        this.relicAltarGroup = null;
      }
      this.emitHud();
    }
  }

  public pauseGame() {
    if (this.engineMode === 'playing') {
      this.engineMode = 'paused';
      soundEngine.stopMusic();
    }
  }

  public resumeGame() {
    if (this.engineMode === 'paused') {
      this.engineMode = 'playing';
      this.clock.getDelta();
      soundEngine.startMusic();
    }
  }

  public useReviveTotem() {
    if (this.engineMode !== 'ended') return;
    this.engineMode = 'playing';
    this.health = 2;
    this.guardianDistance = 12;
    this.invulnTimer = 2.8;
    this.playerY = 0;
    this.velY = 0;
    this.activatePowerUp(PowerUpType.SHIELD);
    this.showPrompt('Revive Totem Activated!');
    soundEngine.playPowerUp();
    soundEngine.startMusic();
  }

  public stopToMenu(kingdomId: KingdomId, charId: string, costumeId?: string) {
    soundEngine.stopMusic();
    this.setupMenuBackdrop(kingdomId, charId, costumeId);
  }

  private buildRelicAltar(pos: THREE.Vector3) {
    if (this.relicAltarGroup) {
      this.scene.remove(this.relicAltarGroup);
    }
    const group = new THREE.Group();
    group.position.copy(pos);

    const stoneMat = new THREE.MeshStandardMaterial({
      color: this.activeKingdom.palette.trimHex,
      roughness: 0.75,
    });
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.2, 0.9, 8), stoneMat);
    base.position.y = 0.45;
    group.add(base);

    const relic = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.45, 0),
      new THREE.MeshStandardMaterial({
        color: 0xfde047,
        emissive: 0xf59e0b,
        emissiveIntensity: 1.5,
        metalness: 0.9,
        roughness: 0.1,
      })
    );
    relic.position.y = 1.45;
    group.add(relic);

    this.relicAltarGroup = group;
    this.scene.add(group);
  }

  private clearWorld() {
    for (const seg of this.segments) {
      this.worldGroup.remove(seg.group);
    }
    this.segments = [];
    if (this.explorerRig) {
      this.scene.remove(this.explorerRig.root);
      this.explorerRig = null;
    }
    if (this.guardianRig) {
      this.scene.remove(this.guardianRig.root);
      this.guardianRig = null;
    }
    if (this.relicAltarGroup) {
      this.scene.remove(this.relicAltarGroup);
      this.relicAltarGroup = null;
    }
  }

  private spawnTurnSegment() {
    const origin = this.nextSegmentOrigin.clone();
    const heading = this.nextSegmentHeading;
    setDirVectors(heading, _vForward, _vRight);

    // Choose balanced turn (-1 left, +1 right) so path never self-intersects
    let turnDir: -1 | 1 = Math.random() > 0.5 ? 1 : -1;
    if (this.turnBalance >= 1) turnDir = -1;
    if (this.turnBalance <= -1) turnDir = 1;
    this.turnBalance += turnDir;

    const targetHeading = (((heading + turnDir + 4) % 4) as Heading);
    const kind = turnDir === -1 ? 'turn_left' : 'turn_right';

    const segGroup = new THREE.Group();
    segGroup.position.copy(origin);
    segGroup.rotation.y = headingToYaw(heading);

    const k = getKingdomById(this.activeKingdom.id);
    const tex = this.trackTextures.get(k.id)!;

    // Square plaza deck centered along forward length TURN_LEN
    const deckMat = new THREE.MeshStandardMaterial({
      map: tex,
      roughness: 0.78,
      metalness: 0.08,
    });
    const deck = new THREE.Mesh(new THREE.BoxGeometry(TRACK_WIDTH + 0.6, 0.9, TURN_LEN + 0.6), deckMat);
    deck.position.set(0, -0.45, -TURN_LEN / 2);
    deck.receiveShadow = true;
    segGroup.add(deck);

    // Glowing turn chevron rune on ground
    const arrowMat = new THREE.MeshStandardMaterial({
      color: k.palette.accentEmissiveHex,
      emissive: k.palette.accentEmissiveHex,
      emissiveIntensity: 1.35,
      roughness: 0.2,
    });
    const chevronGroup = new THREE.Group();
    const chevron = new THREE.Mesh(new THREE.ConeGeometry(0.9, 1.8, 3), arrowMat);
    chevron.rotation.x = -Math.PI / 2;
    chevron.scale.set(1, 1, 0.15);
    chevronGroup.add(chevron);
    chevronGroup.rotation.y = turnDir === -1 ? Math.PI / 2 : -Math.PI / 2;
    chevronGroup.position.set(0, 0.08, -TURN_LEN / 2);
    segGroup.add(chevronGroup);

    // Stone parapet blocking the dead-end straight side and opposite side
    const wallMat = new THREE.MeshStandardMaterial({ color: k.palette.trimHex, roughness: 0.85 });
    const frontWall = new THREE.Mesh(new THREE.BoxGeometry(TRACK_WIDTH + 0.8, 2.2, 0.7), wallMat);
    frontWall.position.set(0, 1.1, -TURN_LEN - 0.1);
    segGroup.add(frontWall);

    const oppSide = new THREE.Mesh(new THREE.BoxGeometry(0.7, 2.2, TURN_LEN + 0.8), wallMat);
    oppSide.position.set(turnDir === -1 ? TRACK_WIDTH / 2 + 0.25 : -(TRACK_WIDTH / 2 + 0.25), 1.1, -TURN_LEN / 2);
    segGroup.add(oppSide);

    // Torch pillars at junction corners
    this.addPillarWithTorch(segGroup, -TRACK_WIDTH / 2 - 0.3, -TURN_LEN + 0.4, k);
    this.addPillarWithTorch(segGroup, TRACK_WIDTH / 2 + 0.3, -TURN_LEN + 0.4, k);

    this.worldGroup.add(segGroup);

    const seg: TrackSegment = {
      index: this.nextSegmentIndex++,
      origin,
      heading,
      length: TURN_LEN,
      kind,
      targetHeading,
      group: segGroup,
      obstacles: [],
      collectibles: [],
      kingdomId: k.id,
    };
    this.segments.push(seg);

    // Advance origin to exit of plaza along targetHeading
    const centerPlaza = origin.clone().addScaledVector(_vForward, TURN_LEN / 2);
    setDirVectors(targetHeading, _vForward, _vRight);
    this.nextSegmentOrigin.copy(centerPlaza).addScaledVector(_vForward, TRACK_WIDTH / 2);
    this.nextSegmentHeading = targetHeading;
  }

  private spawnStraightSegment(safe = false) {
    const origin = this.nextSegmentOrigin.clone();
    const heading = this.nextSegmentHeading;
    setDirVectors(heading, _vForward, _vRight);

    // Endless Mode seamlessly shifts kingdoms every 450m!
    let k = this.activeKingdom;
    if (this.runConfig?.mode === GameMode.ENDLESS && !safe) {
      const idx = Math.floor(this.distance / 450) % KINGDOMS.length;
      k = KINGDOMS[idx];
    }

    const segGroup = new THREE.Group();
    segGroup.position.copy(origin);
    segGroup.rotation.y = headingToYaw(heading);

    const tex = this.trackTextures.get(k.id)!;
    const deckMat = new THREE.MeshStandardMaterial({
      map: tex,
      roughness: 0.78,
      metalness: 0.1,
    });
    const trimMat = new THREE.MeshStandardMaterial({
      color: k.palette.trimHex,
      roughness: 0.82,
      metalness: 0.15,
    });

    const obstacles: ObstacleInstance[] = [];
    const collectibles: CollectibleInstance[] = [];

    // Decide if segment has a chasm / broken bridge / zipline / rope / wallrun
    const roll = safe ? 1 : Math.random();
    let hasChasm = false;
    let chasmStart = 11;
    let chasmLen = 4.6;

    if (!safe && roll < 0.22) {
      hasChasm = true;
      const specRoll = Math.random();
      if (specRoll < 0.35) {
        // Broken Bridge (jump over)
        chasmLen = 4.5;
        this.addBrokenBridgeObstacle(segGroup, chasmStart, chasmLen, k, obstacles);
        this.addCoinArc(segGroup, origin, heading, chasmStart + chasmLen / 2, LANE_POSITIONS[Math.floor(Math.random() * 3)], 2.3, collectibles);
      } else if (specRoll < 0.58) {
        // Rope Swing over wide gap
        chasmLen = 7.5;
        this.addRopeSwingObstacle(segGroup, chasmStart, chasmLen, k, obstacles);
        this.addCoinArc(segGroup, origin, heading, chasmStart + chasmLen / 2, 0, 2.8, collectibles);
      } else if (specRoll < 0.78) {
        // Zipline over wide chasm
        chasmLen = 9.5;
        this.addZiplineObstacle(segGroup, chasmStart, chasmLen, k, obstacles);
        for (let z = 2; z <= chasmLen - 1; z += 1.8) {
          this.addCoin(segGroup, origin, heading, chasmStart + z, 0, 3.2, collectibles);
        }
      } else {
        // Wall Run across broken gap
        chasmLen = 7.5;
        const side = Math.random() > 0.5 ? -1 : 1;
        this.addWallRunObstacle(segGroup, chasmStart, chasmLen, side, k, obstacles);
        for (let z = 1.5; z <= chasmLen - 1; z += 1.8) {
          this.addCoin(segGroup, origin, heading, chasmStart + z, side * 2.2, 1.8, collectibles);
        }
      }
    }

    // Build road deck (split around chasm if present)
    if (!hasChasm) {
      const deck = new THREE.Mesh(new THREE.BoxGeometry(TRACK_WIDTH, 0.9, STRAIGHT_LEN), deckMat);
      deck.position.set(0, -0.45, -STRAIGHT_LEN / 2);
      deck.receiveShadow = true;
      segGroup.add(deck);
    } else {
      const len1 = chasmStart;
      const deck1 = new THREE.Mesh(new THREE.BoxGeometry(TRACK_WIDTH, 0.9, len1), deckMat);
      deck1.position.set(0, -0.45, -len1 / 2);
      deck1.receiveShadow = true;
      segGroup.add(deck1);

      const start2 = chasmStart + chasmLen;
      const len2 = STRAIGHT_LEN - start2;
      const deck2 = new THREE.Mesh(new THREE.BoxGeometry(TRACK_WIDTH, 0.9, len2), deckMat);
      deck2.position.set(0, -0.45, -(start2 + len2 / 2));
      deck2.receiveShadow = true;
      segGroup.add(deck2);

      // Glowing chasm abyss plane beneath
      const hazardMat = new THREE.MeshStandardMaterial({
        color: k.palette.hazardHex,
        emissive: k.palette.hazardEmissiveHex,
        emissiveIntensity: 0.9,
        roughness: 0.3,
      });
      const abyss = new THREE.Mesh(new THREE.PlaneGeometry(TRACK_WIDTH * 4, chasmLen + 4), hazardMat);
      abyss.rotation.x = -Math.PI / 2;
      abyss.position.set(0, -3.5, -(chasmStart + chasmLen / 2));
      segGroup.add(abyss);
    }

    // Low stone side curbs
    const curbL = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.35, STRAIGHT_LEN), trimMat);
    curbL.position.set(-TRACK_WIDTH / 2 - 0.15, 0.12, -STRAIGHT_LEN / 2);
    const curbR = curbL.clone();
    curbR.position.x = TRACK_WIDTH / 2 + 0.15;
    segGroup.add(curbL, curbR);

    // Kingdom-distinct surrounding architecture & natural perimeter
    this.decorateKingdomSegment(segGroup, k, hasChasm ? chasmStart : -1);

    // Spawn standard obstacles & collectibles on straight segments
    if (!safe && !hasChasm) {
      const slots = [7.5, 16.5, 22.5];
      for (const sPos of slots) {
        if (Math.random() < 0.78) {
          this.spawnObstaclePattern(segGroup, origin, heading, sPos, k, obstacles, collectibles);
        } else {
          this.spawnCoinLine(segGroup, origin, heading, sPos - 2, sPos + 3, Math.floor(Math.random() * 3) - 1, collectibles);
        }
      }

      // Chance for a Power-up or Gem or Rare Artifact
      if (Math.random() < 0.32) {
        const lane = Math.floor(Math.random() * 3) - 1;
        const pTypes = [
          PowerUpType.MAGNET,
          PowerUpType.SHIELD,
          PowerUpType.SPEED_BOOST,
          PowerUpType.DOUBLE_TREASURE,
          PowerUpType.HEALTH_ORB,
        ];
        const pType = pTypes[Math.floor(Math.random() * pTypes.length)];
        this.addPowerUpCollectible(segGroup, origin, heading, 12, LANE_POSITIONS[lane + 1], pType, collectibles);
      } else if (Math.random() < 0.35) {
        const lane = Math.floor(Math.random() * 3) - 1;
        const isArtifact = Math.random() < 0.22;
        this.addSpecialTreasure(segGroup, origin, heading, 12, LANE_POSITIONS[lane + 1], isArtifact ? 'artifact' : 'gem', collectibles);
      }
    } else if (safe) {
      this.spawnCoinLine(segGroup, origin, heading, 8, 22, 0, collectibles);
    }

    this.worldGroup.add(segGroup);

    const seg: TrackSegment = {
      index: this.nextSegmentIndex++,
      origin,
      heading,
      length: STRAIGHT_LEN,
      kind: 'straight',
      targetHeading: heading,
      group: segGroup,
      obstacles,
      collectibles,
      kingdomId: k.id,
    };
    this.segments.push(seg);

    setDirVectors(heading, _vForward, _vRight);
    this.nextSegmentOrigin.copy(origin).addScaledVector(_vForward, STRAIGHT_LEN);
  }

  private addPillarWithTorch(parent: THREE.Group, x: number, z: number, k: KingdomDefinition) {
    const pillarMat = new THREE.MeshStandardMaterial({ color: k.palette.trimHex, roughness: 0.8 });
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.85, 4.4, 0.85), pillarMat);
    pillar.position.set(x, 2.2, z);
    pillar.castShadow = true;
    parent.add(pillar);

    const cap = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.4, 1.15), pillarMat);
    cap.position.set(x, 4.5, z);
    parent.add(cap);

    const flame = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.32, 0),
      new THREE.MeshStandardMaterial({
        color: k.palette.accentEmissiveHex,
        emissive: k.palette.accentEmissiveHex,
        emissiveIntensity: 1.8,
      })
    );
    flame.position.set(x, 5.0, z);
    parent.add(flame);
  }

  private decorateKingdomSegment(parent: THREE.Group, k: KingdomDefinition, chasmStart: number) {
    const sideMat = new THREE.MeshStandardMaterial({ color: k.palette.sideHex, roughness: 0.88 });
    const trimMat = new THREE.MeshStandardMaterial({ color: k.palette.trimHex, roughness: 0.72 });
    const accentMat = new THREE.MeshStandardMaterial({
      color: k.palette.accentEmissiveHex,
      emissive: k.palette.accentEmissiveHex,
      emissiveIntensity: 1.0,
    });

    // Natural outdoor flanking terrain / abyssal shelves so world never looks like a floating corridor
    const flankL = new THREE.Mesh(new THREE.BoxGeometry(16, 1.2, STRAIGHT_LEN), sideMat);
    flankL.position.set(-13.5, -2.8, -STRAIGHT_LEN / 2);
    const flankR = flankL.clone();
    flankR.position.x = 13.5;
    parent.add(flankL, flankR);

    for (const z of [-5, -14, -22]) {
      if (chasmStart > 0 && Math.abs(-z - chasmStart) < 3) continue;
      this.addPillarWithTorch(parent, -4.1, z, k);
      this.addPillarWithTorch(parent, 4.1, z, k);
    }

    // Kingdom-specific landmarks
    if (k.id === KingdomId.JUNGLE) {
      // Jungle trees & mossy monoliths
      for (const side of [-1, 1]) {
        const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.6, 7, 7), sideMat);
        trunk.position.set(side * 7.5, 2.5, -10);
        const canopy = new THREE.Mesh(new THREE.DodecahedronGeometry(2.8, 0), new THREE.MeshStandardMaterial({ color: 0x166534, roughness: 0.85 }));
        canopy.position.set(side * 7.5, 6.5, -10);
        parent.add(trunk, canopy);
      }
    } else if (k.id === KingdomId.DESERT) {
      // Sandstone obelisks & distant pyramid silhouette
      const pyr = new THREE.Mesh(new THREE.ConeGeometry(7, 9, 4), trimMat);
      pyr.rotation.y = Math.PI / 4;
      pyr.position.set(12, 2.2, -16);
      parent.add(pyr);
    } else if (k.id === KingdomId.LAVA) {
      // Glowing lava channels flanking the obsidian bridge
      const lavaMat = new THREE.MeshStandardMaterial({
        color: 0xff4500,
        emissive: 0xea580c,
        emissiveIntensity: 1.4,
        roughness: 0.2,
      });
      const lavaRiver = new THREE.Mesh(new THREE.PlaneGeometry(32, STRAIGHT_LEN), lavaMat);
      lavaRiver.rotation.x = -Math.PI / 2;
      lavaRiver.position.set(0, -1.9, -STRAIGHT_LEN / 2);
      parent.add(lavaRiver);
    } else if (k.id === KingdomId.SKY) {
      // Floating cloud-islands & marble spires
      for (const side of [-1, 1]) {
        const island = new THREE.Mesh(new THREE.ConeGeometry(3.2, 4.5, 6), trimMat);
        island.rotation.x = Math.PI;
        island.position.set(side * 9.5, 1.5, -12);
        const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.9, 5, 6), sideMat);
        spire.position.set(side * 9.5, 5.5, -12);
        parent.add(island, spire);
      }
    } else if (k.id === KingdomId.UNDERWATER) {
      // Glowing bioluminescent coral pillars & arches
      const coral = new THREE.Mesh(new THREE.TorusGeometry(6.8, 0.45, 8, 20, Math.PI), accentMat);
      coral.position.set(0, 0, -13);
      parent.add(coral);
    } else if (k.id === KingdomId.FROZEN) {
      // Crystalline ice spikes
      const iceMat = new THREE.MeshStandardMaterial({
        color: 0x93c5fd,
        emissive: 0x1d4ed8,
        emissiveIntensity: 0.35,
        roughness: 0.15,
        metalness: 0.3,
      });
      for (const side of [-1, 1]) {
        const shard = new THREE.Mesh(new THREE.ConeGeometry(1.4, 7.5, 5), iceMat);
        shard.position.set(side * 7.8, 2.8, -14);
        shard.rotation.z = side * -0.18;
        parent.add(shard);
      }
    }
  }

  private addBrokenBridgeObstacle(
    parent: THREE.Group,
    start: number,
    len: number,
    _k: KingdomDefinition,
    obstacles: ObstacleInstance[]
  ) {
    obstacles.push({
      id: this.obstacleIdCounter++,
      kind: ObstacleKind.BROKEN_BRIDGE,
      sLocal: start,
      length: len,
      lanes: [-1, 0, 1],
      requiresJump: true,
      mesh: parent,
      hitResolved: false,
      passed: false,
      phaseOffset: 0,
    });
  }

  private addRopeSwingObstacle(
    parent: THREE.Group,
    start: number,
    len: number,
    k: KingdomDefinition,
    obstacles: ObstacleInstance[]
  ) {
    const beamMat = new THREE.MeshStandardMaterial({ color: k.palette.trimHex, roughness: 0.7 });
    const ropeMat = new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.9 });
    const arch = new THREE.Mesh(new THREE.BoxGeometry(TRACK_WIDTH + 1, 0.5, 0.6), beamMat);
    arch.position.set(0, 6.2, -(start + len / 2));
    const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 3.6, 8), ropeMat);
    rope.position.set(0, 4.4, -(start + len / 2));
    parent.add(arch, rope);

    obstacles.push({
      id: this.obstacleIdCounter++,
      kind: ObstacleKind.ROPE_SWING,
      sLocal: start,
      length: len,
      lanes: [-1, 0, 1],
      requiresJump: true,
      mesh: rope,
      hitResolved: false,
      passed: false,
      phaseOffset: 0,
    });
  }

  private addZiplineObstacle(
    parent: THREE.Group,
    start: number,
    len: number,
    k: KingdomDefinition,
    obstacles: ObstacleInstance[]
  ) {
    const cableMat = new THREE.MeshStandardMaterial({
      color: k.palette.accentEmissiveHex,
      emissive: k.palette.accentEmissiveHex,
      emissiveIntensity: 1.5,
    });
    const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, len + 2, 8), cableMat);
    cable.rotation.x = Math.PI / 2;
    cable.position.set(0, 3.8, -(start + len / 2));
    parent.add(cable);

    obstacles.push({
      id: this.obstacleIdCounter++,
      kind: ObstacleKind.ZIPLINE,
      sLocal: start,
      length: len,
      lanes: [-1, 0, 1],
      mesh: cable,
      hitResolved: false,
      passed: false,
      phaseOffset: 0,
    });
  }

  private addWallRunObstacle(
    parent: THREE.Group,
    start: number,
    len: number,
    side: -1 | 1,
    k: KingdomDefinition,
    obstacles: ObstacleInstance[]
  ) {
    const wallMat = new THREE.MeshStandardMaterial({
      color: k.palette.accentEmissiveHex,
      emissive: k.palette.accentEmissiveHex,
      emissiveIntensity: 0.55,
      roughness: 0.4,
    });
    const wall = new THREE.Mesh(new THREE.BoxGeometry(0.5, 3.2, len + 1), wallMat);
    wall.position.set(side * (TRACK_WIDTH / 2 - 0.1), 1.6, -(start + len / 2));
    parent.add(wall);

    obstacles.push({
      id: this.obstacleIdCounter++,
      kind: ObstacleKind.WALL_RUN,
      sLocal: start,
      length: len,
      lanes: side === -1 ? [0, 1] : [-1, 0], // opposite lanes fall
      mesh: wall,
      hitResolved: false,
      passed: false,
      phaseOffset: side,
    });
  }

  private spawnObstaclePattern(
    parent: THREE.Group,
    segOrigin: THREE.Vector3,
    heading: Heading,
    sLocal: number,
    k: KingdomDefinition,
    obstacles: ObstacleInstance[],
    collectibles: CollectibleInstance[]
  ) {
    const kinds = [
      ObstacleKind.LOW_SPIKES,
      ObstacleKind.OVERHEAD_BEAM,
      ObstacleKind.ROTATING_BLADE,
      ObstacleKind.FIRE_TRAP,
      ObstacleKind.ROLLING_LOG,
      ObstacleKind.FALLING_ROCK,
      ObstacleKind.FALLING_PILLAR,
      ObstacleKind.HAZARD_POOL,
      ObstacleKind.COLLAPSING_FLOOR,
      ObstacleKind.MOVING_PLATFORM,
      ObstacleKind.CLIMB_WALL,
    ];
    const kind = kinds[Math.floor(Math.random() * kinds.length)];
    const stoneMat = new THREE.MeshStandardMaterial({ color: k.palette.trimHex, roughness: 0.78 });
    const metalMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.85, roughness: 0.25 });
    const hazardMat = new THREE.MeshStandardMaterial({
      color: k.palette.hazardHex,
      emissive: k.palette.accentEmissiveHex,
      emissiveIntensity: 0.9,
      roughness: 0.3,
    });

    if (kind === ObstacleKind.OVERHEAD_BEAM) {
      // Full-width carved stone lintel -> Slide under!
      const g = new THREE.Group();
      const postL = new THREE.Mesh(new THREE.BoxGeometry(0.55, 2.8, 0.55), stoneMat);
      postL.position.set(-TRACK_WIDTH / 2 + 0.3, 1.4, -sLocal);
      const postR = postL.clone();
      postR.position.x = TRACK_WIDTH / 2 - 0.3;
      const beam = new THREE.Mesh(new THREE.BoxGeometry(TRACK_WIDTH, 1.15, 0.8), stoneMat);
      beam.position.set(0, 1.95, -sLocal);
      beam.castShadow = true;
      const rune = new THREE.Mesh(new THREE.BoxGeometry(TRACK_WIDTH - 0.8, 0.16, 0.84), hazardMat);
      rune.position.set(0, 1.45, -sLocal);
      g.add(postL, postR, beam, rune);
      parent.add(g);

      obstacles.push({
        id: this.obstacleIdCounter++,
        kind,
        sLocal,
        length: 1.0,
        lanes: [-1, 0, 1],
        requiresSlide: true,
        mesh: g,
        hitResolved: false,
        passed: false,
        phaseOffset: 0,
      });
      this.addCoin(parent, segOrigin, heading, sLocal, 0, 0.55, collectibles);
      return;
    }

    if (kind === ObstacleKind.CLIMB_WALL) {
      // Climbable glowing moss/stone relief in center lane (or dodge left/right)
      const g = new THREE.Group();
      const wall = new THREE.Mesh(new THREE.BoxGeometry(2.1, 2.4, 0.8), stoneMat);
      wall.position.set(0, 1.2, -sLocal);
      const rungs = new THREE.Mesh(new THREE.BoxGeometry(1.4, 2.2, 0.9), hazardMat);
      rungs.position.set(0, 1.2, -sLocal);
      g.add(wall, rungs);
      parent.add(g);
      obstacles.push({
        id: this.obstacleIdCounter++,
        kind,
        sLocal,
        length: 1.2,
        lanes: [0],
        requiresJump: true,
        mesh: g,
        hitResolved: false,
        passed: false,
        phaseOffset: 0,
      });
      return;
    }

    if (kind === ObstacleKind.ROTATING_BLADE) {
      const g = new THREE.Group();
      const axle = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 2.4, 8), stoneMat);
      axle.position.set(0, 1.1, -sLocal);
      const blade = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 1.7, 0.12, 16), metalMat);
      blade.rotation.x = Math.PI / 2;
      blade.position.set(0, 1.1, -sLocal);
      g.add(axle, blade);
      parent.add(g);

      const safeLane = Math.floor(Math.random() * 3) - 1;
      const blocked = [-1, 0, 1].filter((l) => l !== safeLane);
      blade.position.x = LANE_POSITIONS[blocked[0] + 1];

      obstacles.push({
        id: this.obstacleIdCounter++,
        kind,
        sLocal,
        length: 1.2,
        lanes: [blocked[0]],
        requiresJump: true,
        mesh: g,
        dynamicMesh: blade,
        hitResolved: false,
        passed: false,
        phaseOffset: Math.random() * 6,
      });
      return;
    }

    if (kind === ObstacleKind.ROLLING_LOG || kind === ObstacleKind.FALLING_ROCK) {
      const laneIdx = Math.floor(Math.random() * 3);
      const lane = laneIdx - 1;
      const x = LANE_POSITIONS[laneIdx];
      const obj =
        kind === ObstacleKind.ROLLING_LOG
          ? new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 2.0, 12), stoneMat)
          : new THREE.Mesh(new THREE.DodecahedronGeometry(0.75, 0), stoneMat);
      if (kind === ObstacleKind.ROLLING_LOG) {
        obj.rotation.z = Math.PI / 2;
      }
      obj.position.set(x, kind === ObstacleKind.FALLING_ROCK ? 5.5 : 0.65, -sLocal);
      obj.castShadow = true;
      parent.add(obj);

      // Warning ring on ground
      const warn = new THREE.Mesh(new THREE.RingGeometry(0.45, 0.78, 16), hazardMat);
      warn.rotation.x = -Math.PI / 2;
      warn.position.set(x, 0.04, -sLocal);
      parent.add(warn);

      obstacles.push({
        id: this.obstacleIdCounter++,
        kind,
        sLocal,
        length: 1.2,
        lanes: [lane],
        requiresJump: true,
        mesh: warn,
        dynamicMesh: obj,
        hitResolved: false,
        passed: false,
        phaseOffset: 0,
      });
      return;
    }

    if (kind === ObstacleKind.MOVING_PLATFORM) {
      const g = new THREE.Group();
      const slab = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.55, 1.4), hazardMat);
      slab.position.set(0, 0.3, -sLocal);
      g.add(slab);
      parent.add(g);
      obstacles.push({
        id: this.obstacleIdCounter++,
        kind,
        sLocal,
        length: 1.4,
        lanes: [0],
        requiresJump: true,
        mesh: g,
        dynamicMesh: slab,
        hitResolved: false,
        passed: false,
        phaseOffset: Math.random() * Math.PI * 2,
      });
      return;
    }

    // Standard 1- or 2-lane hazard (Spikes, Fire Trap, Hazard Pool, Falling Pillar, Collapsing Floor)
    const openLane = Math.floor(Math.random() * 3) - 1;
    const blockedLanes = [-1, 0, 1].filter((l) => l !== openLane);
    if (Math.random() > 0.5) blockedLanes.pop(); // Often leave 2 lanes open for flow

    const g = new THREE.Group();
    for (const lane of blockedLanes) {
      const x = LANE_POSITIONS[lane + 1];
      if (kind === ObstacleKind.LOW_SPIKES) {
        const base = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.25, 0.9), stoneMat);
        base.position.set(x, 0.12, -sLocal);
        g.add(base);
        for (let sx = -0.6; sx <= 0.6; sx += 0.4) {
          const spike = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.78, 6), metalMat);
          spike.position.set(x + sx, 0.55, -sLocal);
          g.add(spike);
        }
      } else if (kind === ObstacleKind.FIRE_TRAP) {
        const brazier = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.8, 0.35, 8), stoneMat);
        brazier.position.set(x, 0.18, -sLocal);
        const flame = new THREE.Mesh(new THREE.ConeGeometry(0.55, 1.35, 8), hazardMat);
        flame.position.set(x, 0.95, -sLocal);
        g.add(brazier, flame);
      } else if (kind === ObstacleKind.FALLING_PILLAR) {
        const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.5, 2.0, 8), stoneMat);
        pillar.rotation.z = Math.PI / 2;
        pillar.position.set(x, 0.5, -sLocal);
        g.add(pillar);
      } else {
        // Hazard Pool / Collapsing Floor
        const pool = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.15, 1.9), hazardMat);
        pool.position.set(x, 0.05, -sLocal);
        g.add(pool);
      }
    }
    parent.add(g);

    obstacles.push({
      id: this.obstacleIdCounter++,
      kind,
      sLocal,
      length: 1.4,
      lanes: blockedLanes,
      requiresJump: true,
      mesh: g,
      hitResolved: false,
      passed: false,
      phaseOffset: 0,
    });

    // Place helpful coins in the open lane
    this.addCoin(parent, segOrigin, heading, sLocal, LANE_POSITIONS[openLane + 1], 0.8, collectibles);
  }

  private addCoin(
    parent: THREE.Group,
    segOrigin: THREE.Vector3,
    heading: Heading,
    sLocal: number,
    laneX: number,
    y: number,
    collectibles: CollectibleInstance[]
  ) {
    const mesh = new THREE.Mesh(this.coinGeo, this.coinMat);
    mesh.rotation.x = Math.PI / 2;
    mesh.position.set(laneX, y, -sLocal);
    parent.add(mesh);

    setDirVectors(heading, _vForward, _vRight);
    const worldPos = segOrigin.clone().addScaledVector(_vForward, sLocal).addScaledVector(_vRight, laneX);
    worldPos.y = y;

    collectibles.push({
      id: this.collectibleIdCounter++,
      kind: 'coin',
      sLocal,
      laneX,
      y,
      mesh,
      collected: false,
      worldPos,
    });
  }

  private spawnCoinLine(
    parent: THREE.Group,
    segOrigin: THREE.Vector3,
    heading: Heading,
    sStart: number,
    sEnd: number,
    lane: number,
    collectibles: CollectibleInstance[]
  ) {
    const x = LANE_POSITIONS[lane + 1];
    for (let s = sStart; s <= sEnd; s += 1.65) {
      this.addCoin(parent, segOrigin, heading, s, x, 0.85, collectibles);
    }
  }

  private addCoinArc(
    parent: THREE.Group,
    segOrigin: THREE.Vector3,
    heading: Heading,
    sCenter: number,
    laneX: number,
    peakY: number,
    collectibles: CollectibleInstance[]
  ) {
    for (let i = -2; i <= 2; i++) {
      const y = peakY - Math.abs(i) * 0.38;
      this.addCoin(parent, segOrigin, heading, sCenter + i * 1.1, laneX, y, collectibles);
    }
  }

  private addSpecialTreasure(
    parent: THREE.Group,
    segOrigin: THREE.Vector3,
    heading: Heading,
    sLocal: number,
    laneX: number,
    kind: 'gem' | 'artifact',
    collectibles: CollectibleInstance[]
  ) {
    const mesh = new THREE.Mesh(kind === 'artifact' ? this.artifactGeo : this.gemGeo, kind === 'artifact' ? this.artifactMat : this.gemMat);
    mesh.position.set(laneX, 1.15, -sLocal);
    parent.add(mesh);

    setDirVectors(heading, _vForward, _vRight);
    const worldPos = segOrigin.clone().addScaledVector(_vForward, sLocal).addScaledVector(_vRight, laneX);
    worldPos.y = 1.15;

    collectibles.push({
      id: this.collectibleIdCounter++,
      kind,
      sLocal,
      laneX,
      y: 1.15,
      mesh,
      collected: false,
      worldPos,
    });
  }

  private addPowerUpCollectible(
    parent: THREE.Group,
    segOrigin: THREE.Vector3,
    heading: Heading,
    sLocal: number,
    laneX: number,
    powerUpType: PowerUpType,
    collectibles: CollectibleInstance[]
  ) {
    const colors: Record<PowerUpType, number> = {
      [PowerUpType.MAGNET]: 0xf43f5e,
      [PowerUpType.SHIELD]: 0x38bdf8,
      [PowerUpType.SPEED_BOOST]: 0xfbbf24,
      [PowerUpType.DOUBLE_TREASURE]: 0xa855f7,
      [PowerUpType.HEALTH_ORB]: 0x10b981,
    };
    const c = colors[powerUpType];
    const mat = new THREE.MeshStandardMaterial({
      color: c,
      emissive: c,
      emissiveIntensity: 1.2,
      roughness: 0.2,
      metalness: 0.5,
    });
    const mesh = new THREE.Group();
    const core = new THREE.Mesh(new THREE.IcosahedronGeometry(0.42, 0), mat);
    const halo = new THREE.Mesh(new THREE.TorusGeometry(0.58, 0.05, 8, 18), mat);
    mesh.add(core, halo);
    mesh.position.set(laneX, 1.15, -sLocal);
    parent.add(mesh);

    setDirVectors(heading, _vForward, _vRight);
    const worldPos = segOrigin.clone().addScaledVector(_vForward, sLocal).addScaledVector(_vRight, laneX);
    worldPos.y = 1.15;

    collectibles.push({
      id: this.collectibleIdCounter++,
      kind: 'powerup',
      powerUpType,
      sLocal,
      laneX,
      y: 1.15,
      mesh,
      collected: false,
      worldPos,
    });
  }

  // Player Action Inputs
  public inputLeft() {
    if (this.engineMode !== 'playing') return;
    if (this.tryTurn(-1)) return;
    if (this.currentLane > -1) {
      this.currentLane -= 1;
    }
    this.bufferedTurn = { dir: -1, timer: 0.36 };
  }

  public inputRight() {
    if (this.engineMode !== 'playing') return;
    if (this.tryTurn(1)) return;
    if (this.currentLane < 1) {
      this.currentLane += 1;
    }
    this.bufferedTurn = { dir: 1, timer: 0.36 };
  }

  public inputJump() {
    if (this.engineMode !== 'playing') return;
    if (this.specialMoveType === 'zipline' || this.specialMoveType === 'rope_swing') return;

    if (this.playerY <= 0.08 && this.jumpsUsed === 0) {
      this.velY = 12.2;
      this.jumpsUsed = 1;
      this.slideTimer = 0;
      soundEngine.playJump(false);
    } else if (this.jumpsUsed === 1) {
      this.velY = 10.6;
      this.jumpsUsed = 2;
      this.slideTimer = 0;
      soundEngine.playJump(true);
      this.showPrompt('Double Jump!');
    }
  }

  public inputSlide() {
    if (this.engineMode !== 'playing') return;
    if (this.playerY > 0.35) {
      // Fast-fall slam into slide
      this.velY = -20;
    }
    this.slideTimer = 0.72;
    soundEngine.playSlide();
  }

  public inputSprint() {
    if (this.engineMode !== 'playing') return;
    if (this.sprintTimer <= 0) {
      this.sprintTimer = 1.6;
    }
  }

  public inputSpecialAbility() {
    if (this.engineMode !== 'playing') return;
    if (this.specialCharge < 100 || this.specialActiveTimer > 0) return;
    this.specialCharge = 0;
    this.specialActiveTimer = 6.5;
    this.activatePowerUp(PowerUpType.SPEED_BOOST);
    this.activatePowerUp(PowerUpType.MAGNET);
    this.activatePowerUp(PowerUpType.SHIELD);
    const char = getCharacterById(this.runConfig?.saveData.selectedCharacterId || 'kaelen');
    this.showPrompt(`${char.specialAbilityName}!`);
    soundEngine.playPowerUp();
  }

  private tryTurn(dir: -1 | 1): boolean {
    let seg = this.segments[this.currentSegArrayIdx];
    if (!seg) return false;

    // Allow responsive early corner turn near the end of the preceding straight segment
    if (seg.kind === 'straight' && this.segProgress >= seg.length - 3.2) {
      const upcoming = this.segments[this.currentSegArrayIdx + 1];
      if (upcoming && (upcoming.kind === 'turn_left' || upcoming.kind === 'turn_right')) {
        this.currentSegArrayIdx += 1;
        this.segProgress = 0.5;
        seg = upcoming;
      }
    }

    if (seg.kind === 'straight') return false;
    const neededDir = seg.kind === 'turn_left' ? -1 : 1;
    if (dir !== neededDir) return false;

    const nextSeg = this.segments[this.currentSegArrayIdx + 1];
    if (!nextSeg) return false;

    this.currentSegArrayIdx += 1;
    this.segProgress = 0.5;
    this.currentLane = 0;
    this.laneX = 0;
    this.bufferedTurn = null;
    soundEngine.playTurn();
    return true;
  }

  private onKeyDown(e: KeyboardEvent) {
    if (this.engineMode === 'cinematic' && (e.code === 'Space' || e.code === 'Enter')) {
      this.skipCinematic();
      return;
    }
    if (this.engineMode !== 'playing') return;

    switch (e.code) {
      case 'ArrowLeft':
      case 'KeyA':
        e.preventDefault();
        this.inputLeft();
        break;
      case 'ArrowRight':
      case 'KeyD':
        e.preventDefault();
        this.inputRight();
        break;
      case 'ArrowUp':
      case 'KeyW':
      case 'Space':
        e.preventDefault();
        this.inputJump();
        break;
      case 'ArrowDown':
      case 'KeyS':
        e.preventDefault();
        this.inputSlide();
        break;
      case 'ShiftLeft':
      case 'ShiftRight':
        this.inputSprint();
        break;
      case 'KeyQ':
      case 'KeyE':
        this.inputSpecialAbility();
        break;
    }
  }

  private onTouchStart = (e: TouchEvent) => {
    if (e.touches.length === 1) {
      this.touchStartX = e.touches[0].clientX;
      this.touchStartY = e.touches[0].clientY;
      this.touchActive = true;
    }
  };

  private onTouchMove = (e: TouchEvent) => {
    if (!this.touchActive || e.touches.length !== 1) return;
    const dx = e.touches[0].clientX - this.touchStartX;
    const dy = e.touches[0].clientY - this.touchStartY;
    if (Math.abs(dx) > 32 || Math.abs(dy) > 32) {
      this.touchActive = false;
      if (Math.abs(dx) > Math.abs(dy)) {
        if (dx < 0) this.inputLeft();
        else this.inputRight();
      } else {
        if (dy < 0) this.inputJump();
        else this.inputSlide();
      }
    }
  };

  private onTouchEnd = () => {
    this.touchActive = false;
  };

  private onMouseDown = (e: MouseEvent) => {
    this.touchStartX = e.clientX;
    this.touchStartY = e.clientY;
    this.touchActive = true;
  };

  private onMouseUp = (e: MouseEvent) => {
    if (!this.touchActive) return;
    this.touchActive = false;
    const dx = e.clientX - this.touchStartX;
    const dy = e.clientY - this.touchStartY;
    if (Math.abs(dx) > 28 || Math.abs(dy) > 28) {
      if (Math.abs(dx) > Math.abs(dy)) {
        if (dx < 0) this.inputLeft();
        else this.inputRight();
      } else {
        if (dy < 0) this.inputJump();
        else this.inputSlide();
      }
    }
  };

  private activatePowerUp(type: PowerUpType) {
    if (type === PowerUpType.HEALTH_ORB) {
      this.health = Math.min(this.maxHealth, this.health + 1);
      this.guardianDistance = Math.min(16, this.guardianDistance + 2.5);
      this.showPrompt('Health Restored!');
      soundEngine.playGem();
      return;
    }

    const upgrades = this.runConfig?.saveData.upgrades;
    const char = getCharacterById(this.runConfig?.saveData.selectedCharacterId || 'kaelen');

    let duration = 7;
    if (type === PowerUpType.MAGNET) duration = 7 + ((upgrades?.magnetLevel || 1) - 1) * 1.5 + char.baseStats.magnetBonus;
    if (type === PowerUpType.SHIELD) duration = 9 + ((upgrades?.shieldLevel || 1) - 1) * 2 + char.baseStats.shieldBonus;
    if (type === PowerUpType.SPEED_BOOST) duration = 5 + ((upgrades?.boostLevel || 1) - 1) * 1.2;
    if (type === PowerUpType.DOUBLE_TREASURE) duration = 8 + ((upgrades?.doubleTreasureLevel || 1) - 1) * 1.8;

    this.activePowerUps.set(type, { remaining: duration, duration });
    soundEngine.playPowerUp();
  }

  private showPrompt(text: string) {
    this.actionPrompt = text;
    this.actionPromptTimer = 1.8;
  }

  private tick = () => {
    if (this.destroyed) return;

    const rawDt = this.clock.getDelta();
    const dt = Math.min(rawDt, 0.06);
    this.animTime += dt;

    if (this.engineMode === 'menu_backdrop') {
      this.updateMenuBackdrop(dt);
    } else if (this.engineMode === 'cinematic') {
      this.updateCinematic(dt);
    } else if (this.engineMode === 'playing') {
      this.updateGameplay(dt);
    }

    this.updateAmbientParticles(dt);
    this.renderer.render(this.scene, this.camera);

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  private afterDraw(cb: () => void) {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.destroyed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private updateAmbientParticles(dt: number) {
    if (!this.ambientParticles || !this.ambientPositions) return;
    const pos = this.ambientPositions;
    const count = pos.length / 3;
    const cx = this.camera.position.x;
    const cz = this.camera.position.z;
    const fallDir = this.activeKingdom.id === KingdomId.LAVA ? 1.8 : -1.2;

    for (let i = 0; i < count; i++) {
      pos[i * 3 + 1] += fallDir * dt;
      if (pos[i * 3 + 1] < 0) pos[i * 3 + 1] = 13;
      if (pos[i * 3 + 1] > 14) pos[i * 3 + 1] = 0.5;

      // Wrap around camera horizontally
      if (pos[i * 3] - cx > 24) pos[i * 3] -= 48;
      if (pos[i * 3] - cx < -24) pos[i * 3] += 48;
      if (pos[i * 3 + 2] - cz > 28) pos[i * 3 + 2] -= 56;
      if (pos[i * 3 + 2] - cz < -28) pos[i * 3 + 2] += 56;
    }
    (this.ambientParticles.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
  }

  private updateMenuBackdrop(dt: number) {
    if (this.explorerRig) {
      updateExplorerPose(this.explorerRig, 'idle', this.animTime, 0);
    }
    if (this.guardianRig) {
      updateGuardianPose(this.guardianRig, 'STALKING', this.animTime * 0.6);
    }
    if (this.relicAltarGroup) {
      this.relicAltarGroup.children[1].rotation.y += dt * 1.4;
      this.relicAltarGroup.children[1].position.y = 1.45 + Math.sin(this.animTime * 2.5) * 0.12;
    }
    const orbit = Math.sin(this.animTime * 0.25) * 2.6;
    this.camera.position.set(orbit, 3.6, 2.8);
    this.camera.lookAt(0, 1.8, -12);
    this.keyLight.position.set(16, 28, 12);
    this.keyLight.target.position.set(0, 0, -10);
  }

  private updateCinematic(dt: number) {
    this.cinematicTimer += dt;
    const t = Math.min(1, this.cinematicTimer / this.cinematicDuration);

    if (this.cinematicPhase === 'intro') {
      // Sweeping Cine Camera from Relic Altar to Guardian awakening behind Explorer
      if (this.explorerRig) {
        this.explorerRig.root.position.set(0, 0, 2);
        updateExplorerPose(this.explorerRig, t < 0.45 ? 'idle' : 'run', this.animTime, 0.5);
      }
      if (this.guardianRig) {
        this.guardianRig.root.position.set(0, 0, 12 - t * 3);
        updateGuardianPose(this.guardianRig, 'ROARING', this.animTime);
      }
      if (this.relicAltarGroup) {
        this.relicAltarGroup.children[1].rotation.y += dt * 4;
        if (t > 0.4) {
          this.relicAltarGroup.children[1].visible = false; // Artifact stolen!
        }
      }

      const camX = Math.sin(t * Math.PI) * 5.2;
      const camZ = THREE.MathUtils.lerp(-6, 9, t);
      const camY = THREE.MathUtils.lerp(2.4, 4.4, t);
      this.camera.position.set(camX, camY, camZ);
      this.camera.lookAt(0, 1.8, t < 0.55 ? -1 : 2);

      if (t >= 1) {
        this.skipCinematic();
      }
    } else if (this.cinematicPhase === 'victory') {
      if (this.explorerRig) {
        updateExplorerPose(this.explorerRig, 'idle', this.animTime, 0);
      }
      const angle = t * Math.PI * 1.4;
      this.camera.position.set(
        _vPlayerWorld.x + Math.sin(angle) * 5.5,
        3.2,
        _vPlayerWorld.z + Math.cos(angle) * 5.5
      );
      this.camera.lookAt(_vPlayerWorld.x, 1.4, _vPlayerWorld.z);

      if (t >= 1 && this.runConfig) {
        this.finishRun(true, `Conquered ${this.activeKingdom.name}!`);
      }
    }

    if (this.animTime - this.lastHudEmit > 0.08) {
      this.emitHud();
    }
  }

  private updateGameplay(dt: number) {
    if (!this.runConfig || !this.explorerRig || !this.guardianRig) return;

    // Timers
    if (this.slideTimer > 0) this.slideTimer = Math.max(0, this.slideTimer - dt);
    if (this.stumbleTimer > 0) this.stumbleTimer = Math.max(0, this.stumbleTimer - dt);
    if (this.invulnTimer > 0) this.invulnTimer = Math.max(0, this.invulnTimer - dt);
    if (this.sprintTimer > 0) this.sprintTimer = Math.max(0, this.sprintTimer - dt);
    if (this.specialActiveTimer > 0) this.specialActiveTimer = Math.max(0, this.specialActiveTimer - dt);
    if (this.actionPromptTimer > 0) {
      this.actionPromptTimer -= dt;
      if (this.actionPromptTimer <= 0) this.actionPrompt = null;
    }
    if (this.bufferedTurn) {
      this.bufferedTurn.timer -= dt;
      if (this.bufferedTurn.timer <= 0) this.bufferedTurn = null;
    }

    // Challenge countdown
    if (this.timeRemaining !== null) {
      this.timeRemaining -= dt;
      if (this.timeRemaining <= 0) {
        this.timeRemaining = 0;
        const ch = this.runConfig.challenge!;
        const won =
          (ch.type === 'time_distance' && this.distance >= ch.targetValue) ||
          (ch.type === 'coin_rush' && this.coins >= ch.targetValue) ||
          (ch.type === 'no_damage' && !this.damageTaken && this.distance >= ch.targetValue) ||
          (ch.type === 'artifact_hunt' && this.artifacts >= ch.targetValue);
        this.finishRun(won, won ? 'Challenge Completed!' : 'Time Expired!');
        return;
      }
    }

    // Active PowerUp decay
    for (const [k, v] of this.activePowerUps.entries()) {
      v.remaining -= dt;
      if (v.remaining <= 0) this.activePowerUps.delete(k);
    }

    const hasBoost = this.activePowerUps.has(PowerUpType.SPEED_BOOST);
    const hasShield = this.activePowerUps.has(PowerUpType.SHIELD);
    const hasMagnet = this.activePowerUps.has(PowerUpType.MAGNET);
    const hasDouble = this.activePowerUps.has(PowerUpType.DOUBLE_TREASURE);

    this.explorerRig.shieldMesh.visible = hasShield;
    this.explorerRig.magnetRing.visible = hasMagnet;
    this.explorerRig.boostAura.visible = hasBoost;
    this.explorerRig.magnetRing.rotation.z += dt * 4;
    this.explorerRig.shieldMesh.rotation.y += dt * 1.5;

    // Speed progression
    const distScale = Math.min(11, this.distance * 0.0085);
    let targetSpeed = this.baseSpeed + distScale;
    if (hasBoost) targetSpeed *= 1.55;
    else if (this.sprintTimer > 0) targetSpeed *= 1.25;
    if (this.stumbleTimer > 0) targetSpeed *= 0.65;
    this.currentSpeed = THREE.MathUtils.damp(this.currentSpeed, targetSpeed, 6, dt);

    // Advance along track
    const stepForward = this.currentSpeed * dt;
    this.segProgress += stepForward;
    this.distance += stepForward;

    const charStats = getCharacterById(this.runConfig.saveData.selectedCharacterId).baseStats;
    const multiplier = (hasDouble ? 2 : 1) * charStats.treasureMultiplier;
    this.score += Math.round(stepForward * 10 * multiplier);

    // Endless biome transition update
    if (this.runConfig.mode === GameMode.ENDLESS) {
      const targetKingdomIdx = Math.floor(this.distance / 450) % KINGDOMS.length;
      const targetKingdom = KINGDOMS[targetKingdomIdx];
      if (targetKingdom.id !== this.activeKingdom.id) {
        this.applyKingdomAtmosphere(targetKingdom.id);
        this.showPrompt(`Entering ${targetKingdom.name}`);
      }
    }

    // Check segment transition & corner handling
    let seg = this.segments[this.currentSegArrayIdx];
    if (seg && (seg.kind === 'turn_left' || seg.kind === 'turn_right') && this.bufferedTurn) {
      this.tryTurn(this.bufferedTurn.dir);
      seg = this.segments[this.currentSegArrayIdx];
    }

    if (seg && this.segProgress >= seg.length) {
      if (seg.kind === 'turn_left' || seg.kind === 'turn_right') {
        // Player reached the far wall of turn plaza without turning!
        if (hasBoost || hasShield || this.health > 1) {
          if (!hasBoost && !hasShield) {
            this.takeDamage('Missed temple turn!');
          } else if (hasShield) {
            this.activePowerUps.delete(PowerUpType.SHIELD);
            this.showPrompt('Shield Saved Turn!');
            soundEngine.playHit(true);
          }
          const neededDir = seg.kind === 'turn_left' ? -1 : 1;
          this.tryTurn(neededDir);
        } else {
          this.finishRun(false, 'Crashed into the Temple Wall!');
          return;
        }
      } else {
        this.segProgress -= seg.length;
        this.currentSegArrayIdx += 1;
      }
    }

    seg = this.segments[this.currentSegArrayIdx];
    if (!seg) return;

    // Recycle old segments behind & spawn new segments ahead
    while (this.currentSegArrayIdx > 2) {
      const old = this.segments.shift()!;
      this.worldGroup.remove(old.group);
      this.currentSegArrayIdx -= 1;
    }
    while (this.segments.length - this.currentSegArrayIdx < 8) {
      if (this.nextSegmentIndex % 4 === 3) {
        this.spawnTurnSegment();
      } else {
        this.spawnStraightSegment(false);
      }
    }

    // Lane lateral damping
    const targetLaneX = LANE_POSITIONS[this.currentLane + 1];
    this.laneX = THREE.MathUtils.damp(this.laneX, targetLaneX, 16, dt);

    // Special traversal or vertical gravity
    if (this.specialMoveTimer > 0) {
      this.specialMoveTimer -= dt;
      if (this.specialMoveType === 'zipline' || this.specialMoveType === 'rope_swing') {
        this.playerY = 2.4;
        this.velY = 0;
      } else if (this.specialMoveType === 'wall_run_left' || this.specialMoveType === 'wall_run_right') {
        this.playerY = 1.25;
        this.velY = 0;
      } else if (this.specialMoveType === 'climb') {
        this.playerY = 1.8;
        this.velY = 0;
      }
      if (this.specialMoveTimer <= 0) {
        this.specialMoveType = null;
      }
    } else {
      this.velY -= 32 * dt;
      this.playerY += this.velY * dt;
      if (this.playerY <= 0) {
        this.playerY = 0;
        this.velY = 0;
        this.jumpsUsed = 0;
      }
    }

    // Compute Player World Position & Orientation
    setDirVectors(seg.heading, _vForward, _vRight);
    _vPlayerWorld
      .copy(seg.origin)
      .addScaledVector(_vForward, this.segProgress)
      .addScaledVector(_vRight, this.laneX);
    _vPlayerWorld.y = this.playerY;

    this.explorerRig.root.position.copy(_vPlayerWorld);
    const targetYaw = headingToYaw(seg.heading);
    // Shortest-angle damp for cameraYaw
    let yawDiff = targetYaw - this.cameraYaw;
    while (yawDiff > Math.PI) yawDiff -= Math.PI * 2;
    while (yawDiff < -Math.PI) yawDiff += Math.PI * 2;
    this.cameraYaw += yawDiff * Math.min(1, dt * 10);
    this.explorerRig.root.rotation.y = this.cameraYaw;

    // Choose Explorer Animation State
    let animState: ExplorerAnimState = 'run';
    if (this.specialMoveType) animState = this.specialMoveType;
    else if (this.stumbleTimer > 0) animState = 'stumble';
    else if (this.slideTimer > 0) animState = 'slide';
    else if (this.playerY > 0.15) animState = this.jumpsUsed >= 2 ? 'double_jump' : 'jump';

    updateExplorerPose(this.explorerRig, animState, this.animTime, (this.currentSpeed - 14) / 14);

    // Footstep sound cadence
    if (this.playerY <= 0.05 && this.slideTimer <= 0 && !this.specialMoveType) {
      this.footstepAccum += this.currentSpeed * dt;
      if (this.footstepAccum >= 3.2) {
        this.footstepAccum = 0;
        soundEngine.playFootstep(this.activeKingdom.footstepSurface);
      }
    }

    // Update Obstacles & Check Collisions in current & next segment
    this.updateObstaclesAndCollisions(seg, dt, hasBoost, hasShield);
    if (this.engineMode !== 'playing') return;

    // Update Collectibles & Magnet attraction
    this.updateCollectibles(seg, dt, hasMagnet, multiplier);

    // Update Guardian AI Behavior Tree
    this.updateGuardianAI(seg, dt);
    if (this.engineMode !== 'playing') return;

    // Update Camera (smooth chase + dynamic FOV on boost + camera shake)
    const targetFov = hasBoost ? 72 : this.sprintTimer > 0 ? 66 : 62;
    if (Math.abs(this.camera.fov - targetFov) > 0.1) {
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 6, dt);
      this.camera.updateProjectionMatrix();
    }

    const camBack = 7.4;
    const camUp = 3.85;
    _vScratch.set(-Math.sin(this.cameraYaw), 0, -Math.cos(this.cameraYaw)); // Camera forward
    _vCamPos.copy(_vPlayerWorld).addScaledVector(_vScratch, -camBack);
    _vCamPos.y = _vPlayerWorld.y * 0.45 + camUp;

    if (this.cameraShakeTimer > 0 && this.settings.cameraShake) {
      this.cameraShakeTimer -= dt;
      _vCamPos.x += (Math.random() - 0.5) * this.cameraShakeIntensity;
      _vCamPos.y += (Math.random() - 0.5) * this.cameraShakeIntensity;
    }

    this.camera.position.lerp(_vCamPos, Math.min(1, dt * 14));
    _vCamTarget.copy(_vPlayerWorld).addScaledVector(_vScratch, 6.5);
    _vCamTarget.y = _vPlayerWorld.y * 0.4 + 1.35;
    this.camera.lookAt(_vCamTarget);

    // Keep Directional Shadow Light centered near player
    this.keyLight.position.set(_vPlayerWorld.x + 14, _vPlayerWorld.y + 28, _vPlayerWorld.z + 14);
    this.keyLight.target.position.copy(_vPlayerWorld);

    // Check Story / Challenge Victory Conditions
    this.checkVictoryConditions();

    // Emit HUD state at ~18Hz
    if (this.animTime - this.lastHudEmit > 0.055) {
      this.emitHud();
    }
  }

  private updateObstaclesAndCollisions(
    seg: TrackSegment,
    dt: number,
    hasBoost: boolean,
    hasShield: boolean
  ) {
    for (const obs of seg.obstacles) {
      // Animate dynamic obstacle meshes
      if (obs.kind === ObstacleKind.ROTATING_BLADE && obs.dynamicMesh) {
        obs.dynamicMesh.rotation.z += dt * 7.5;
      } else if (obs.kind === ObstacleKind.FALLING_ROCK && obs.dynamicMesh) {
        const distAhead = obs.sLocal - this.segProgress;
        if (distAhead < 14 && distAhead > -2) {
          obs.dynamicMesh.position.y = Math.max(0.75, obs.dynamicMesh.position.y - dt * 14);
        }
      } else if (obs.kind === ObstacleKind.ROLLING_LOG && obs.dynamicMesh) {
        obs.dynamicMesh.rotation.x += dt * 6;
      } else if (obs.kind === ObstacleKind.MOVING_PLATFORM && obs.dynamicMesh) {
        const osc = Math.sin(this.animTime * 2.5 + obs.phaseOffset) * 2.2;
        obs.dynamicMesh.position.x = osc;
        obs.lanes = [osc < -1.1 ? -1 : osc > 1.1 ? 1 : 0];
      }

      if (obs.hitResolved) continue;

      const sMin = obs.sLocal - 0.65;
      const sMax = obs.sLocal + obs.length - 0.25;

      if (this.segProgress > sMax && !obs.passed) {
        obs.passed = true;
        this.obstaclesDodged += 1;
        this.specialCharge = Math.min(100, this.specialCharge + 6);
      }

      if (this.segProgress < sMin || this.segProgress > sMax) continue;

      // Special Traversal Triggers
      if (obs.kind === ObstacleKind.ZIPLINE) {
        if (this.specialMoveType !== 'zipline') {
          this.specialMoveType = 'zipline';
          this.specialMoveTimer = obs.length / Math.max(10, this.currentSpeed) + 0.15;
          this.showPrompt('Zipline!');
          soundEngine.playPowerUp();
        }
        obs.hitResolved = true;
        continue;
      }

      if (obs.kind === ObstacleKind.ROPE_SWING) {
        if (this.playerY > 0.25 || hasBoost) {
          this.specialMoveType = 'rope_swing';
          this.specialMoveTimer = obs.length / Math.max(10, this.currentSpeed) + 0.15;
          this.showPrompt('Rope Swing!');
          soundEngine.playJump(true);
          obs.hitResolved = true;
          continue;
        }
      }

      if (obs.kind === ObstacleKind.WALL_RUN) {
        const wallSide = obs.phaseOffset; // -1 or 1
        if (this.currentLane === wallSide || hasBoost) {
          this.specialMoveType = wallSide === -1 ? 'wall_run_left' : 'wall_run_right';
          this.specialMoveTimer = obs.length / Math.max(10, this.currentSpeed) + 0.1;
          this.showPrompt('Wall Run!');
          obs.hitResolved = true;
          continue;
        }
      }

      // Standard Lane & Height Clearance Checks
      const laneHit = obs.lanes.includes(this.currentLane);
      if (!laneHit) continue;

      if (obs.kind === ObstacleKind.BROKEN_BRIDGE) {
        if (this.playerY > 0.45 || hasBoost || this.specialMoveType) continue;
        // Fell into chasm!
        obs.hitResolved = true;
        if (hasShield) {
          this.activePowerUps.delete(PowerUpType.SHIELD);
          this.velY = 12;
          this.showPrompt('Shield Saved Fall!');
          soundEngine.playHit(true);
        } else {
          this.finishRun(false, 'Fell into the Temple Chasm!');
          return;
        }
      } else if (obs.kind === ObstacleKind.OVERHEAD_BEAM) {
        if (this.slideTimer > 0 || hasBoost) continue;
        this.handleObstacleImpact(obs, hasBoost, hasShield);
      } else if (obs.kind === ObstacleKind.CLIMB_WALL) {
        if (this.playerY > 0.35 || hasBoost) {
          this.specialMoveType = 'climb';
          this.specialMoveTimer = 0.45;
          this.showPrompt('Wall Climb!');
          obs.hitResolved = true;
          continue;
        }
        this.handleObstacleImpact(obs, hasBoost, hasShield);
      } else {
        // Jumpable ground obstacle
        if (this.playerY > 0.85 || hasBoost) continue;
        this.handleObstacleImpact(obs, hasBoost, hasShield);
      }
    }
  }

  private handleObstacleImpact(obs: ObstacleInstance, hasBoost: boolean, hasShield: boolean) {
    obs.hitResolved = true;
    if (hasBoost) return;
    if (this.invulnTimer > 0) return;

    if (hasShield) {
      this.activePowerUps.delete(PowerUpType.SHIELD);
      this.invulnTimer = 1.4;
      this.showPrompt('Shield Absorbed Impact!');
      soundEngine.playHit(true);
      this.triggerShake(0.25, 0.25);
      return;
    }

    this.takeDamage('Struck Temple Obstacle!');
  }

  private takeDamage(reason: string) {
    this.damageTaken = true;
    this.health -= 1;
    this.stumbleTimer = 0.85;
    this.invulnTimer = 1.6;
    this.guardianDistance = Math.max(0, this.guardianDistance - 5.2);
    this.guardianState = 'SURGING';
    soundEngine.playHit(false);
    soundEngine.playGuardianRoar();
    this.triggerShake(0.45, 0.45);
    this.showPrompt(this.health > 0 ? 'Stumbled! Guardian Closing In!' : reason);

    if (this.health <= 0 || this.guardianDistance <= 0.5) {
      this.finishRun(false, 'Caught by the Ancient Guardian!');
    }
  }

  private updateCollectibles(
    seg: TrackSegment,
    dt: number,
    hasMagnet: boolean,
    multiplier: number
  ) {
    const magnetRange = hasMagnet ? 11.5 : 2.1;

    for (const item of seg.collectibles) {
      if (item.collected) continue;
      item.mesh.rotation.y += dt * 3.2;

      // Magnet pull towards player
      const distSq = item.worldPos.distanceToSquared(_vPlayerWorld);
      if (distSq < magnetRange * magnetRange && (hasMagnet || item.kind === 'coin')) {
        if (hasMagnet) {
          item.worldPos.lerp(_vPlayerWorld, Math.min(1, dt * 10));
          item.mesh.visible = false; // snapped into collection
        }
      }

      if (distSq < 2.2 * 2.2 || (hasMagnet && distSq < 6.5 * 6.5)) {
        item.collected = true;
        item.mesh.visible = false;

        if (item.kind === 'coin') {
          const val = Math.round(1 * multiplier);
          this.coins += val;
          this.score += 25 * val;
          this.specialCharge = Math.min(100, this.specialCharge + 2.5);
          soundEngine.playCoin();
        } else if (item.kind === 'gem') {
          const val = Math.round(1 * multiplier);
          this.gems += val;
          this.score += 250 * val;
          this.specialCharge = Math.min(100, this.specialCharge + 10);
          soundEngine.playGem();
        } else if (item.kind === 'artifact') {
          this.artifacts += 1;
          this.gems += 2;
          this.score += 750;
          this.specialCharge = 100;
          this.showPrompt('Rare Artifact Recovered!');
          soundEngine.playVictoryFanfare();
        } else if (item.kind === 'powerup' && item.powerUpType) {
          this.activatePowerUp(item.powerUpType);
          const names: Record<PowerUpType, string> = {
            [PowerUpType.MAGNET]: 'Coin Magnet!',
            [PowerUpType.SHIELD]: 'Ancient Shield!',
            [PowerUpType.SPEED_BOOST]: 'Blazing Boost!',
            [PowerUpType.DOUBLE_TREASURE]: '2x Treasure!',
            [PowerUpType.HEALTH_ORB]: 'Health Restored!',
          };
          this.showPrompt(names[item.powerUpType]);
        }
      }
    }
  }

  private updateGuardianAI(seg: TrackSegment, dt: number) {
    if (!this.guardianRig) return;

    this.guardianAnimTime += dt;
    // Slowly drift back if running cleanly, surge during attacks or stumbles
    if (this.stumbleTimer <= 0 && this.guardianState === 'STALKING') {
      this.guardianDistance = Math.min(13.5, this.guardianDistance + dt * 0.45);
    }

    this.guardianAttackCooldown -= dt;
    const isBossPhase =
      this.runConfig?.mode === GameMode.STORY &&
      this.distance >= this.activeKingdom.storyDistanceGoal * 0.78;

    if (this.guardianAttackCooldown <= 0) {
      this.guardianAttackCooldown = isBossPhase ? 4.5 : 8.5;
      this.guardianState = Math.random() > 0.45 ? 'ATTACK_SLAM' : 'ROARING';
      soundEngine.playGuardianRoar();
      this.triggerShake(0.32, 0.35);
      if (isBossPhase) {
        this.showPrompt(`${this.activeKingdom.bossName} Attacks!`);
      }
      window.setTimeout(() => {
        if (!this.destroyed && this.engineMode === 'playing') {
          this.guardianState = 'STALKING';
        }
      }, 1500);
    }

    const chaseIntensity = 1 - Math.min(1, this.guardianDistance / 15);
    soundEngine.setMusicContext(this.activeKingdom.id, chaseIntensity);

    // Position Guardian behind Explorer along track vector
    setDirVectors(seg.heading, _vForward, _vRight);
    _vGuardianWorld
      .copy(_vPlayerWorld)
      .addScaledVector(_vForward, -this.guardianDistance);
    _vGuardianWorld.y = 0;

    this.guardianRig.root.position.lerp(_vGuardianWorld, Math.min(1, dt * 8));
    this.guardianRig.root.rotation.y = this.cameraYaw;
    updateGuardianPose(this.guardianRig, this.guardianState, this.guardianAnimTime);
  }

  private checkVictoryConditions() {
    if (!this.runConfig) return;

    if (this.runConfig.mode === GameMode.STORY) {
      if (this.distance >= this.activeKingdom.storyDistanceGoal) {
        if (this.settings.cinematicsEnabled) {
          this.engineMode = 'cinematic';
          this.cinematicPhase = 'victory';
          this.cinematicTimer = 0;
          this.cinematicDuration = 2.6;
          soundEngine.playVictoryFanfare();
        } else {
          this.finishRun(true, `Conquered ${this.activeKingdom.name}!`);
        }
      }
    } else if (this.runConfig.mode === GameMode.CHALLENGE && this.runConfig.challenge) {
      const ch = this.runConfig.challenge;
      if (ch.type === 'time_distance' && this.distance >= ch.targetValue) {
        this.finishRun(true, 'Sprint Challenge Cleared!');
      } else if (ch.type === 'coin_rush' && this.coins >= ch.targetValue) {
        this.finishRun(true, 'Gold Rush Cleared!');
      } else if (ch.type === 'no_damage' && this.distance >= ch.targetValue && !this.damageTaken) {
        this.finishRun(true, 'Untouchable Survival Cleared!');
      } else if (ch.type === 'artifact_hunt' && this.artifacts >= ch.targetValue) {
        this.finishRun(true, 'All Relics Recovered!');
      }
    }
  }

  private finishRun(victory: boolean, reason: string) {
    if (this.engineMode === 'ended') return;
    this.engineMode = 'ended';
    soundEngine.stopMusic();
    if (victory) soundEngine.playVictoryFanfare();

    const prevBest = this.runConfig?.saveData.highScore || 0;
    const result: RunResult = {
      mode: this.runConfig?.mode || GameMode.ENDLESS,
      kingdom: this.activeKingdom.id,
      challengeId: this.runConfig?.challenge?.id,
      victory,
      score: Math.round(this.score),
      distance: Math.round(this.distance),
      coinsCollected: this.coins,
      gemsCollected: this.gems,
      artifactsCollected: this.artifacts,
      obstaclesDodged: this.obstaclesDodged,
      newHighScore: Math.round(this.score) > prevBest,
      reason,
    };

    this.emitHud();
    this.callbacks.onRunEnd(result);
  }

  private triggerShake(duration: number, intensity: number) {
    this.cameraShakeTimer = duration;
    this.cameraShakeIntensity = intensity;
  }

  private emitHud() {
    this.lastHudEmit = this.animTime;
    const activePowerUps: ActivePowerUpState[] = [];
    for (const [type, v] of this.activePowerUps.entries()) {
      activePowerUps.push({ type, remaining: v.remaining, duration: v.duration });
    }

    let missionProgress = 0;
    let missionLabel = `${Math.round(this.distance)} m`;
    let bossActive = false;

    if (this.runConfig?.mode === GameMode.STORY) {
      const goal = this.activeKingdom.storyDistanceGoal;
      missionProgress = Math.min(1, this.distance / goal);
      missionLabel = `${Math.round(this.distance)} / ${goal} m`;
      bossActive = this.distance >= goal * 0.78;
    } else if (this.runConfig?.mode === GameMode.CHALLENGE && this.runConfig.challenge) {
      const ch = this.runConfig.challenge;
      const cur =
        ch.type === 'coin_rush'
          ? this.coins
          : ch.type === 'artifact_hunt'
          ? this.artifacts
          : Math.round(this.distance);
      missionProgress = Math.min(1, cur / ch.targetValue);
      missionLabel = `${cur} / ${ch.targetValue}`;
    } else {
      const nextBiome = 450 - (this.distance % 450);
      missionProgress = (this.distance % 450) / 450;
      missionLabel = `Next Kingdom in ${Math.round(nextBiome)} m`;
    }

    const charStats = getCharacterById(this.runConfig?.saveData.selectedCharacterId || 'kaelen').baseStats;
    const multiplier = (this.activePowerUps.has(PowerUpType.DOUBLE_TREASURE) ? 2 : 1) * charStats.treasureMultiplier;

    this.callbacks.onTelemetry({
      distance: Math.round(this.distance),
      score: Math.round(this.score),
      coins: this.coins,
      gems: this.gems,
      artifacts: this.artifacts,
      health: this.health,
      maxHealth: this.maxHealth,
      speed: Math.round(this.currentSpeed * 2.4),
      multiplier: Number(multiplier.toFixed(2)),
      guardianDistance: Number(this.guardianDistance.toFixed(1)),
      guardianState: this.guardianState,
      currentKingdom: this.activeKingdom.id,
      activePowerUps,
      specialCharge: Math.round(this.specialCharge),
      specialActive: this.specialActiveTimer > 0,
      actionPrompt: this.actionPrompt,
      cinematicTitle:
        this.engineMode === 'cinematic'
          ? this.cinematicPhase === 'intro'
            ? this.activeKingdom.title
            : `${this.activeKingdom.name} Conquered`
          : null,
      cinematicSubtitle:
        this.engineMode === 'cinematic'
          ? this.cinematicPhase === 'intro'
            ? `${this.activeKingdom.artifactName} Claimed — Outrun ${this.activeKingdom.bossName}!`
            : `Reward unlocked and next Kingdom portal opened.`
          : null,
      isCinematic: this.engineMode === 'cinematic',
      missionProgress,
      missionLabel,
      bossActive,
      timeRemaining: this.timeRemaining !== null ? Math.ceil(this.timeRemaining) : null,
    });
  }

  public destroy() {
    this.destroyed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    soundEngine.stopMusic();
    this.resizeObserver.disconnect();
    window.removeEventListener('keydown', this.handleKeyDownBound);

    const canvas = this.renderer.domElement;
    canvas.removeEventListener('touchstart', this.onTouchStart);
    canvas.removeEventListener('touchmove', this.onTouchMove);
    canvas.removeEventListener('touchend', this.onTouchEnd);
    canvas.removeEventListener('mousedown', this.onMouseDown);
    canvas.removeEventListener('mouseup', this.onMouseUp);

    this.coinGeo.dispose();
    this.coinMat.dispose();
    this.gemGeo.dispose();
    this.gemMat.dispose();
    this.artifactGeo.dispose();
    this.artifactMat.dispose();
    this.trackTextures.forEach((t) => t.dispose());
    this.renderer.dispose();
    if (canvas.parentElement === this.container) {
      this.container.removeChild(canvas);
    }
  }
}
