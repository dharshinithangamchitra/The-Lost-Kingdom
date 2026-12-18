import { useCallback, useEffect, useRef, useState } from 'react';
import { GameplayHud } from './components/GameplayHud';
import {
  ChallengesScreen,
  CharactersScreen,
  EndlessScreen,
  MainMenuOverlay,
  MissionsScreen,
  PauseModal,
  RunSummaryModal,
  SettingsScreen,
  ShopScreen,
  SplashScreen,
  StoryMapScreen,
} from './components/MenuScreens';
import { UeCodexModal } from './components/UeCodexModal';
import { soundEngine } from './game/audio';
import { getCharacterById } from './game/characters';
import { getKingdomById } from './game/kingdoms';
import { applyRunToSave, DEFAULT_SAVE, loadSaveGame, persistSaveGame } from './game/storage';
import { TempleRunEngine } from './game/TempleRunEngine';
import {
  ChallengeDefinition,
  GameMode,
  GameSettings,
  HudTelemetry,
  KingdomId,
  RunResult,
  SaveGameData,
  ScreenState,
} from './game/types';

const INITIAL_HUD: HudTelemetry = {
  distance: 0,
  score: 0,
  coins: 0,
  gems: 0,
  artifacts: 0,
  health: 3,
  maxHealth: 3,
  speed: 34,
  multiplier: 1,
  guardianDistance: 12,
  guardianState: 'STALKING',
  currentKingdom: KingdomId.JUNGLE,
  activePowerUps: [],
  specialCharge: 35,
  specialActive: false,
  actionPrompt: null,
  cinematicTitle: null,
  cinematicSubtitle: null,
  isCinematic: false,
  missionProgress: 0,
  missionLabel: '0 m',
  bossActive: false,
  timeRemaining: null,
};

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<TempleRunEngine | null>(null);

  const [saveData, setSaveData] = useState<SaveGameData>(() => loadSaveGame());
  const [screen, setScreen] = useState<ScreenState>(ScreenState.SPLASH);
  const [hud, setHud] = useState<HudTelemetry>(INITIAL_HUD);
  const [muted, setMuted] = useState(false);
  const [lastRunConfig, setLastRunConfig] = useState<{
    mode: GameMode;
    kingdom: KingdomId;
    challenge?: ChallengeDefinition;
  }>({ mode: GameMode.STORY, kingdom: KingdomId.JUNGLE });
  const [lastResult, setLastResult] = useState<RunResult | null>(null);

  const saveDataRef = useRef(saveData);
  saveDataRef.current = saveData;
  const bankedBeforeReviveRef = useRef({ coins: 0, gems: 0, distance: 0, artifacts: 0, obstacles: 0 });

  const updateSave = useCallback((updater: (prev: SaveGameData) => SaveGameData) => {
    setSaveData((prev) => {
      const next = updater(prev);
      persistSaveGame(next);
      return next;
    });
  }, []);

  // Mount Three.js TempleRunEngine once in isolated container
  useEffect(() => {
    const container = canvasMountRef.current;
    if (!container) return;

    soundEngine.updateSettings(saveDataRef.current.settings);

    const engine = new TempleRunEngine(container, saveDataRef.current.settings, {
      onTelemetry: (nextHud) => setHud(nextHud),
      onRunEnd: (result) => {
        // Calculate bonus rewards for Story / Challenge completion
        let bonusCoins = 0;
        let bonusGems = 0;
        if (result.victory && result.mode === GameMode.STORY) {
          const k = getKingdomById(result.kingdom);
          bonusCoins = k.rewardCoins;
          bonusGems = k.rewardGems;
        }
        const finalResult: RunResult = {
          ...result,
          coinsCollected: result.coinsCollected + bonusCoins,
          gemsCollected: result.gemsCollected + bonusGems,
        };
        const deltaResult: RunResult = {
          ...finalResult,
          coinsCollected: Math.max(0, finalResult.coinsCollected - bankedBeforeReviveRef.current.coins),
          gemsCollected: Math.max(0, finalResult.gemsCollected - bankedBeforeReviveRef.current.gems),
          distance: Math.max(0, finalResult.distance - bankedBeforeReviveRef.current.distance),
          artifactsCollected: Math.max(0, finalResult.artifactsCollected - bankedBeforeReviveRef.current.artifacts),
          obstaclesDodged: Math.max(0, finalResult.obstaclesDodged - bankedBeforeReviveRef.current.obstacles),
        };
        setLastResult(finalResult);
        setSaveData((prev) => {
          const char = getCharacterById(prev.selectedCharacterId);
          return applyRunToSave(prev, deltaResult, char.name);
        });
        setScreen(finalResult.victory ? ScreenState.VICTORY : ScreenState.GAME_OVER);
      },
    });

    engineRef.current = engine;
    return () => {
      engine.destroy();
      engineRef.current = null;
    };
  }, []);

  // Sync Escape / P pause hotkey
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Escape' || e.code === 'KeyP') {
        if (screen === ScreenState.PLAYING) {
          engineRef.current?.pauseGame();
          setScreen(ScreenState.PAUSED);
        } else if (screen === ScreenState.PAUSED) {
          engineRef.current?.resumeGame();
          setScreen(ScreenState.PLAYING);
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [screen]);

  const launchRun = useCallback(
    (
      mode: GameMode,
      kingdom: KingdomId,
      challenge?: ChallengeDefinition,
      useHeadstart = false
    ) => {
      let currentSave = saveDataRef.current;
      if (useHeadstart && currentSave.upgrades.starterHeadstart > 0) {
        currentSave = {
          ...currentSave,
          upgrades: {
            ...currentSave.upgrades,
            starterHeadstart: currentSave.upgrades.starterHeadstart - 1,
          },
        };
        setSaveData(currentSave);
        persistSaveGame(currentSave);
      }

      setLastRunConfig({ mode, kingdom, challenge });
      setLastResult(null);
      bankedBeforeReviveRef.current = { coins: 0, gems: 0, distance: 0, artifacts: 0, obstacles: 0 };
      setScreen(ScreenState.PLAYING);
      engineRef.current?.startRun({
        mode,
        kingdom,
        challenge,
        saveData: currentSave,
        useHeadstart,
      });
    },
    []
  );

  const returnToMenu = useCallback(() => {
    const s = saveDataRef.current;
    const costumeId = s.selectedCostumes[s.selectedCharacterId];
    engineRef.current?.stopToMenu(KingdomId.JUNGLE, s.selectedCharacterId, costumeId);
    setScreen(ScreenState.MAIN_MENU);
  }, []);

  const handleToggleMute = () => {
    const next = !muted;
    setMuted(next);
    soundEngine.setMuted(next);
  };

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-[#080b10]">
      {/* Dedicated WebGL Mount Container (never unmounted on UI changes) */}
      <div ref={canvasMountRef} className="fixed inset-0 w-full h-full z-0" />

      {screen === ScreenState.SPLASH && (
        <SplashScreen
          onEnter={() => {
            soundEngine.unlock();
            returnToMenu();
          }}
        />
      )}

      {screen === ScreenState.MAIN_MENU && (
        <MainMenuOverlay
          saveData={saveData}
          onQuickPlay={() => {
            const latestUnlocked =
              saveData.unlockedKingdoms[saveData.unlockedKingdoms.length - 1] ||
              KingdomId.JUNGLE;
            launchRun(GameMode.ENDLESS, latestUnlocked);
          }}
          onNavigate={(nextScreen) => setScreen(nextScreen)}
        />
      )}

      {screen === ScreenState.STORY_MAP && (
        <StoryMapScreen
          saveData={saveData}
          onStartStory={(k, hs) => launchRun(GameMode.STORY, k, undefined, hs)}
          onBack={() => setScreen(ScreenState.MAIN_MENU)}
        />
      )}

      {screen === ScreenState.ENDLESS_SETUP && (
        <EndlessScreen
          saveData={saveData}
          onStartEndless={(k, hs) => launchRun(GameMode.ENDLESS, k, undefined, hs)}
          onBack={() => setScreen(ScreenState.MAIN_MENU)}
        />
      )}

      {screen === ScreenState.CHALLENGES && (
        <ChallengesScreen
          saveData={saveData}
          onStartChallenge={(ch) => launchRun(GameMode.CHALLENGE, ch.kingdom, ch)}
          onBack={() => setScreen(ScreenState.MAIN_MENU)}
        />
      )}

      {screen === ScreenState.CHARACTERS && (
        <CharactersScreen
          saveData={saveData}
          onSelectCharacter={(charId) => {
            updateSave((prev) => ({ ...prev, selectedCharacterId: charId }));
          }}
          onUnlockCharacter={(charId) => {
            const char = getCharacterById(charId);
            updateSave((prev) => {
              if (
                prev.coins < char.unlockCostCoins ||
                prev.gems < char.unlockCostGems ||
                prev.unlockedCharacters.includes(charId)
              ) {
                return prev;
              }
              return {
                ...prev,
                coins: prev.coins - char.unlockCostCoins,
                gems: prev.gems - char.unlockCostGems,
                unlockedCharacters: [...prev.unlockedCharacters, charId],
                selectedCharacterId: charId,
                selectedCostumes: {
                  ...prev.selectedCostumes,
                  [charId]: char.costumes[0].id,
                },
              };
            });
          }}
          onSelectCostume={(charId, costumeId) => {
            updateSave((prev) => ({
              ...prev,
              selectedCostumes: { ...prev.selectedCostumes, [charId]: costumeId },
            }));
          }}
          onUnlockCostume={(charId, costumeId, costCoins) => {
            updateSave((prev) => {
              if (prev.coins < costCoins || prev.unlockedCostumes.includes(costumeId)) {
                return prev;
              }
              return {
                ...prev,
                coins: prev.coins - costCoins,
                unlockedCostumes: [...prev.unlockedCostumes, costumeId],
                selectedCostumes: { ...prev.selectedCostumes, [charId]: costumeId },
              };
            });
          }}
          onBack={() => {
            const s = saveDataRef.current;
            engineRef.current?.setupMenuBackdrop(
              KingdomId.JUNGLE,
              s.selectedCharacterId,
              s.selectedCostumes[s.selectedCharacterId]
            );
            setScreen(ScreenState.MAIN_MENU);
          }}
        />
      )}

      {screen === ScreenState.SHOP && (
        <ShopScreen
          saveData={saveData}
          onUpgradePowerUp={(key, cost) => {
            updateSave((prev) => {
              if (prev.coins < cost || prev.upgrades[key] >= 5) return prev;
              return {
                ...prev,
                coins: prev.coins - cost,
                upgrades: { ...prev.upgrades, [key]: prev.upgrades[key] + 1 },
              };
            });
          }}
          onBuyConsumable={(key, costCoins, costGems) => {
            updateSave((prev) => {
              if (prev.coins < costCoins || prev.gems < costGems) return prev;
              return {
                ...prev,
                coins: prev.coins - costCoins,
                gems: prev.gems - costGems,
                upgrades: { ...prev.upgrades, [key]: prev.upgrades[key] + 1 },
              };
            });
          }}
          onBack={() => setScreen(ScreenState.MAIN_MENU)}
        />
      )}

      {screen === ScreenState.MISSIONS && (
        <MissionsScreen
          saveData={saveData}
          onClaimMission={(missionId, rewardCoins, rewardGems) => {
            updateSave((prev) => {
              if (prev.claimedMissions.includes(missionId)) return prev;
              return {
                ...prev,
                coins: prev.coins + rewardCoins,
                gems: prev.gems + rewardGems,
                claimedMissions: [...prev.claimedMissions, missionId],
              };
            });
            soundEngine.playGem();
          }}
          onBack={() => setScreen(ScreenState.MAIN_MENU)}
        />
      )}

      {screen === ScreenState.SETTINGS && (
        <SettingsScreen
          saveData={saveData}
          settings={saveData.settings}
          onChangeSettings={(next: GameSettings) => {
            updateSave((prev) => ({ ...prev, settings: next }));
            engineRef.current?.updateSettings(next);
          }}
          onResetSave={() => {
            const fresh = structuredClone(DEFAULT_SAVE);
            setSaveData(fresh);
            persistSaveGame(fresh);
          }}
          onBack={() => setScreen(ScreenState.MAIN_MENU)}
        />
      )}

      {screen === ScreenState.UE_CODEX && (
        <UeCodexModal onBack={() => setScreen(ScreenState.MAIN_MENU)} />
      )}

      {(screen === ScreenState.PLAYING || screen === ScreenState.PAUSED) && (
        <GameplayHud
          hud={hud}
          muted={muted}
          showTouchControls={saveData.settings.touchControlsVisible}
          onToggleMute={handleToggleMute}
          onPause={() => {
            engineRef.current?.pauseGame();
            setScreen(ScreenState.PAUSED);
          }}
          onSkipCinematic={() => engineRef.current?.skipCinematic()}
          onInputLeft={() => engineRef.current?.inputLeft()}
          onInputRight={() => engineRef.current?.inputRight()}
          onInputJump={() => engineRef.current?.inputJump()}
          onInputSlide={() => engineRef.current?.inputSlide()}
          onSpecialAbility={() => engineRef.current?.inputSpecialAbility()}
        />
      )}

      {screen === ScreenState.PAUSED && (
        <PauseModal
          onResume={() => {
            engineRef.current?.resumeGame();
            setScreen(ScreenState.PLAYING);
          }}
          onRetry={() =>
            launchRun(lastRunConfig.mode, lastRunConfig.kingdom, lastRunConfig.challenge)
          }
          onMainMenu={returnToMenu}
        />
      )}

      {(screen === ScreenState.GAME_OVER || screen === ScreenState.VICTORY) && lastResult && (
        <RunSummaryModal
          result={lastResult}
          reviveTotems={saveData.upgrades.reviveTotems}
          onRevive={() => {
            bankedBeforeReviveRef.current = {
              coins: lastResult.coinsCollected,
              gems: lastResult.gemsCollected,
              distance: lastResult.distance,
              artifacts: lastResult.artifactsCollected,
              obstacles: lastResult.obstaclesDodged,
            };
            updateSave((prev) => ({
              ...prev,
              upgrades: {
                ...prev.upgrades,
                reviveTotems: Math.max(0, prev.upgrades.reviveTotems - 1),
              },
            }));
            setScreen(ScreenState.PLAYING);
            engineRef.current?.useReviveTotem();
          }}
          onRetry={() =>
            launchRun(lastRunConfig.mode, lastRunConfig.kingdom, lastRunConfig.challenge)
          }
          onMainMenu={returnToMenu}
        />
      )}
    </div>
  );
}
