import { useState } from 'react';
import {
  ArrowLeft,
  Award,
  Check,
  Coins,
  Compass,
  Crown,
  Flame,
  Gem,
  Lock,
  Magnet,
  Play,
  RotateCcw,
  Settings as SettingsIcon,
  Shield,
  ShoppingBag,
  Sparkles,
  Swords,
  Trophy,
  User,
  Zap,
} from 'lucide-react';
import { CHARACTERS, getCharacterById } from '../game/characters';
import { CHALLENGES, getKingdomById, KINGDOMS } from '../game/kingdoms';
import { MISSIONS } from '../game/storage';
import {
  ChallengeDefinition,
  GameMode,
  GameSettings,
  KingdomId,
  RunResult,
  SaveGameData,
  ScreenState,
} from '../game/types';
import { CharacterTurntable } from './CharacterTurntable';

interface ArtworkImageProps {
  src: string;
  alt: string;
  className?: string;
}

function ArtworkImage({ src, alt, className = '' }: ArtworkImageProps) {
  const [failed, setFailed] = useState(false);
  if (failed) {
    return (
      <div
        className={`bg-gradient-to-br from-stone-900 via-stone-800 to-amber-950/60 flex items-center justify-center ${className}`}
      >
        <Compass className="w-8 h-8 text-amber-500/60" />
      </div>
    );
  }
  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}

interface TopHeaderProps {
  title: string;
  saveData: SaveGameData;
  onBack: () => void;
}

function SubScreenHeader({ title, saveData, onBack }: TopHeaderProps) {
  return (
    <div className="flex items-center justify-between gap-6 px-6 py-4 border-b border-stone-800 bg-[#0c1018]">
      <div className="flex items-center gap-4">
        <button
          onClick={onBack}
          className="px-4 py-2 rounded-lg bg-stone-900 border border-stone-700 text-stone-200 hover:border-amber-500/50 text-sm font-medium flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Main Menu</span>
        </button>
        <h1 className="font-display text-xl md:text-2xl font-bold text-amber-300 whitespace-nowrap">
          {title}
        </h1>
      </div>

      <div className="flex items-center gap-5 text-sm font-mono-tabular">
        <div className="flex items-center gap-1.5 text-stone-100">
          <Coins className="w-4 h-4 text-amber-400" />
          <span>{saveData.coins.toLocaleString()}</span>
        </div>
        <div className="flex items-center gap-1.5 text-stone-100">
          <Gem className="w-4 h-4 text-sky-400" />
          <span>{saveData.gems.toLocaleString()}</span>
        </div>
      </div>
    </div>
  );
}

/* ==================== SPLASH SCREEN ==================== */
export function SplashScreen({ onEnter }: { onEnter: () => void }) {
  return (
    <div className="fixed inset-0 z-30 bg-[#080b10] flex flex-col justify-end">
      <ArtworkImage
        src={KINGDOMS[0].artworkUrl}
        alt="Ancient Jungle Temple Sanctuary"
        className="absolute inset-0 w-full h-full object-cover"
      />
      <div className="absolute inset-0 bg-gradient-to-t from-[#080b10] via-[#080b10]/65 to-black/30" />

      <div className="relative z-10 max-w-5xl mx-auto w-full px-6 pb-14 md:pb-20 flex flex-col items-start">
        <p className="text-xs md:text-sm tracking-widest uppercase text-amber-400 font-semibold mb-3">
          Six Kingdoms · One Ancient Relic · Relentless Pursuit
        </p>
        <h1 className="font-display text-4xl sm:text-5xl md:text-6xl font-extrabold text-stone-50 tracking-tight text-balance max-w-3xl">
          Temple Run: The Lost Kingdom
        </h1>
        <p className="mt-4 text-sm md:text-base text-stone-300 max-w-xl leading-relaxed">
          Claim the forbidden Sun Relic, awaken the colossal Stone Guardian, and outrun six perilous realms from emerald canopies to glacial peaks.
        </p>

        <div className="mt-8 flex items-center gap-4">
          <button
            onClick={onEnter}
            className="px-7 py-3.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-stone-950 font-bold text-base flex items-center gap-2.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Play className="w-5 h-5 fill-stone-950" />
            <span>Enter the Temple</span>
          </button>
        </div>
      </div>
    </div>
  );
}

/* ==================== MAIN MENU OVERLAY ==================== */
interface MainMenuProps {
  saveData: SaveGameData;
  onQuickPlay: () => void;
  onNavigate: (screen: ScreenState) => void;
}

