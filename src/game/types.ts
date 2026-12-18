export enum KingdomId {
  JUNGLE = 'jungle',
  DESERT = 'desert',
  LAVA = 'lava',
  SKY = 'sky',
  UNDERWATER = 'underwater',
  FROZEN = 'frozen',
}

export enum GameMode {
  STORY = 'story',
  ENDLESS = 'endless',
  CHALLENGE = 'challenge',
}

export enum ScreenState {
  SPLASH = 'splash',
  MAIN_MENU = 'main_menu',
  STORY_MAP = 'story_map',
  ENDLESS_SETUP = 'endless_setup',
  CHALLENGES = 'challenges',
  CHARACTERS = 'characters',
  SHOP = 'shop',
  MISSIONS = 'missions',
  SETTINGS = 'settings',
  UE_CODEX = 'ue_codex',
  PLAYING = 'playing',
  PAUSED = 'paused',
  GAME_OVER = 'game_over',
  VICTORY = 'victory',
}

export enum PowerUpType {
  MAGNET = 'magnet',
  SHIELD = 'shield',
  SPEED_BOOST = 'speed_boost',
  DOUBLE_TREASURE = 'double_treasure',
  HEALTH_ORB = 'health_orb',
}

export enum ObstacleKind {
  LOW_SPIKES = 'low_spikes',
  FALLING_ROCK = 'falling_rock',
  BROKEN_BRIDGE = 'broken_bridge',
  FIRE_TRAP = 'fire_trap',
  ROTATING_BLADE = 'rotating_blade',
  MOVING_PLATFORM = 'moving_platform',
  COLLAPSING_FLOOR = 'collapsing_floor',
  ROLLING_LOG = 'rolling_log',
  HAZARD_POOL = 'hazard_pool',
  OVERHEAD_BEAM = 'overhead_beam',
  FALLING_PILLAR = 'falling_pillar',
  WALL_RUN = 'wall_run',
  ROPE_SWING = 'rope_swing',
  ZIPLINE = 'zipline',
  CLIMB_WALL = 'climb_wall',
}

export interface KingdomDefinition {
  id: KingdomId;
  order: number;
  name: string;
  title: string;
  subtitle: string;
  storyIntro: string;
  artifactName: string;
  bossName: string;
  storyDistanceGoal: number;
  rewardCoins: number;
  rewardGems: number;
  artworkUrl: string;
  accentHex: string;
  palette: {
    skyHex: number;
    fogHex: number;
    fogDensity: number;
    keyLightHex: number;
    keyIntensity: number;
    hemiSkyHex: number;
    hemiGroundHex: number;
    hemiIntensity: number;
    stoneHex: number;
    trimHex: number;
    sideHex: number;
    hazardHex: number;
    hazardEmissiveHex: number;
    accentEmissiveHex: number;
    ambientParticleHex: number;
  };
  footstepSurface: 'stone' | 'sand' | 'obsidian' | 'cloud' | 'water' | 'snow';
}

export interface CharacterCostume {
  id: string;
  name: string;
  costCoins: number;
  primaryHex: number;
  secondaryHex: number;
  accentHex: number;
  skinHex: number;
}

export interface CharacterDefinition {
  id: string;
  name: string;
  title: string;
  lore: string;
  unlockCostCoins: number;
  unlockCostGems: number;
  specialAbilityName: string;
  specialAbilityDesc: string;
  headgear: 'fedora' | 'hood' | 'turban' | 'helm' | 'crest' | 'tiara' | 'crown';
  baseStats: {
    agility: number;
    magnetBonus: number;
    shieldBonus: number;
    treasureMultiplier: number;
  };
  costumes: CharacterCostume[];
}

export interface ChallengeDefinition {
  id: string;
  title: string;
  description: string;
  kingdom: KingdomId;
  type: 'time_distance' | 'coin_rush' | 'no_damage' | 'artifact_hunt';
  targetValue: number;
  timeLimitSeconds: number;
  rewardCoins: number;
  rewardGems: number;
  difficulty: 'Standard' | 'Hard' | 'Relic Master';
}

export interface MissionDefinition {
  id: string;
  title: string;
  description: string;
  metric: 'total_distance' | 'total_coins' | 'total_gems' | 'artifacts_collected' | 'runs_completed' | 'obstacles_dodged';
  target: number;
  rewardCoins: number;
  rewardGems: number;
}

export interface ShopUpgrades {
  magnetLevel: number; // 1..5
  shieldLevel: number; // 1..5
  boostLevel: number; // 1..5
  doubleTreasureLevel: number; // 1..5
  starterHeadstart: number; // consumable count
  reviveTotems: number; // consumable count
}

export interface GameSettings {
  masterVolume: number; // 0..1
  sfxVolume: number; // 0..1
  musicVolume: number; // 0..1
  graphicsQuality: 'high' | 'balanced';
  touchControlsVisible: boolean;
  cameraShake: boolean;
  cinematicsEnabled: boolean;
}

export interface LeaderboardEntry {
  id: string;
  playerName: string;
  characterName: string;
  kingdom: KingdomId;
  distance: number;
  score: number;
  isPlayer?: boolean;
}

export interface SaveGameData {
  coins: number;
  gems: number;
  highScore: number;
  bestDistance: number;
  selectedCharacterId: string;
  selectedCostumes: Record<string, string>;
  unlockedCharacters: string[];
  unlockedCostumes: string[];
  completedKingdoms: KingdomId[];
  unlockedKingdoms: KingdomId[];
  completedChallenges: string[];
  claimedMissions: string[];
  stats: {
    totalDistance: number;
    totalCoins: number;
    totalGems: number;
    artifactsCollected: number;
    runsCompleted: number;
    obstaclesDodged: number;
  };
  upgrades: ShopUpgrades;
  settings: GameSettings;
  leaderboard: LeaderboardEntry[];
}

export interface ActivePowerUpState {
  type: PowerUpType;
  remaining: number;
  duration: number;
}

export interface HudTelemetry {
  distance: number;
  score: number;
  coins: number;
  gems: number;
  artifacts: number;
  health: number;
  maxHealth: number;
  speed: number;
  multiplier: number;
  guardianDistance: number; // 0m = caught, 18m = safe
  guardianState: 'STALKING' | 'SURGING' | 'ROARING' | 'ATTACK_SLAM';
  currentKingdom: KingdomId;
  activePowerUps: ActivePowerUpState[];
  specialCharge: number; // 0..100
  specialActive: boolean;
  actionPrompt: string | null;
  cinematicTitle: string | null;
  cinematicSubtitle: string | null;
  isCinematic: boolean;
  missionProgress: number; // 0..1
  missionLabel: string;
  bossActive: boolean;
  timeRemaining: number | null;
}

export interface RunResult {
  mode: GameMode;
  kingdom: KingdomId;
  challengeId?: string;
  victory: boolean;
  score: number;
  distance: number;
  coinsCollected: number;
  gemsCollected: number;
  artifactsCollected: number;
  obstaclesDodged: number;
  newHighScore: boolean;
  reason: string;
}
