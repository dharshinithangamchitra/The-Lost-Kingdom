import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Coins,
  Gem,
  Heart,
  Magnet,
  Pause,
  Shield,
  Sparkles,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import { getKingdomById } from '../game/kingdoms';
import { HudTelemetry, PowerUpType } from '../game/types';

interface GameplayHudProps {
  hud: HudTelemetry;
  muted: boolean;
  showTouchControls: boolean;
  onToggleMute: () => void;
  onPause: () => void;
  onSkipCinematic: () => void;
  onInputLeft: () => void;
  onInputRight: () => void;
  onInputJump: () => void;
  onInputSlide: () => void;
  onSpecialAbility: () => void;
}

export function GameplayHud({
  hud,
  muted,
  showTouchControls,
  onToggleMute,
  onPause,
  onSkipCinematic,
  onInputLeft,
  onInputRight,
  onInputJump,
  onInputSlide,
  onSpecialAbility,
}: GameplayHudProps) {
  const kingdom = getKingdomById(hud.currentKingdom);

  // Cinematic Letterbox Mode
  if (hud.isCinematic) {
    return (
      <div className="fixed inset-0 z-20 pointer-events-none flex flex-col justify-between">
        <div className="h-16 bg-black/95 border-b border-amber-500/20 flex items-center justify-between px-6 pointer-events-auto">
          <span className="text-xs tracking-widest uppercase text-amber-400/90 font-medium">
            {kingdom.name}
          </span>
          <button
            onClick={onSkipCinematic}
            className="px-4 py-2 text-xs font-semibold rounded-lg bg-stone-900 border border-stone-700 text-stone-200 hover:bg-stone-800 hover:border-amber-500/50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Skip Intro (Space)
          </button>
        </div>

        <div className="px-6 py-8 bg-black/95 border-t border-amber-500/20 text-center">
          <h2 className="font-display text-2xl md:text-3xl font-bold text-amber-300 tracking-wide">
            {hud.cinematicTitle}
          </h2>
          {hud.cinematicSubtitle && (
            <p className="mt-2 text-sm md:text-base text-stone-300 max-w-2xl mx-auto">
              {hud.cinematicSubtitle}
            </p>
          )}
        </div>
      </div>
    );
  }

  const guardianDanger = Math.max(0, Math.min(1, 1 - hud.guardianDistance / 15));

  return (
    <div className="fixed inset-0 z-20 pointer-events-none flex flex-col justify-between p-4 md:p-5 select-none">
      {/* Top Bar */}
      <div className="flex items-start justify-between gap-4">
        {/* Top-Left: Score, Distance, Health */}
        <div className="bg-[#0b0f17]/90 border border-stone-800 rounded-xl px-4 py-3 min-w-[190px]">
          <div className="flex items-baseline justify-between gap-4">
            <span className="font-mono-tabular text-2xl font-bold text-amber-400">
              {hud.distance.toLocaleString()} m
            </span>
            <span className="font-mono-tabular text-xs font-semibold text-stone-400">
              {hud.multiplier}x
            </span>
          </div>
          <div className="mt-0.5 flex items-center justify-between text-xs text-stone-300 font-mono-tabular">
            <span>Score {hud.score.toLocaleString()}</span>
            <span>{hud.speed} km/h</span>
          </div>

          <div className="mt-2.5 flex items-center gap-1.5">
            {Array.from({ length: hud.maxHealth }).map((_, idx) => (
              <Heart
                key={idx}
                className={`w-4 h-4 ${
                  idx < hud.health ? 'text-rose-500 fill-rose-500' : 'text-stone-700'
                }`}
              />
            ))}
            <span className="ml-2 text-xs text-stone-400 font-mono-tabular">
              Guardian {hud.guardianDistance.toFixed(0)}m
            </span>
          </div>

          {/* Guardian Proximity Bar */}
          <div className="mt-1.5 h-1.5 w-full rounded-full bg-stone-800 overflow-hidden">
            <div
              className={`h-full transition-all duration-150 ${
                guardianDanger > 0.65
                  ? 'bg-red-500'
                  : guardianDanger > 0.4
                  ? 'bg-amber-500'
                  : 'bg-emerald-500'
              }`}
              style={{ width: `${Math.round(guardianDanger * 100)}%` }}
            />
          </div>
        </div>

        {/* Top-Center: Kingdom & Mission Progress */}
        <div className="hidden sm:flex flex-col items-center bg-[#0b0f17]/90 border border-stone-800 rounded-xl px-5 py-2.5 min-w-[260px]">
          <div className="flex items-center gap-2 text-xs font-semibold text-stone-200">
            <span>{kingdom.name}</span>
            <span className="text-stone-600">·</span>
            <span className="font-mono-tabular text-amber-300">{hud.missionLabel}</span>
          </div>

          <div className="mt-2 w-full h-1.5 bg-stone-800 rounded-full overflow-hidden">
            <div
              className="h-full bg-amber-400 transition-all duration-150"
              style={{ width: `${Math.round(hud.missionProgress * 100)}%` }}
            />
          </div>

          {hud.timeRemaining !== null && (
            <div className="mt-1.5 font-mono-tabular text-xs font-bold text-rose-400">
              Time Left: {hud.timeRemaining}s
            </div>
          )}

          {hud.bossActive && (
            <div className="mt-1.5 text-xs font-semibold text-red-400">
              Boss Encounter: {kingdom.bossName}
            </div>
          )}
        </div>

        {/* Top-Right: Treasure Counters & Controls */}
        <div className="flex items-center gap-2 pointer-events-auto">
          <div className="bg-[#0b0f17]/90 border border-stone-800 rounded-xl px-3.5 py-2 flex items-center gap-4">
            <div className="flex items-center gap-1.5">
              <Coins className="w-4 h-4 text-amber-400" />
              <span className="font-mono-tabular text-sm font-bold text-stone-100">
                {hud.coins}
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <Gem className="w-4 h-4 text-sky-400" />
              <span className="font-mono-tabular text-sm font-bold text-stone-100">
                {hud.gems}
              </span>
            </div>
          </div>

          <button
            onClick={onToggleMute}
            aria-label={muted ? 'Unmute audio' : 'Mute audio'}
            className="p-2.5 rounded-xl bg-[#0b0f17]/90 border border-stone-800 text-stone-200 hover:border-amber-500/50 transition-colors cursor-pointer"
          >
            {muted ? <VolumeX className="w-5 h-5" /> : <Volume2 className="w-5 h-5" />}
          </button>

          <button
            onClick={onPause}
            aria-label="Pause game"
            className="p-2.5 rounded-xl bg-[#0b0f17]/90 border border-stone-800 text-stone-200 hover:border-amber-500/50 transition-colors cursor-pointer"
          >
            <Pause className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Transient Action Prompt */}
      {hud.actionPrompt && (
        <div className="mx-auto bg-[#0b0f17]/95 border border-amber-500/50 rounded-xl px-5 py-2 text-center">
          <span className="font-display text-base md:text-lg font-bold text-amber-300 tracking-wide">
            {hud.actionPrompt}
          </span>
        </div>
      )}

      {/* Bottom Row: Power-ups + Special Ability + Touch Controls */}
      <div className="flex items-end justify-between gap-4">
        {/* Bottom-Left: Active Power-Up Timers */}
        <div className="flex flex-col gap-2 min-w-[180px]">
          {hud.activePowerUps.map((p) => {
            const pct = Math.max(0, Math.min(100, (p.remaining / p.duration) * 100));
            const labelMap: Record<PowerUpType, string> = {
              [PowerUpType.MAGNET]: 'Magnet',
              [PowerUpType.SHIELD]: 'Shield',
              [PowerUpType.SPEED_BOOST]: 'Speed Boost',
              [PowerUpType.DOUBLE_TREASURE]: '2x Treasure',
              [PowerUpType.HEALTH_ORB]: 'Heal',
            };
            const Icon =
              p.type === PowerUpType.MAGNET
                ? Magnet
                : p.type === PowerUpType.SHIELD
                ? Shield
                : p.type === PowerUpType.SPEED_BOOST
                ? Zap
                : Sparkles;
            return (
              <div
                key={p.type}
                className="bg-[#0b0f17]/90 border border-stone-800 rounded-lg px-3 py-2"
              >
                <div className="flex items-center justify-between text-xs mb-1">
                  <span className="flex items-center gap-1.5 font-medium text-stone-100">
                    <Icon className="w-3.5 h-3.5 text-amber-400" />
                    {labelMap[p.type]}
                  </span>
                  <span className="font-mono-tabular text-stone-400">
                    {p.remaining.toFixed(1)}s
                  </span>
                </div>
                <div className="h-1 bg-stone-800 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-amber-400"
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>

        {/* Bottom-Center: Keyboard Control Hint */}
        <div className="hidden lg:flex items-center gap-3 bg-[#0b0f17]/85 border border-stone-800 rounded-xl px-4 py-2 text-xs text-stone-400">
          <span>A / D or Arrows: Move & Turn</span>
          <span className="text-stone-700">·</span>
          <span>W / Space: Jump & Double Jump</span>
          <span className="text-stone-700">·</span>
          <span>S / Down: Slide</span>
          <span className="text-stone-700">·</span>
          <span>Shift: Sprint</span>
        </div>

        {/* Bottom-Right: Special Ability + Optional Touch Controls */}
        <div className="flex flex-col items-end gap-3 pointer-events-auto">
          <button
            onClick={onSpecialAbility}
            disabled={hud.specialCharge < 100}
            className={`px-4 py-2.5 rounded-xl border text-xs font-semibold flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              hud.specialCharge >= 100
                ? 'bg-amber-500 text-stone-950 border-amber-300 hover:bg-amber-400'
                : 'bg-[#0b0f17]/90 text-stone-400 border-stone-800 cursor-not-allowed'
            }`}
          >
            <Zap className="w-4 h-4" />
            <span>Relic Surge (Q)</span>
            <span className="font-mono-tabular">{hud.specialCharge}%</span>
          </button>

          {showTouchControls && (
            <div className="grid grid-cols-3 gap-1.5 w-36">
              <div />
              <button
                onClick={onInputJump}
                aria-label="Jump"
                className="h-11 rounded-lg bg-[#0b0f17]/90 border border-stone-700 flex items-center justify-center text-stone-200 active:bg-amber-500 active:text-stone-950 cursor-pointer"
              >
                <ArrowUp className="w-5 h-5" />
              </button>
              <div />
              <button
                onClick={onInputLeft}
                aria-label="Move or turn left"
                className="h-11 rounded-lg bg-[#0b0f17]/90 border border-stone-700 flex items-center justify-center text-stone-200 active:bg-amber-500 active:text-stone-950 cursor-pointer"
              >
                <ArrowLeft className="w-5 h-5" />
              </button>
              <button
                onClick={onInputSlide}
                aria-label="Slide"
                className="h-11 rounded-lg bg-[#0b0f17]/90 border border-stone-700 flex items-center justify-center text-stone-200 active:bg-amber-500 active:text-stone-950 cursor-pointer"
              >
                <ArrowDown className="w-5 h-5" />
              </button>
              <button
                onClick={onInputRight}
                aria-label="Move or turn right"
                className="h-11 rounded-lg bg-[#0b0f17]/90 border border-stone-700 flex items-center justify-center text-stone-200 active:bg-amber-500 active:text-stone-950 cursor-pointer"
              >
                <ArrowRight className="w-5 h-5" />
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