export function MainMenuOverlay({ saveData, onQuickPlay, onNavigate }: MainMenuProps) {
  const char = getCharacterById(saveData.selectedCharacterId);

  return (
    <div className="fixed inset-0 z-20 pointer-events-none flex flex-col justify-between p-5 md:p-8">
      {/* Top Bar */}
      <div className="flex items-center justify-between gap-6 pointer-events-auto">
        <div>
          <h1 className="font-display text-2xl md:text-3xl font-extrabold text-amber-300 tracking-wide">
            Temple Run: The Lost Kingdom
          </h1>
          <div className="mt-1 flex items-center gap-2 text-xs text-stone-300">
            <span>Explorer: {char.name}</span>
            <span className="text-stone-600">·</span>
            <span className="font-mono-tabular">Best {saveData.bestDistance.toLocaleString()} m</span>
            <span className="text-stone-600">·</span>
            <span className="font-mono-tabular">High Score {saveData.highScore.toLocaleString()}</span>
          </div>
        </div>

        <div className="flex items-center gap-5 bg-[#0b0f17]/95 border border-stone-800 rounded-xl px-4 py-2.5 text-sm font-mono-tabular">
          <div className="flex items-center gap-1.5">
            <Coins className="w-4 h-4 text-amber-400" />
            <span>{saveData.coins.toLocaleString()}</span>
          </div>
          <div className="flex items-center gap-1.5">
            <Gem className="w-4 h-4 text-sky-400" />
            <span>{saveData.gems.toLocaleString()}</span>
          </div>
        </div>
      </div>

      {/* Left-docked Clean Navigation Column (leaves center-right 3D scene open!) */}
      <div className="my-auto pointer-events-auto w-full max-w-xs space-y-2.5">
        <button
          onClick={onQuickPlay}
          className="w-full px-5 py-3.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-stone-950 font-bold text-base flex items-center justify-between transition-colors cursor-pointer"
        >
          <span className="flex items-center gap-2.5">
            <Play className="w-5 h-5 fill-stone-950" />
            <span>Play</span>
          </span>
          <span className="text-xs font-semibold text-stone-900">Quick Run</span>
        </button>

        <div className="grid grid-cols-2 gap-2">
          <button
            onClick={() => onNavigate(ScreenState.STORY_MAP)}
            className="px-3.5 py-2.5 rounded-xl bg-[#0c1018]/95 border border-stone-800 hover:border-amber-500/60 text-stone-100 text-sm font-medium flex items-center gap-2 transition-colors whitespace-nowrap cursor-pointer"
          >
            <Compass className="w-4 h-4 text-amber-400 shrink-0" />
            <span>Story Mode</span>
          </button>
          <button
            onClick={() => onNavigate(ScreenState.ENDLESS_SETUP)}
            className="px-3.5 py-2.5 rounded-xl bg-[#0c1018]/95 border border-stone-800 hover:border-amber-500/60 text-stone-100 text-sm font-medium flex items-center gap-2 transition-colors whitespace-nowrap cursor-pointer"
          >
            <Flame className="w-4 h-4 text-amber-400 shrink-0" />
            <span>Endless Mode</span>
          </button>
          <button
            onClick={() => onNavigate(ScreenState.CHALLENGES)}
            className="px-3.5 py-2.5 rounded-xl bg-[#0c1018]/95 border border-stone-800 hover:border-amber-500/60 text-stone-100 text-sm font-medium flex items-center gap-2 transition-colors whitespace-nowrap cursor-pointer"
          >
            <Swords className="w-4 h-4 text-amber-400 shrink-0" />
            <span>Challenges</span>
          </button>
          <button
            onClick={() => onNavigate(ScreenState.CHARACTERS)}
            className="px-3.5 py-2.5 rounded-xl bg-[#0c1018]/95 border border-stone-800 hover:border-amber-500/60 text-stone-100 text-sm font-medium flex items-center gap-2 transition-colors whitespace-nowrap cursor-pointer"
          >
            <User className="w-4 h-4 text-amber-400 shrink-0" />
            <span>Characters</span>
          </button>
          <button
            onClick={() => onNavigate(ScreenState.SHOP)}
            className="px-3.5 py-2.5 rounded-xl bg-[#0c1018]/95 border border-stone-800 hover:border-amber-500/60 text-stone-100 text-sm font-medium flex items-center gap-2 transition-colors whitespace-nowrap cursor-pointer"
          >
            <ShoppingBag className="w-4 h-4 text-amber-400 shrink-0" />
            <span>Shop</span>
          </button>
          <button
            onClick={() => onNavigate(ScreenState.MISSIONS)}
            className="px-3.5 py-2.5 rounded-xl bg-[#0c1018]/95 border border-stone-800 hover:border-amber-500/60 text-stone-100 text-sm font-medium flex items-center gap-2 transition-colors whitespace-nowrap cursor-pointer"
          >
            <Award className="w-4 h-4 text-amber-400 shrink-0" />
            <span>Missions</span>
          </button>
          <button
            onClick={() => onNavigate(ScreenState.SETTINGS)}
            className="px-3.5 py-2.5 rounded-xl bg-[#0c1018]/95 border border-stone-800 hover:border-amber-500/60 text-stone-100 text-sm font-medium flex items-center gap-2 transition-colors whitespace-nowrap cursor-pointer"
          >
            <SettingsIcon className="w-4 h-4 text-amber-400 shrink-0" />
            <span>Settings</span>
          </button>
          <button
            onClick={() => onNavigate(ScreenState.UE_CODEX)}
            className="px-3.5 py-2.5 rounded-xl bg-[#0c1018]/95 border border-stone-800 hover:border-amber-500/60 text-stone-100 text-sm font-medium flex items-center gap-2 transition-colors whitespace-nowrap cursor-pointer"
          >
            <Crown className="w-4 h-4 text-amber-400 shrink-0" />
            <span>UE 5.9 Codex</span>
          </button>
        </div>

        <button
          onClick={() => onNavigate(ScreenState.SPLASH)}
          className="w-full px-4 py-2 rounded-xl bg-[#0c1018]/85 border border-stone-800/80 hover:border-stone-600 text-stone-400 hover:text-stone-200 text-xs font-medium text-center transition-colors cursor-pointer"
        >
          Exit to Title Screen
        </button>
      </div>

      {/* Quiet bottom helper line */}
      <div className="text-xs text-stone-400 flex items-center gap-3">
        <span>Controls: Arrow Keys / WASD / Mouse Drag / Touch Swipe</span>
        <span className="text-stone-700">·</span>
        <span>Press Space to Jump & Double Jump</span>
      </div>
    </div>
  );
}

/* ==================== STORY MODE MAP ==================== */
interface StoryMapScreenProps {
  saveData: SaveGameData;
  onStartStory: (kingdom: KingdomId, useHeadstart: boolean) => void;
  onBack: () => void;
}

