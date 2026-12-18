import { KingdomId, MissionDefinition, RunResult, SaveGameData } from './types';

const STORAGE_KEY = 'temple_run_lost_kingdom_save_v1';

export const MISSIONS: MissionDefinition[] = [
  {
    id: 'mis_distance_500',
    title: 'First Expedition',
    description: 'Run a cumulative distance of 500 meters across any kingdom.',
    metric: 'total_distance',
    target: 500,
    rewardCoins: 250,
    rewardGems: 3,
  },
  {
    id: 'mis_coins_150',
    title: 'Relic Hunter',
    description: 'Collect 150 Gold Coins during temple runs.',
    metric: 'total_coins',
    target: 150,
    rewardCoins: 300,
    rewardGems: 4,
  },
  {
    id: 'mis_dodge_40',
    title: 'Trap Evader',
    description: 'Successfully evade 40 obstacles and temple traps.',
    metric: 'obstacles_dodged',
    target: 40,
    rewardCoins: 350,
    rewardGems: 5,
  },
  {
    id: 'mis_gems_15',
    title: 'Gemstone Seeker',
    description: 'Gather 15 Ancient Gems along the perilous ruins.',
    metric: 'total_gems',
    target: 15,
    rewardCoins: 450,
    rewardGems: 6,
  },
  {
    id: 'mis_artifacts_5',
    title: 'Keeper of Relics',
    description: 'Recover 5 Rare Kingdom Artifacts.',
    metric: 'artifacts_collected',
    target: 5,
    rewardCoins: 600,
    rewardGems: 10,
  },
  {
    id: 'mis_distance_3000',
    title: 'Legend of the Six Kingdoms',
    description: 'Cover 3,000 meters total across all expeditions.',
    metric: 'total_distance',
    target: 3000,
    rewardCoins: 1000,
    rewardGems: 15,
  },
];

export const DEFAULT_SAVE: SaveGameData = {
  coins: 450,
  gems: 5,
  highScore: 0,
  bestDistance: 0,
  selectedCharacterId: 'kaelen',
  selectedCostumes: { kaelen: 'kaelen_classic' },
  unlockedCharacters: ['kaelen'],
  unlockedCostumes: ['kaelen_classic'],
  completedKingdoms: [],
  unlockedKingdoms: [KingdomId.JUNGLE],
  completedChallenges: [],
  claimedMissions: [],
  stats: {
    totalDistance: 0,
    totalCoins: 0,
    totalGems: 0,
    artifactsCollected: 0,
    runsCompleted: 0,
    obstaclesDodged: 0,
  },
  upgrades: {
    magnetLevel: 1,
    shieldLevel: 1,
    boostLevel: 1,
    doubleTreasureLevel: 1,
    starterHeadstart: 1,
    reviveTotems: 1,
  },
  settings: {
    masterVolume: 0.8,
    sfxVolume: 0.85,
    musicVolume: 0.6,
    graphicsQuality: 'high',
    touchControlsVisible: true,
    cameraShake: true,
    cinematicsEnabled: true,
  },
  leaderboard: [
    {
      id: 'lb_1',
      playerName: 'Aurelia_X',
      characterName: 'Boreal Kryos',
      kingdom: KingdomId.FROZEN,
      distance: 2840,
      score: 48200,
    },
    {
      id: 'lb_2',
      playerName: 'ValenRaider',
      characterName: 'Zephyr Astra',
      kingdom: KingdomId.SKY,
      distance: 2150,
      score: 36400,
    },
    {
      id: 'lb_3',
      playerName: 'PyroHunter',
      characterName: 'Ignis Vorn',
      kingdom: KingdomId.LAVA,
      distance: 1680,
      score: 27900,
    },
    {
      id: 'lb_4',
      playerName: 'DuneRunner99',
      characterName: 'Tariq Al-Rashed',
      kingdom: KingdomId.DESERT,
      distance: 1120,
      score: 18500,
    },
  ],
};

export function loadSaveGame(): SaveGameData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return structuredClone(DEFAULT_SAVE);
    const parsed = JSON.parse(raw) as Partial<SaveGameData>;
    return {
      ...structuredClone(DEFAULT_SAVE),
      ...parsed,
      stats: { ...DEFAULT_SAVE.stats, ...(parsed.stats || {}) },
      upgrades: { ...DEFAULT_SAVE.upgrades, ...(parsed.upgrades || {}) },
      settings: { ...DEFAULT_SAVE.settings, ...(parsed.settings || {}) },
      selectedCostumes: { ...DEFAULT_SAVE.selectedCostumes, ...(parsed.selectedCostumes || {}) },
      leaderboard: parsed.leaderboard?.length ? parsed.leaderboard : structuredClone(DEFAULT_SAVE.leaderboard),
    };
  } catch {
    return structuredClone(DEFAULT_SAVE);
  }
}

export function persistSaveGame(data: SaveGameData): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota errors in restricted frames
  }
}

export function applyRunToSave(save: SaveGameData, result: RunResult, characterName: string): SaveGameData {
  const next: SaveGameData = structuredClone(save);
  next.coins += result.coinsCollected;
  next.gems += result.gemsCollected;
  if (result.score > next.highScore) next.highScore = result.score;
  if (result.distance > next.bestDistance) next.bestDistance = result.distance;

  next.stats.totalDistance += Math.round(result.distance);
  next.stats.totalCoins += result.coinsCollected;
  next.stats.totalGems += result.gemsCollected;
  next.stats.artifactsCollected += result.artifactsCollected;
  next.stats.runsCompleted += 1;
  next.stats.obstaclesDodged += result.obstaclesDodged;

  if (result.victory) {
    if (result.mode === 'story') {
      if (!next.completedKingdoms.includes(result.kingdom)) {
        next.completedKingdoms.push(result.kingdom);
      }
      const order = [
        KingdomId.JUNGLE,
        KingdomId.DESERT,
        KingdomId.LAVA,
        KingdomId.SKY,
        KingdomId.UNDERWATER,
        KingdomId.FROZEN,
      ];
      const idx = order.indexOf(result.kingdom);
      if (idx >= 0 && idx + 1 < order.length) {
        const nextK = order[idx + 1];
        if (!next.unlockedKingdoms.includes(nextK)) {
          next.unlockedKingdoms.push(nextK);
        }
      }
    }
    if (result.mode === 'challenge' && result.challengeId) {
      if (!next.completedChallenges.includes(result.challengeId)) {
        next.completedChallenges.push(result.challengeId);
      }
    }
  }

  // Update player entry on leaderboard
  const existingIdx = next.leaderboard.findIndex((e) => e.isPlayer);
  const playerEntry = {
    id: 'player_best',
    playerName: 'You (Explorer)',
    characterName,
    kingdom: result.kingdom,
    distance: next.bestDistance,
    score: next.highScore,
    isPlayer: true,
  };
  if (existingIdx >= 0) {
    if (result.score >= next.leaderboard[existingIdx].score) {
      next.leaderboard[existingIdx] = playerEntry;
    }
  } else if (result.score > 0) {
    next.leaderboard.push(playerEntry);
  }
  next.leaderboard.sort((a, b) => b.score - a.score);

  persistSaveGame(next);
  return next;
}
