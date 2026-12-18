import { useState } from 'react';
import { ArrowLeft, Code2, FolderTree, Layers, ShieldAlert, Volume2 } from 'lucide-react';

interface UeCodexModalProps {
  onBack: () => void;
}

const TABS = [
  { id: 'overview', label: '1-5. Blueprints & Variables' },
  { id: 'cpp', label: '6. C++ Source Code' },
  { id: 'input_anim', label: '7-10. Collision, Input & Anim' },
  { id: 'tree', label: 'Content/ Project Structure' },
] as const;

export function UeCodexModal({ onBack }: UeCodexModalProps) {
  const [tab, setTab] = useState<(typeof TABS)[number]['id']>('overview');

  return (
    <div className="fixed inset-0 z-30 bg-[#080b10]/95 flex flex-col overflow-hidden">
      <div className="flex items-center justify-between gap-6 px-6 py-4 border-b border-stone-800 bg-[#0d121a]">
        <div className="flex items-center gap-4">
          <button
            onClick={onBack}
            className="px-4 py-2 rounded-lg bg-stone-900 border border-stone-700 text-stone-200 hover:border-amber-500/50 text-sm font-medium flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Menu</span>
          </button>
          <h1 className="font-display text-xl font-bold text-amber-300 whitespace-nowrap">
            Unreal Engine 5.9.0 Architecture & C++ Codex
          </h1>
        </div>

        <div className="flex items-center gap-1 p-1 bg-stone-900 rounded-lg border border-stone-800 overflow-x-auto">
          {TABS.map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                tab === t.id
                  ? 'bg-amber-500 text-stone-950 font-semibold'
                  : 'text-stone-400 hover:text-stone-100'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-6 md:p-8 max-w-6xl mx-auto w-full space-y-6">
        {tab === 'overview' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <section className="bg-[#111722] border border-stone-800 rounded-xl p-5 space-y-3">
              <div className="flex items-center gap-2 text-amber-400 font-semibold text-sm">
                <Layers className="w-4 h-4" />
                <h2>1. UE 5.9 Menu Navigation & Setup</h2>
              </div>
              <ul className="text-xs text-stone-300 space-y-2 leading-relaxed">
                <li>
                  <strong className="text-stone-100">Project Creation:</strong> Unreal Project Browser → Games → Third Person (C++ + Blueprints) → Enable Nanite & Lumen in <em>Edit → Project Settings → Engine → Rendering</em>.
                </li>
                <li>
                  <strong className="text-stone-100">Enhanced Input:</strong> <em>Edit → Plugins → Enhanced Input</em> (Active) → Create <code>IMC_RunnerControls</code> in <code>Content/Input/</code>.
                </li>
                <li>
                  <strong className="text-stone-100">PCG & Sequencer:</strong> Enable <em>Procedural Content Generation Framework</em> plugin for foliage/ruins scatter; <em>Cinematics → Add Level Sequence</em> for <code>LS_TempleTheft</code> & <code>LS_GuardianAwakening</code>.
                </li>
                <li>
                  <strong className="text-stone-100">MetaSounds:</strong> Right-click Content Browser → <em>Audio → MetaSound Source</em> (<code>MSS_DynamicChaseMusic</code>, <code>MSS_KingdomAmbience</code>).
                </li>
              </ul>
            </section>

            <section className="bg-[#111722] border border-stone-800 rounded-xl p-5 space-y-3">
              <div className="flex items-center gap-2 text-amber-400 font-semibold text-sm">
                <Code2 className="w-4 h-4" />
                <h2>2 & 3. Blueprints, Actors & Components</h2>
              </div>
              <ul className="text-xs text-stone-300 space-y-1.5 leading-relaxed">
                <li><code>GM_LostKingdom</code> (GameModeBase) — Spawns <code>BP_ExplorerCharacter</code>, manages Story/Endless/Challenge state.</li>
                <li><code>BP_ExplorerCharacter</code> (Character) — Components: <code>USpringArmComponent</code>, <code>UCineCameraComponent</code>, <code>UCapsuleComponent</code>, <code>UNiagaraComponent</code> (Powerup Aura).</li>
                <li><code>BP_GuardianBoss</code> (Character + <code>AIC_Guardian</code> + <code>BT_GuardianChase</code> + <code>BB_GuardianData</code>).</li>
                <li><code>BP_TrackTileBase</code> (Actor) — <code>UBoxComponent</code> (TurnTrigger), <code>UArrowComponent</code> (NextAttachPoint), <code>UInstancedStaticMeshComponent</code> (Coins).</li>
                <li><code>BP_ObstacleBase</code>, <code>BP_ZiplineSpline</code>, <code>BP_RopeSwingAnchor</code>, <code>WBP_GameplayHUD</code>, <code>SG_LostKingdomProgress</code>.</li>
              </ul>
            </section>

            <section className="bg-[#111722] border border-stone-800 rounded-xl p-5 space-y-3">
              <h2 className="text-amber-400 font-semibold text-sm">4. Core Variables & Data Types</h2>
              <div className="text-xs font-mono-tabular text-stone-300 space-y-1.5">
                <div><code>int32 CurrentLane</code> (-1, 0, 1) · <code>float LaneWidth = 220.0f</code></div>
                <div><code>float CurrentRunSpeed = 1450.0f</code> · <code>float MaxRunSpeed = 3200.0f</code></div>
                <div><code>bool bIsSliding</code> · <code>bool bIsWallRunning</code> · <code>int32 JumpCount</code></div>
                <div><code>float GuardianDistance</code> (0.0f–1800.0f) · <code>EGuardianState</code></div>
                <div><code>EKingdomBiome ActiveKingdom</code> (Jungle..Frozen)</div>
                <div><code>TMap&lt;EPowerUpType, float&gt; ActivePowerUpTimers</code></div>
              </div>
            </section>

            <section className="bg-[#111722] border border-stone-800 rounded-xl p-5 space-y-3">
              <h2 className="text-amber-400 font-semibold text-sm">5. Blueprint Node Connections</h2>
              <ul className="text-xs text-stone-300 space-y-2 leading-relaxed">
                <li>
                  <strong className="text-stone-100">Lane Switch:</strong> <code>IA_MoveLane (Triggered)</code> → Branch (<code>bCanTurnCorner</code>) → False: Clamp <code>CurrentLane ± 1</code> → <code>Timeline_LaneLerp</code> → <code>SetActorRelativeLocation</code>.
                </li>
                <li>
                  <strong className="text-stone-100">90° Turn Junction:</strong> <code>OnComponentBeginOverlap(TurnTrigger)</code> → Set <code>bCanTurnCorner = true</code> → <code>IA_Turn</code> → <code>RInterpTo(ControllerRotation, TargetYaw)</code>.
                </li>
                <li>
                  <strong className="text-stone-100">Guardian Behavior Tree:</strong> <code>BT_GuardianChase</code> Root Selector → Sequence (Distance &lt; 450cm → <code>BTT_AttackSlam</code>) → Fallback (<code>BTT_ChasePlayer</code> + CameraShake + <code>MSS_GuardianRoar</code>).
                </li>
              </ul>
            </section>
          </div>
        )}

        {tab === 'cpp' && (
          <div className="space-y-6">
            <div className="bg-[#111722] border border-stone-800 rounded-xl p-5">
              <h2 className="text-amber-400 font-semibold text-sm mb-3">
                TempleRunnerCharacter.h / .cpp (UE 5.9 C++ Core Movement & Lane/Turn System)
              </h2>
              <pre className="text-xs font-mono-tabular text-stone-200 bg-[#080b10] p-4 rounded-lg overflow-x-auto leading-relaxed">{`// Source/LostKingdom/Public/TempleRunnerCharacter.h
UENUM(BlueprintType)
enum class EKingdomBiome : uint8 { Jungle, Desert, Lava, Sky, Underwater, Frozen };

UCLASS()
class LOSTKINGDOM_API ATempleRunnerCharacter : public ACharacter
{
    GENERATED_BODY()
public:
    UPROPERTY(EditAnywhere, BlueprintReadWrite, Category="Movement")
    float ForwardSpeed = 1450.f;

    UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category="Movement")
    int32 CurrentLane = 0; // -1 Left, 0 Center, 1 Right

    UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category="Health")
    int32 Health = 3;

    UFUNCTION(BlueprintCallable) void SwitchLane(int32 Direction);
    UFUNCTION(BlueprintCallable) void ExecuteTurn(float YawDelta);
    UFUNCTION(BlueprintCallable) void StartSlide();
    UFUNCTION(BlueprintCallable) void TriggerRelicSurge();
protected:
    virtual void Tick(float DeltaTime) override;
    virtual void SetupPlayerInputComponent(UInputComponent* PlayerInputComponent) override;
};

// Source/LostKingdom/Private/TempleRunnerCharacter.cpp
void ATempleRunnerCharacter::Tick(float DeltaTime)
{
    Super::Tick(DeltaTime);
    AddMovementInput(GetActorForwardVector(), 1.0f);
    GetCharacterMovement()->MaxWalkSpeed = FMath::Min(3200.f, ForwardSpeed + DistanceTravelled * 0.08f);

    const float TargetLateralOffset = CurrentLane * 220.f;
    FVector LocalPos = GetMesh()->GetRelativeLocation();
    LocalPos.Y = FMath::FInterpTo(LocalPos.Y, TargetLateralOffset, DeltaTime, 14.f);
    GetMesh()->SetRelativeLocation(LocalPos);
}`}</pre>
            </div>

            <div className="bg-[#111722] border border-stone-800 rounded-xl p-5">
              <h2 className="text-amber-400 font-semibold text-sm mb-3">
                GuardianAIController.cpp (AI Tracking, Distance Surge & Attack Behavior)
              </h2>
              <pre className="text-xs font-mono-tabular text-stone-200 bg-[#080b10] p-4 rounded-lg overflow-x-auto leading-relaxed">{`void AGuardianAIController::Tick(float DeltaSeconds)
{
    Super::Tick(DeltaSeconds);
    if (!TargetRunner || !BlackboardComp) return;

    const float Dist = FVector::Dist(GetPawn()->GetActorLocation(), TargetRunner->GetActorLocation());
    BlackboardComp->SetValueAsFloat(TEXT("PlayerDistance"), Dist);

    if (Dist < 420.f && AttackCooldown <= 0.f)
    {
        BlackboardComp->SetValueAsEnum(TEXT("GuardianState"), (uint8)EGuardianState::AttackSlam);
        AttackCooldown = 6.5f;
        UGameplayStatics::PlayWorldCameraShake(this, RoarShakeClass, TargetRunner->GetActorLocation(), 0.f, 2500.f);
    }
    AttackCooldown = FMath::Max(0.f, AttackCooldown - DeltaSeconds);
}`}</pre>
            </div>
          </div>
        )}

        {tab === 'input_anim' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <section className="bg-[#111722] border border-stone-800 rounded-xl p-5 space-y-3">
              <div className="flex items-center gap-2 text-amber-400 font-semibold text-sm">
                <ShieldAlert className="w-4 h-4" />
                <h2>7. Collision Settings</h2>
              </div>
              <ul className="text-xs text-stone-300 space-y-2 leading-relaxed">
                <li><strong>Player Capsule:</strong> Object Type <code>Pawn</code>, Block <code>WorldStatic</code>, Overlap <code>Collectible</code> & <code>TurnTrigger</code>, Hit <code>Obstacle</code>.</li>
                <li><strong>Obstacles:</strong> Custom Trace Channel <code>ECC_GameTraceChannel1</code> (Block Pawn, Ignore Camera so SpringArm never pops on narrow beams).</li>
                <li><strong>Slide Clearance:</strong> <code>SetCapsuleHalfHeight(44.f)</code> during slide montage; restored to <code>88.f</code> with overhead sphere trace check.</li>
              </ul>
            </section>

            <section className="bg-[#111722] border border-stone-800 rounded-xl p-5 space-y-3">
              <div className="flex items-center gap-2 text-amber-400 font-semibold text-sm">
                <Volume2 className="w-4 h-4" />
                <h2>8. Enhanced Input Mappings</h2>
              </div>
              <ul className="text-xs text-stone-300 space-y-1.5 leading-relaxed">
                <li><code>IA_MoveLane</code> (Axis1D): A / Left (-1), D / Right (+1), Touch Swipe X.</li>
                <li><code>IA_Jump</code> (Digital): Space / W / Up / Swipe Up (MaxJumpCount = 2).</li>
                <li><code>IA_Slide</code> (Digital): S / Down / Swipe Down.</li>
                <li><code>IA_Sprint</code> (Digital Hold): Left Shift.</li>
                <li><code>IA_SpecialAbility</code> (Digital): Q / E / HUD Tap.</li>
              </ul>
            </section>

            <section className="bg-[#111722] border border-stone-800 rounded-xl p-5 space-y-3">
              <h2 className="text-amber-400 font-semibold text-sm">9. Animation Setup (ABP_Explorer)</h2>
              <ul className="text-xs text-stone-300 space-y-2 leading-relaxed">
                <li><strong>Locomotion State Machine:</strong> Idle → Run/Sprint (1D BlendSpace driven by <code>Speed</code>) → JumpStart → FallLoop → DoubleJumpFlip → Land.</li>
                <li><strong>Montage Slots:</strong> <code>AM_SlideRoll</code>, <code>AM_WallRun_L/R</code> (25° IK tilt), <code>AM_RopeSwing</code>, <code>AM_ZiplineRide</code>, <code>AM_ClimbLedge</code>, <code>AM_StumbleRecover</code>.</li>
              </ul>
            </section>

            <section className="bg-[#111722] border border-stone-800 rounded-xl p-5 space-y-3">
              <h2 className="text-amber-400 font-semibold text-sm">10. Testing Procedures</h2>
              <ul className="text-xs text-stone-300 space-y-2 leading-relaxed">
                <li>1. Verify deterministic fair path rule: every spawned <code>BP_TrackTileBase</code> retains ≥ 1 unobstructed route.</li>
                <li>2. Run <code>stat unit</code> & <code>stat gpu</code> across all 6 Kingdoms to ensure &lt; 16.6ms frame budget with Nanite/Lumen active.</li>
                <li>3. Test SaveGame persistence across Story unlock progression, Shop upgrades, and Challenge timers.</li>
              </ul>
            </section>
          </div>
        )}

        {tab === 'tree' && (
          <div className="bg-[#111722] border border-stone-800 rounded-xl p-5">
            <div className="flex items-center gap-2 text-amber-400 font-semibold text-sm mb-3">
              <FolderTree className="w-4 h-4" />
              <h2>Unreal Engine 5.9 Suggested Project Structure</h2>
            </div>
            <pre className="text-xs font-mono-tabular text-stone-200 bg-[#080b10] p-4 rounded-lg overflow-x-auto leading-relaxed">{`Content/
├── Audio/
│   ├── MetaSounds/        (MSS_DynamicChaseMusic, MSS_KingdomAmbience, MSS_GuardianRoar)
│   └── SFX/               (Footsteps_Stone, Sand, Snow, Water, Coin_Combo, Shield_Break)
├── Blueprints/
│   ├── Core/              (GM_LostKingdom, GI_SaveManager, PC_RunnerController)
│   ├── Characters/        (BP_ExplorerBase, BP_Kaelen, BP_Lyra, BP_Tariq, BP_Ignis, BP_Zephyr, BP_Nereia, BP_Boreal)
│   ├── AI/                (BP_GuardianBoss, AIC_Guardian, BT_GuardianChase, BB_GuardianData)
│   ├── Track/             (BP_TrackGenerator, BP_TileStraight, BP_TileTurnLeft, BP_TileTurnRight)
│   ├── Obstacles/         (BP_FallingRock, BP_RotatingBlade, BP_FireTrap, BP_Zipline, BP_RopeSwing, BP_WallRun)
│   └── Collectibles/      (BP_GoldCoin, BP_AncientGem, BP_RareArtifact, BP_PowerUpOrb)
├── Cinematics/            (LS_TempleIntro, LS_ArtifactTheft, LS_GuardianAwakening, LS_BossReveal, LS_KingdomVictory)
├── Environments/
│   ├── 01_JungleKingdom/  (PCG_JungleCanopy, M_MossyStone, Waterfall_Niagara)
│   ├── 02_DesertKingdom/  (PCG_Dunes, M_Sandstone, Sandstorm_VFX)
│   ├── 03_LavaKingdom/    (M_Obsidian, M_MoltenLava, Embers_Niagara)
│   ├── 04_SkyKingdom/     (VolumetricClouds, FloatingIslands, WindTrails)
│   ├── 05_Underwater/     (CausticsPostProcess, BioluminescentCoral, Bubble_VFX)
│   └── 06_FrozenKingdom/  (AuroraSkyDome, IceBridge_Translucency, Avalanche_Niagara)
├── Input/                 (IMC_RunnerControls, IA_MoveLane, IA_Jump, IA_Slide, IA_Turn, IA_SpecialAbility)
└── UI/                    (WBP_MainMenu, WBP_StoryMap, WBP_GameplayHUD, WBP_Shop, WBP_Characters, WBP_GameOver)`}</pre>
          </div>
        )}
      </div>
    </div>
  );
}