export function StoryMapScreen({ saveData, onStartStory, onBack }: StoryMapScreenProps) {
  const [useHeadstart, setUseHeadstart] = useState(false);

  return (
    <div className="fixed inset-0 z-30 bg-[#080b10] flex flex-col overflow-hidden">
      <SubScreenHeader title="Story Mode — The Six Kingdoms" saveData={saveData} onBack={onBack} />

      <div className="flex-1 overflow-y-auto p-6 max-w-6xl mx-auto w-full space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4 bg-[#111722] border border-stone-800 rounded-xl px-5 py-3.5">
          <p className="text-sm text-stone-300">
            Outrun each Kingdom's Guardian Boss to recover its Ancient Artifact and unlock the next portal.
          </p>
          {saveData.upgrades.starterHeadstart > 0 && (
            <label className="flex items-center gap-2.5 text-xs font-medium text-amber-300 cursor-pointer">
              <input
                type="checkbox"
                checked={useHeadstart}
                onChange={(e) => setUseHeadstart(e.target.checked)}
                className="accent-amber-500 w-4 h-4"
              />
              <span>
                Use Starter Headstart ({saveData.upgrades.starterHeadstart} owned)
              </span>
            </label>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {KINGDOMS.map((k) => {
            const unlocked = saveData.unlockedKingdoms.includes(k.id);
            const completed = saveData.completedKingdoms.includes(k.id);
            return (
              <div
                key={k.id}
                className="bg-[#111722] border border-stone-800 rounded-xl overflow-hidden flex flex-col"
              >
                <div className="relative h-44 w-full">
                  <ArtworkImage
                    src={k.artworkUrl}
                    alt={k.name}
                    className={`w-full h-full object-cover ${!unlocked ? 'grayscale opacity-45' : ''}`}
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#111722] via-black/30 to-transparent" />
                  <div className="absolute bottom-3 left-4 right-4 flex items-center justify-between">
                    <span className="text-xs font-mono-tabular text-amber-300 font-semibold">
                      Kingdom 0{k.order} · {k.storyDistanceGoal} m
                    </span>
                    {completed && (
                      <span className="text-xs font-semibold text-emerald-400 flex items-center gap-1">
                        <Check className="w-3.5 h-3.5" /> Conquered
                      </span>
                    )}
                  </div>
                </div>

                <div className="p-4 flex-1 flex flex-col justify-between space-y-4">
                  <div>
                    <h2 className="font-display text-lg font-bold text-stone-100">{k.name}</h2>
                    <p className="text-xs text-stone-400 mt-0.5">
                      Boss: {k.bossName} · Relic: {k.artifactName}
                    </p>
                    <p className="text-xs text-stone-300 mt-2.5 leading-relaxed">
                      {k.storyIntro}
                    </p>
                  </div>

                  <div className="pt-2 border-t border-stone-800/80 flex items-center justify-between gap-3">
                    <div className="text-xs font-mono-tabular text-stone-400">
                      Reward: {k.rewardCoins} Coins · {k.rewardGems} Gems
                    </div>
                    <button
                      onClick={() => unlocked && onStartStory(k.id, useHeadstart)}
                      disabled={!unlocked}
                      className={`px-4 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
                        unlocked
                          ? 'bg-amber-500 hover:bg-amber-400 text-stone-950'
                          : 'bg-stone-800 text-stone-500 cursor-not-allowed'
                      }`}
                    >
                      {unlocked ? (
                        <>
                          <Play className="w-3.5 h-3.5 fill-stone-950" />
                          <span>Run Stage</span>
                        </>
                      ) : (
                        <>
                          <Lock className="w-3.5 h-3.5" />
                          <span>Locked</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

/* ==================== ENDLESS MODE & LEADERBOARD ==================== */
interface EndlessScreenProps {
  saveData: SaveGameData;
  onStartEndless: (kingdom: KingdomId, useHeadstart: boolean) => void;
  onBack: () => void;
}

export function EndlessScreen({ saveData, onStartEndless, onBack }: EndlessScreenProps) {
  const [selectedKingdom, setSelectedKingdom] = useState<KingdomId>(KingdomId.JUNGLE);
  const [useHeadstart, setUseHeadstart] = useState(false);

  return (
    <div className="fixed inset-0 z-30 bg-[#080b10] flex flex-col overflow-hidden">
      <SubScreenHeader title="Endless Mode & Global Leaderboard" saveData={saveData} onBack={onBack} />

      <div className="flex-1 overflow-y-auto p-6 max-w-6xl mx-auto w-full grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 space-y-5">
          <div className="bg-[#111722] border border-stone-800 rounded-xl p-5">
            <h2 className="font-display text-lg font-bold text-stone-100">
              Select Starting Kingdom
            </h2>
            <p className="text-xs text-stone-400 mt-1">
              In Endless Mode, biomes transition automatically every 450 meters as speed and Guardian intensity escalate.
            </p>

            <div className="mt-4 grid grid-cols-2 sm:grid-cols-3 gap-3">
              {KINGDOMS.map((k) => {
                const active = selectedKingdom === k.id;
                return (
                  <button
                    key={k.id}
                    onClick={() => setSelectedKingdom(k.id)}
                    className={`rounded-xl overflow-hidden border text-left transition-colors cursor-pointer ${
                      active ? 'border-amber-400 bg-stone-900' : 'border-stone-800 bg-[#0c1018] hover:border-stone-600'
                    }`}
                  >
                    <ArtworkImage src={k.artworkUrl} alt={k.name} className="w-full h-24 object-cover" />
                    <div className="p-2.5">
                      <div className="text-xs font-semibold text-stone-100 truncate">{k.name}</div>
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="mt-5 pt-4 border-t border-stone-800 flex flex-wrap items-center justify-between gap-4">
              {saveData.upgrades.starterHeadstart > 0 ? (
                <label className="flex items-center gap-2 text-xs font-medium text-amber-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={useHeadstart}
                    onChange={(e) => setUseHeadstart(e.target.checked)}
                    className="accent-amber-500 w-4 h-4"
                  />
                  <span>Use Starter Headstart ({saveData.upgrades.starterHeadstart})</span>
                </label>
              ) : (
                <span className="text-xs text-stone-400">
                  Tip: Purchase Starter Headstarts in the Shop.
                </span>
              )}

              <button
                onClick={() => onStartEndless(selectedKingdom, useHeadstart)}
                className="px-6 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-stone-950 font-bold text-sm flex items-center gap-2 cursor-pointer"
              >
                <Play className="w-4 h-4 fill-stone-950" />
                <span>Start Endless Run</span>
              </button>
            </div>
          </div>
        </div>

        {/* Leaderboard */}
        <div className="lg:col-span-5 bg-[#111722] border border-stone-800 rounded-xl p-5 flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-display text-lg font-bold text-stone-100 flex items-center gap-2">
              <Trophy className="w-5 h-5 text-amber-400" />
              <span>Global Leaderboard</span>
            </h2>
            <span className="text-xs text-stone-400 font-mono-tabular">
              Your Best: {saveData.highScore.toLocaleString()}
            </span>
          </div>

          <div className="space-y-2">
            {saveData.leaderboard.slice(0, 8).map((entry, idx) => (
              <div
                key={entry.id}
                className={`flex items-center justify-between px-3.5 py-2.5 rounded-lg border text-xs ${
                  entry.isPlayer
                    ? 'bg-amber-500/10 border-amber-500/40 text-amber-200'
                    : 'bg-[#0b0f17] border-stone-800 text-stone-300'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="font-mono-tabular font-bold w-5 text-stone-400">
                    #{idx + 1}
                  </span>
                  <div className="truncate">
                    <div className="font-semibold text-stone-100 truncate">{entry.playerName}</div>
                    <div className="text-[11px] text-stone-400 truncate">
                      {entry.characterName} · {getKingdomById(entry.kingdom).name}
                    </div>
                  </div>
                </div>
                <div className="text-right font-mono-tabular shrink-0 ml-3">
                  <div className="font-bold text-amber-300">{entry.score.toLocaleString()}</div>
                  <div className="text-[11px] text-stone-400">{entry.distance.toLocaleString()} m</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

/* ==================== CHALLENGE MODE ==================== */
interface ChallengesScreenProps {
  saveData: SaveGameData;
  onStartChallenge: (challenge: ChallengeDefinition) => void;
  onBack: () => void;
}

export function ChallengesScreen({ saveData, onStartChallenge, onBack }: ChallengesScreenProps) {
  return (
    <div className="fixed inset-0 z-30 bg-[#080b10] flex flex-col overflow-hidden">
      <SubScreenHeader title="Challenge Mode" saveData={saveData} onBack={onBack} />

      <div className="flex-1 overflow-y-auto p-6 max-w-5xl mx-auto w-full grid grid-cols-1 md:grid-cols-2 gap-5">
        {CHALLENGES.map((ch) => {
          const k = getKingdomById(ch.kingdom);
          const done = saveData.completedChallenges.includes(ch.id);
          return (
            <div
              key={ch.id}
              className="bg-[#111722] border border-stone-800 rounded-xl overflow-hidden flex flex-col"
            >
              <div className="relative h-36">
                <ArtworkImage src={k.artworkUrl} alt={ch.title} className="w-full h-full object-cover" />
                <div className="absolute inset-0 bg-gradient-to-t from-[#111722] via-black/40 to-transparent" />
                <div className="absolute bottom-3 left-4 right-4 flex items-center justify-between text-xs">
                  <span className="font-semibold text-amber-300">
                    {ch.difficulty} · {k.name}
                  </span>
                  {done && (
                    <span className="text-emerald-400 font-semibold flex items-center gap-1">
                      <Check className="w-3.5 h-3.5" /> Cleared
                    </span>
                  )}
                </div>
              </div>

              <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                <div>
                  <h2 className="font-display text-lg font-bold text-stone-100">{ch.title}</h2>
                  <p className="text-xs text-stone-300 mt-1.5 leading-relaxed">{ch.description}</p>
                  <div className="mt-3 text-xs font-mono-tabular text-stone-400">
                    Time Limit: {ch.timeLimitSeconds}s · Reward: {ch.rewardCoins} Coins, {ch.rewardGems} Gems
                  </div>
                </div>

                <button
                  onClick={() => onStartChallenge(ch)}
                  className="w-full py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-stone-950 font-bold text-sm flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Swords className="w-4 h-4" />
                  <span>Accept Challenge</span>
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ==================== CHARACTERS & CUSTOMIZATION ==================== */
interface CharactersScreenProps {
  saveData: SaveGameData;
  onSelectCharacter: (charId: string) => void;
  onUnlockCharacter: (charId: string) => void;
  onSelectCostume: (charId: string, costumeId: string) => void;
  onUnlockCostume: (charId: string, costumeId: string, costCoins: number) => void;
  onBack: () => void;
}

export function CharactersScreen({
  saveData,
  onSelectCharacter,
  onUnlockCharacter,
  onSelectCostume,
  onUnlockCostume,
  onBack,
}: CharactersScreenProps) {
  const [inspectId, setInspectId] = useState(saveData.selectedCharacterId);
  const inspected = getCharacterById(inspectId);
  const isUnlocked = saveData.unlockedCharacters.includes(inspected.id);
  const isEquipped = saveData.selectedCharacterId === inspected.id;
  const activeCostumeId = saveData.selectedCostumes[inspected.id] || inspected.costumes[0].id;

  const canAffordChar =
    saveData.coins >= inspected.unlockCostCoins && saveData.gems >= inspected.unlockCostGems;

  return (
    <div className="fixed inset-0 z-30 bg-[#080b10] flex flex-col overflow-hidden">
      <SubScreenHeader title="Explorers & Costumes" saveData={saveData} onBack={onBack} />

      <div className="flex-1 overflow-y-auto p-6 max-w-6xl mx-auto w-full grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: 3D Preview & Inspector */}
        <div className="lg:col-span-5 bg-[#111722] border border-stone-800 rounded-xl p-5 space-y-4">
          <CharacterTurntable characterId={inspected.id} costumeId={activeCostumeId} />

          <div>
            <div className="flex items-baseline justify-between gap-2">
              <h2 className="font-display text-xl font-bold text-stone-100">{inspected.name}</h2>
              <span className="text-xs text-amber-400 font-medium">{inspected.title}</span>
            </div>
            <p className="text-xs text-stone-300 mt-1.5 leading-relaxed">{inspected.lore}</p>

            <div className="mt-3 p-3 rounded-lg bg-[#0b0f17] border border-stone-800">
              <div className="text-xs font-semibold text-amber-300">
                Special Ability: {inspected.specialAbilityName}
              </div>
              <div className="text-xs text-stone-400 mt-0.5">{inspected.specialAbilityDesc}</div>
            </div>

            <div className="mt-3 grid grid-cols-2 gap-2 text-xs font-mono-tabular text-stone-300">
              <div>Agility: {Math.round(inspected.baseStats.agility * 100)}%</div>
              <div>Treasure: {inspected.baseStats.treasureMultiplier}x</div>
              <div>Magnet Bonus: +{inspected.baseStats.magnetBonus}s</div>
              <div>Shield Bonus: +{inspected.baseStats.shieldBonus}s</div>
            </div>
          </div>

          {/* Costumes */}
          <div className="pt-3 border-t border-stone-800 space-y-2">
            <div className="text-xs font-semibold text-stone-200">Costumes</div>
            <div className="space-y-1.5">
              {inspected.costumes.map((cos) => {
                const cosUnlocked =
                  cos.costCoins === 0 || saveData.unlockedCostumes.includes(cos.id);
                const cosActive = activeCostumeId === cos.id;
                return (
                  <div
                    key={cos.id}
                    className="flex items-center justify-between px-3 py-2 rounded-lg bg-[#0b0f17] border border-stone-800 text-xs"
                  >
                    <div className="flex items-center gap-2.5">
                      <span
                        className="w-3.5 h-3.5 rounded-full border border-white/20"
                        style={{ backgroundColor: `#${cos.primaryHex.toString(16).padStart(6, '0')}` }}
                      />
                      <span className="text-stone-200 font-medium">{cos.name}</span>
                    </div>
                    {cosUnlocked ? (
                      <button
                        onClick={() => onSelectCostume(inspected.id, cos.id)}
                        disabled={cosActive || !isUnlocked}
                        className={`px-3 py-1 rounded text-xs font-semibold cursor-pointer ${
                          cosActive
                            ? 'bg-emerald-500/20 text-emerald-300'
                            : 'bg-stone-800 text-stone-200 hover:bg-stone-700'
                        }`}
                      >
                        {cosActive ? 'Active' : 'Equip'}
                      </button>
                    ) : (
                      <button
                        onClick={() => onUnlockCostume(inspected.id, cos.id, cos.costCoins)}
                        disabled={!isUnlocked || saveData.coins < cos.costCoins}
                        className="px-3 py-1 rounded bg-amber-500 hover:bg-amber-400 disabled:bg-stone-800 disabled:text-stone-500 text-stone-950 font-semibold font-mono-tabular cursor-pointer"
                      >
                        {cos.costCoins} Coins
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {isUnlocked ? (
            <button
              onClick={() => onSelectCharacter(inspected.id)}
              disabled={isEquipped}
              className={`w-full py-3 rounded-xl font-bold text-sm cursor-pointer ${
                isEquipped
                  ? 'bg-emerald-600/25 border border-emerald-500/50 text-emerald-300'
                  : 'bg-amber-500 hover:bg-amber-400 text-stone-950'
              }`}
            >
              {isEquipped ? 'Currently Equipped' : 'Select Explorer'}
            </button>
          ) : (
            <button
              onClick={() => onUnlockCharacter(inspected.id)}
              disabled={!canAffordChar}
              className="w-full py-3 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:bg-stone-800 disabled:text-stone-500 text-stone-950 font-bold text-sm font-mono-tabular cursor-pointer"
            >
              Unlock ({inspected.unlockCostCoins} Coins
              {inspected.unlockCostGems > 0 ? ` + ${inspected.unlockCostGems} Gems` : ''})
            </button>
          )}
        </div>

        {/* Right: Roster Grid */}
        <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4 content-start">
          {CHARACTERS.map((char) => {
            const unlocked = saveData.unlockedCharacters.includes(char.id);
            const selected = saveData.selectedCharacterId === char.id;
            const inspecting = inspectId === char.id;
            return (
              <button
                key={char.id}
                onClick={() => setInspectId(char.id)}
                className={`p-4 rounded-xl border text-left transition-colors cursor-pointer ${
                  inspecting
                    ? 'bg-[#17202e] border-amber-400'
                    : 'bg-[#111722] border-stone-800 hover:border-stone-600'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-display font-bold text-base text-stone-100">{char.name}</div>
                    <div className="text-xs text-stone-400">{char.title}</div>
                  </div>
                  {selected ? (
                    <span className="text-xs font-semibold text-emerald-400">Equipped</span>
                  ) : unlocked ? (
                    <span className="text-xs font-medium text-stone-400">Unlocked</span>
                  ) : (
                    <span className="text-xs font-mono-tabular text-amber-400 flex items-center gap-1">
                      <Lock className="w-3 h-3" />
                      {char.unlockCostCoins}c
                    </span>
                  )}
                </div>
                <p className="mt-2.5 text-xs text-stone-300 line-clamp-2">{char.lore}</p>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

/* ==================== UPGRADE SHOP ==================== */
interface ShopScreenProps {
  saveData: SaveGameData;
  onUpgradePowerUp: (key: 'magnetLevel' | 'shieldLevel' | 'boostLevel' | 'doubleTreasureLevel', cost: number) => void;
  onBuyConsumable: (key: 'starterHeadstart' | 'reviveTotems', costCoins: number, costGems: number) => void;
  onBack: () => void;
}

export function ShopScreen({ saveData, onUpgradePowerUp, onBuyConsumable, onBack }: ShopScreenProps) {
  const upgradeItems = [
    {
      key: 'magnetLevel' as const,
      name: 'Relic Magnet',
      desc: 'Increases coin attraction duration and radius.',
      level: saveData.upgrades.magnetLevel,
      icon: Magnet,
    },
    {
      key: 'shieldLevel' as const,
      name: 'Guardian Aegis',
      desc: 'Extends protective shield duration against impacts.',
      level: saveData.upgrades.shieldLevel,
      icon: Shield,
    },
    {
      key: 'boostLevel' as const,
      name: 'Solaris Sprint',
      desc: 'Prolongs invulnerable Speed Boost surges.',
      level: saveData.upgrades.boostLevel,
      icon: Zap,
    },
    {
      key: 'doubleTreasureLevel' as const,
      name: 'Double Treasure',
      desc: 'Extends 2x coin and gem collection windows.',
      level: saveData.upgrades.doubleTreasureLevel,
      icon: Sparkles,
    },
  ];

  return (
    <div className="fixed inset-0 z-30 bg-[#080b10] flex flex-col overflow-hidden">
      <SubScreenHeader title="Relic Upgrade Shop" saveData={saveData} onBack={onBack} />

      <div className="flex-1 overflow-y-auto p-6 max-w-5xl mx-auto w-full space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {upgradeItems.map((item) => {
            const Icon = item.icon;
            const maxed = item.level >= 5;
            const cost = item.level * 300;
            return (
              <div
                key={item.key}
                className="bg-[#111722] border border-stone-800 rounded-xl p-5 flex flex-col justify-between space-y-4"
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="flex items-start gap-3">
                    <div className="p-2.5 rounded-lg bg-stone-900 border border-stone-800 text-amber-400">
                      <Icon className="w-5 h-5" />
                    </div>
                    <div>
                      <h2 className="font-display font-bold text-base text-stone-100">{item.name}</h2>
                      <p className="text-xs text-stone-400 mt-1">{item.desc}</p>
                    </div>
                  </div>
                  <span className="font-mono-tabular text-xs font-semibold text-amber-300 whitespace-nowrap">
                    Lv {item.level} / 5
                  </span>
                </div>

                <div className="flex gap-1.5">
                  {[1, 2, 3, 4, 5].map((lv) => (
                    <div
                      key={lv}
                      className={`h-1.5 flex-1 rounded-full ${
                        lv <= item.level ? 'bg-amber-400' : 'bg-stone-800'
                      }`}
                    />
                  ))}
                </div>

                <button
                  onClick={() => onUpgradePowerUp(item.key, cost)}
                  disabled={maxed || saveData.coins < cost}
                  className="w-full py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:bg-stone-800 disabled:text-stone-500 text-stone-950 font-bold text-xs font-mono-tabular cursor-pointer"
                >
                  {maxed ? 'Maximum Level' : `Upgrade · ${cost} Coins`}
                </button>
              </div>
            );
          })}
        </div>

        {/* Consumables */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div className="bg-[#111722] border border-stone-800 rounded-xl p-5 flex items-center justify-between gap-4">
            <div>
              <h3 className="font-display font-bold text-base text-stone-100">
                Starter Headstart ({saveData.upgrades.starterHeadstart} owned)
              </h3>
              <p className="text-xs text-stone-400 mt-1">
                Begin your run with an immediate Speed Boost and Shield.
              </p>
            </div>
            <button
              onClick={() => onBuyConsumable('starterHeadstart', 250, 0)}
              disabled={saveData.coins < 250}
              className="px-4 py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:bg-stone-800 disabled:text-stone-500 text-stone-950 font-bold text-xs font-mono-tabular whitespace-nowrap shrink-0 cursor-pointer"
            >
              250 Coins
            </button>
          </div>

          <div className="bg-[#111722] border border-stone-800 rounded-xl p-5 flex items-center justify-between gap-4">
            <div>
              <h3 className="font-display font-bold text-base text-stone-100">
                Revive Totem ({saveData.upgrades.reviveTotems} owned)
              </h3>
              <p className="text-xs text-stone-400 mt-1">
                Cheat death once after falling or being caught by the Guardian.
              </p>
            </div>
            <button
              onClick={() => onBuyConsumable('reviveTotems', 0, 3)}
              disabled={saveData.gems < 3}
              className="px-4 py-2.5 rounded-lg bg-sky-500 hover:bg-sky-400 disabled:bg-stone-800 disabled:text-stone-500 text-stone-950 font-bold text-xs font-mono-tabular whitespace-nowrap shrink-0 cursor-pointer"
            >
              3 Gems
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ==================== MISSIONS SCREEN ==================== */
interface MissionsScreenProps {
  saveData: SaveGameData;
  onClaimMission: (missionId: string, coins: number, gems: number) => void;
  onBack: () => void;
}

export function MissionsScreen({ saveData, onClaimMission, onBack }: MissionsScreenProps) {
  const getMetricValue = (metric: (typeof MISSIONS)[number]['metric']) => {
    switch (metric) {
      case 'total_distance':
        return saveData.stats.totalDistance;
      case 'total_coins':
        return saveData.stats.totalCoins;
      case 'total_gems':
        return saveData.stats.totalGems;
      case 'artifacts_collected':
        return saveData.stats.artifactsCollected;
      case 'runs_completed':
        return saveData.stats.runsCompleted;
      case 'obstacles_dodged':
        return saveData.stats.obstaclesDodged;
    }
  };

  return (
    <div className="fixed inset-0 z-30 bg-[#080b10] flex flex-col overflow-hidden">
      <SubScreenHeader title="Expedition Missions" saveData={saveData} onBack={onBack} />

      <div className="flex-1 overflow-y-auto p-6 max-w-4xl mx-auto w-full space-y-4">
        {MISSIONS.map((m) => {
          const cur = getMetricValue(m.metric);
          const pct = Math.min(100, (cur / m.target) * 100);
          const ready = cur >= m.target;
          const claimed = saveData.claimedMissions.includes(m.id);

          return (
            <div
              key={m.id}
              className="bg-[#111722] border border-stone-800 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
            >
              <div className="flex-1 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="font-display font-bold text-base text-stone-100">{m.title}</h2>
                  <span className="font-mono-tabular text-xs text-stone-400">
                    {Math.min(cur, m.target).toLocaleString()} / {m.target.toLocaleString()}
                  </span>
                </div>
                <p className="text-xs text-stone-300">{m.description}</p>
                <div className="h-1.5 bg-stone-800 rounded-full overflow-hidden">
                  <div
                    className={`h-full ${claimed ? 'bg-emerald-500' : 'bg-amber-400'}`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>

              <div className="sm:w-44 flex flex-col items-end gap-1.5 shrink-0">
                <span className="text-xs font-mono-tabular text-amber-300">
                  {m.rewardCoins} Coins · {m.rewardGems} Gems
                </span>
                <button
                  onClick={() => onClaimMission(m.id, m.rewardCoins, m.rewardGems)}
                  disabled={!ready || claimed}
                  className={`w-full py-2 px-4 rounded-lg text-xs font-bold cursor-pointer ${
                    claimed
                      ? 'bg-emerald-600/20 text-emerald-300 border border-emerald-500/40'
                      : ready
                      ? 'bg-amber-500 hover:bg-amber-400 text-stone-950'
                      : 'bg-stone-800 text-stone-500 cursor-not-allowed'
                  }`}
                >
                  {claimed ? 'Claimed' : ready ? 'Claim Reward' : 'In Progress'}
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ==================== SETTINGS SCREEN ==================== */
interface SettingsScreenProps {
  settings: GameSettings;
  onChangeSettings: (next: GameSettings) => void;
  onResetSave: () => void;
  onBack: () => void;
  saveData: SaveGameData;
}

export function SettingsScreen({
  settings,
  onChangeSettings,
  onResetSave,
  onBack,
  saveData,
}: SettingsScreenProps) {
  const [confirmReset, setConfirmReset] = useState(false);

  const update = <K extends keyof GameSettings>(key: K, val: GameSettings[K]) => {
    onChangeSettings({ ...settings, [key]: val });
  };

  return (
    <div className="fixed inset-0 z-30 bg-[#080b10] flex flex-col overflow-hidden">
      <SubScreenHeader title="Settings & Controls" saveData={saveData} onBack={onBack} />

      <div className="flex-1 overflow-y-auto p-6 max-w-4xl mx-auto w-full grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-[#111722] border border-stone-800 rounded-xl p-5 space-y-5">
          <h2 className="font-display font-bold text-lg text-stone-100">Audio & Visuals</h2>

          <label className="block space-y-1.5 text-xs">
            <div className="flex justify-between text-stone-300">
              <span>Master Volume</span>
              <span className="font-mono-tabular">{Math.round(settings.masterVolume * 100)}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={settings.masterVolume}
              onChange={(e) => update('masterVolume', Number(e.target.value))}
              className="w-full accent-amber-500"
            />
          </label>

          <label className="block space-y-1.5 text-xs">
            <div className="flex justify-between text-stone-300">
              <span>Sound Effects</span>
              <span className="font-mono-tabular">{Math.round(settings.sfxVolume * 100)}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={settings.sfxVolume}
              onChange={(e) => update('sfxVolume', Number(e.target.value))}
              className="w-full accent-amber-500"
            />
          </label>

          <label className="block space-y-1.5 text-xs">
            <div className="flex justify-between text-stone-300">
              <span>Dynamic Music</span>
              <span className="font-mono-tabular">{Math.round(settings.musicVolume * 100)}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={settings.musicVolume}
              onChange={(e) => update('musicVolume', Number(e.target.value))}
              className="w-full accent-amber-500"
            />
          </label>

          <div className="pt-2 space-y-3 text-xs">
            <div className="flex items-center justify-between">
              <span className="text-stone-300">Graphics Quality</span>
              <div className="flex gap-1 bg-stone-900 p-1 rounded-lg border border-stone-800">
                {(['high', 'balanced'] as const).map((q) => (
                  <button
                    key={q}
                    onClick={() => update('graphicsQuality', q)}
                    className={`px-3 py-1 rounded capitalize cursor-pointer ${
                      settings.graphicsQuality === q
                        ? 'bg-amber-500 text-stone-950 font-semibold'
                        : 'text-stone-400'
                    }`}
                  >
                    {q}
                  </button>
                ))}
              </div>
            </div>

            <label className="flex items-center justify-between cursor-pointer">
              <span className="text-stone-300">Camera Shake Effects</span>
              <input
                type="checkbox"
                checked={settings.cameraShake}
                onChange={(e) => update('cameraShake', e.target.checked)}
                className="accent-amber-500 w-4 h-4"
              />
            </label>

            <label className="flex items-center justify-between cursor-pointer">
              <span className="text-stone-300">Opening & Victory Cinematics</span>
              <input
                type="checkbox"
                checked={settings.cinematicsEnabled}
                onChange={(e) => update('cinematicsEnabled', e.target.checked)}
                className="accent-amber-500 w-4 h-4"
              />
            </label>

            <label className="flex items-center justify-between cursor-pointer">
              <span className="text-stone-300">On-Screen Touch Action Pad</span>
              <input
                type="checkbox"
                checked={settings.touchControlsVisible}
                onChange={(e) => update('touchControlsVisible', e.target.checked)}
                className="accent-amber-500 w-4 h-4"
              />
            </label>
          </div>
        </div>

        <div className="bg-[#111722] border border-stone-800 rounded-xl p-5 flex flex-col justify-between space-y-5">
          <div className="space-y-3">
            <h2 className="font-display font-bold text-lg text-stone-100">Controls Reference</h2>
            <div className="space-y-2 text-xs text-stone-300">
              <div className="flex justify-between py-1.5 border-b border-stone-800">
                <span>Move Lane / 90° Turn</span>
                <span className="font-mono-tabular text-amber-300">A / D, Left / Right, Swipe</span>
              </div>
              <div className="flex justify-between py-1.5 border-b border-stone-800">
                <span>Jump & Double Jump</span>
                <span className="font-mono-tabular text-amber-300">Space / W / Up, Swipe Up</span>
              </div>
              <div className="flex justify-between py-1.5 border-b border-stone-800">
                <span>Slide / Fast-Fall Roll</span>
                <span className="font-mono-tabular text-amber-300">S / Down, Swipe Down</span>
              </div>
              <div className="flex justify-between py-1.5 border-b border-stone-800">
                <span>Sprint Burst</span>
                <span className="font-mono-tabular text-amber-300">Left Shift</span>
              </div>
              <div className="flex justify-between py-1.5 border-b border-stone-800">
                <span>Special Ability</span>
                <span className="font-mono-tabular text-amber-300">Q / E / HUD Button</span>
              </div>
              <div className="flex justify-between py-1.5">
                <span>Pause</span>
                <span className="font-mono-tabular text-amber-300">Esc / P</span>
              </div>
            </div>
          </div>

          <div className="pt-4 border-t border-stone-800">
            {!confirmReset ? (
              <button
                onClick={() => setConfirmReset(true)}
                className="w-full py-2.5 rounded-lg bg-stone-900 border border-rose-900/60 text-rose-400 hover:bg-rose-950/40 text-xs font-semibold cursor-pointer"
              >
                Reset Saved Progress
              </button>
            ) : (
              <div className="flex gap-2">
                <button
                  onClick={() => {
                    onResetSave();
                    setConfirmReset(false);
                  }}
                  className="flex-1 py-2.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold cursor-pointer"
                >
                  Confirm Wipe Save
                </button>
                <button
                  onClick={() => setConfirmReset(false)}
                  className="flex-1 py-2.5 rounded-lg bg-stone-800 text-stone-200 text-xs font-semibold cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

/* ==================== PAUSE & RUN SUMMARY MODALS ==================== */
interface PauseModalProps {
  onResume: () => void;
  onRetry: () => void;
  onMainMenu: () => void;
}

export function PauseModal({ onResume, onRetry, onMainMenu }: PauseModalProps) {
  return (
    <div className="fixed inset-0 z-30 bg-black/75 flex items-center justify-center p-4">
      <div className="bg-[#111722] border border-stone-700 rounded-2xl p-6 w-full max-w-sm space-y-5 text-center">
        <h2 className="font-display text-2xl font-bold text-amber-300">Expedition Paused</h2>
        <div className="space-y-2.5">
          <button
            onClick={onResume}
            className="w-full py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-stone-950 font-bold text-sm cursor-pointer"
          >
            Resume Run
          </button>
          <button
            onClick={onRetry}
            className="w-full py-3 rounded-xl bg-stone-800 hover:bg-stone-700 text-stone-100 font-semibold text-sm cursor-pointer"
          >
            Restart Stage
          </button>
          <button
            onClick={onMainMenu}
            className="w-full py-3 rounded-xl bg-stone-900 border border-stone-700 hover:border-stone-500 text-stone-300 font-semibold text-sm cursor-pointer"
          >
            Return to Main Menu
          </button>
        </div>
      </div>
    </div>
  );
}

interface RunSummaryModalProps {
  result: RunResult;
  reviveTotems: number;
  onRevive: () => void;
  onRetry: () => void;
  onMainMenu: () => void;
}

export function RunSummaryModal({
  result,
  reviveTotems,
  onRevive,
  onRetry,
  onMainMenu,
}: RunSummaryModalProps) {
  const kingdom = getKingdomById(result.kingdom);

  return (
    <div className="fixed inset-0 z-30 bg-black/80 flex items-center justify-center p-4">
      <div className="bg-[#111722] border border-stone-700 rounded-2xl p-6 md:p-7 w-full max-w-md space-y-5">
        <div className="text-center">
          <p className="text-xs font-semibold uppercase tracking-widest text-amber-400">
            {kingdom.name} · {result.mode === GameMode.STORY ? 'Story Mode' : result.mode === GameMode.CHALLENGE ? 'Challenge Mode' : 'Endless Mode'}
          </p>
          <h2 className="font-display text-2xl md:text-3xl font-extrabold text-stone-100 mt-1">
            {result.victory ? 'Kingdom Conquered' : 'Expedition Ended'}
          </h2>
          <p className="text-xs text-stone-400 mt-1">{result.reason}</p>
        </div>

        <div className="grid grid-cols-2 gap-3 bg-[#0b0f17] border border-stone-800 rounded-xl p-4 font-mono-tabular">
          <div>
            <div className="text-xs text-stone-400">Final Score</div>
            <div className="text-xl font-bold text-amber-400">
              {result.score.toLocaleString()}
            </div>
            {result.newHighScore && (
              <div className="text-[11px] font-sans font-semibold text-emerald-400">
                New Personal Best
              </div>
            )}
          </div>
          <div>
            <div className="text-xs text-stone-400">Distance Covered</div>
            <div className="text-xl font-bold text-stone-100">
              {result.distance.toLocaleString()} m
            </div>
          </div>
          <div>
            <div className="text-xs text-stone-400">Gold Coins</div>
            <div className="text-base font-bold text-amber-300">
              +{result.coinsCollected.toLocaleString()}
            </div>
          </div>
          <div>
            <div className="text-xs text-stone-400">Gems & Artifacts</div>
            <div className="text-base font-bold text-sky-300">
              +{result.gemsCollected} Gems · {result.artifactsCollected} Relics
            </div>
          </div>
        </div>

        <div className="space-y-2.5">
          {!result.victory && reviveTotems > 0 && (
            <button
              onClick={onRevive}
              className="w-full py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-stone-950 font-bold text-sm flex items-center justify-center gap-2 cursor-pointer"
            >
              <Sparkles className="w-4 h-4" />
              <span>Use Revive Totem ({reviveTotems} left)</span>
            </button>
          )}

          <button
            onClick={onRetry}
            className="w-full py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-stone-950 font-bold text-sm flex items-center justify-center gap-2 cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            <span>{result.victory ? 'Replay Stage' : 'Retry'}</span>
          </button>

          <button
            onClick={onMainMenu}
            className="w-full py-3 rounded-xl bg-stone-900 border border-stone-700 hover:border-stone-500 text-stone-200 font-semibold text-sm cursor-pointer"
          >
            Main Menu
          </button>
        </div>
      </div>
    </div>
  );
}
