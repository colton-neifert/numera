import "./world3d/painterlyWorld"; // NUM-88: install the painterly world shading before any material compiles
import { bottleUse } from "./world3d/bottles";
import { fieldRings, hookAim } from "./world3d/hookshot";
import { dive } from "./world3d/gemDive";
import { pinRun } from "./world3d/sledHill";
import { jailState } from "./world3d/jailQuest";
import { deepState } from "./world3d/deepwood";
import { useEffect, useRef } from "react";
import { useCurrentUserState } from "@/lib/auth/use-current-user";
import { loadProgress, saveProgress } from "@/lib/progress";
import { playTheme, setLowHealth, setMuted, unlockAudio, setHidden } from "./audio";
import { GameOverScreen } from "./screens/GameOverScreen";
import { HubScreen } from "./screens/HubScreen";
import { OverworldScreen } from "./screens/OverworldScreen";
import { TitleScreen } from "./screens/TitleScreen";
import { HP_PER_HEART } from "./components/Hud";
import { writeActive, startNew, loadSlot, enterSavedPlace } from "./saves";
import { useGame } from "./store";
import { MysteryBoot } from "./world3d/mysteryLayer";
import { live } from "./world3d/live";
import { PadFocusHost } from "./components/PadFocusHost";
import { OnlineOverlay } from "./components/OnlineOverlay";
import { splitTestApi } from "./world3d/splitCoopTest";

const CLOUD_PULL = false as boolean;

export function GameApp() {
  const screen = useGame((s) => s.screen);
  const muted = useGame((s) => s.muted);
  const hp = useGame((s) => s.hp);
  const { user, isPending } = useCurrentUserState();
  const cloudReady = useRef(false);
  const saveTimer = useRef<number | undefined>(undefined);

  // Safari pinch (gesture events) and iOS multi-touch zoom ignore the viewport meta; stop them during play.
  useEffect(() => {
    const stop = (e: Event) => e.preventDefault();
    document.addEventListener("gesturestart", stop, { passive: false });
    document.addEventListener("gesturechange", stop, { passive: false });
    const multi = (e: TouchEvent) => { if (e.touches.length > 1 && !(e.target as HTMLElement | null)?.closest?.("canvas,[data-act],[data-notes]")) e.preventDefault(); };
    document.addEventListener("touchmove", multi, { passive: false });
    return () => {
      document.removeEventListener("gesturestart", stop);
      document.removeEventListener("gesturechange", stop);
      document.removeEventListener("touchmove", multi);
    };
  }, []);
  useEffect(() => {
    const unlock = () => unlockAudio();
    window.addEventListener("pointerdown", unlock, { once: true });
    window.addEventListener("keydown", unlock, { once: true });
    const vis = () => setHidden(document.hidden);
    document.addEventListener("visibilitychange", vis);
    window.__gameTest = {
      get: () => {
        const s = useGame.getState();
        return {
          screen: s.screen,
          world: s.currentWorld,
          hp: s.hp,
          coins: s.coins,
          name: s.heroName,
          muted: s.muted,
          quiz: Boolean(s.doorQuiz),
          combat: Boolean(s.combat),
          pack: s.screen,
          hasSword: s.hasSword,
          hasBoom: s.hasBoom,
          hasBombs: s.hasBombs,
          worlds: s.worldsCleared,
          defeated: s.defeated,
          grade: s.grade,
          mathRung: s.mathRung,
          doorKind: s.doorQuiz?.kind ?? null,
          quizTries: s.doorQuiz?.tries ?? null,
          mathStreak: s.mathStreak,
          relics: { water: s.hasWaterSuit, heat: s.hasHeatSuit, lantern: s.hasLantern, wear: s.wearSuit },
          gems: s.gems,
          metNpcs: s.metNpcs,
          quests: s.quests,
        };
      },
      set: (p) => useGame.setState(p as never),
      setVol: (k: "music" | "sfx" | "talk" | "amb", v: number) => useGame.getState().setVol(k, v),
      grantRelic: (w: string) => useGame.getState().grantRelic(w),
      enter: (w) => useGame.getState().enterWorld(w as never),
      live: () => live,
      // TEST ONLY: QA hook to start a solid-climb (house wall / rock / trunk) without input.
      startSolidClimb: async (x: number, z: number, dirX: number, dirZ: number) => (window as unknown as { __solidClimbTest?: (a: number, b: number, c: number, d: number) => string }).__solidClimbTest?.(x, z, dirX, dirZ) ?? "no hook",
      hurt: (n: number, from?: { x: number; z: number }) => useGame.getState().hurtField(n, false, from),
      boot: () => {
        startNew(0, "Tester", "g23", "boy");
        useGame.getState().enterWorld("meadow");
      },
      quiz: (ok: boolean) => {
        const s = useGame.getState();
        if (ok) {
          if (s.doorQuiz) s.solveDoor(true);
          else if (s.combat) s.solveTry(true);
        } else {
          if (s.doorQuiz) s.solveDoor(false);
          else if (s.combat) s.solveTry(false);
        }
      },
      store: () => useGame.getState(),
      bottle: () => bottleUse(),
      dive: () => dive.cur,
      pins: () => pinRun.cur,
      jail: () => jailState,
      deep: () => ({ ...deepState, realm: live.realm, name: live.realmName, chest: useGame.getState().quests?.dw_chest ?? 0 }),
      startQuiz: () => useGame.getState().startDoorQuiz("yours", "talk"),
      pause: () => {
        live.openPack = true;
        live.wantPause = true;
      },
      mute: () => useGame.getState().toggleMute(),
      // Save round-trip hooks for QA: new file with a look, write the active slot, and Continue a slot.
      newGame: (name: string, _legacyGender?: unknown, look?: Record<string, unknown>) => {
        startNew(0, name, "g23", undefined, look as never);
        live.storybook = "new";
        useGame.getState().enterWorld("meadow");
      },
      save: () => writeActive(),
      resume: (i = 0) => {
        loadSlot(i);
        enterSavedPlace();
      },
      state: () => useGame.getState() as unknown as Record<string, unknown>,
      // Run 235: QA peek at the Field hook rings (Far Tower high door) and the current hook aim.
      hookPeek: () => ({ rings: fieldRings().map((r) => r.id), aim: hookAim() }),
      // NUM-45 SPLIT_COOP (Run 545): 2-player split screen QA hook.
      split: splitTestApi,
    };
    return () => {
      window.removeEventListener("pointerdown", unlock);
      window.removeEventListener("keydown", unlock);
      document.removeEventListener("visibilitychange", vis);
      delete window.__gameTest;
    };
  }, []);

  useEffect(() => {
    setMuted(muted);
  }, [muted]);

  useEffect(() => {
    const danger =
      !muted &&
      hp > 0 &&
      hp <= HP_PER_HEART &&
      screen !== "title" &&
      screen !== "gameover";
    setLowHealth(danger);
    return () => setLowHealth(false);
  }, [hp, muted, screen]);

  useEffect(() => {
    if (screen === "gameover" || screen === "hub") playTheme("none");
  }, [screen]);

  useEffect(() => {
    if (isPending || !user || cloudReady.current) return;
    cloudReady.current = true;
    void loadProgress()
      .then((remote) => {
        if (!remote) {
          const local = useGame.getState();
          return saveProgress({
            data: {
              grade: local.grade,
              xp: local.xp,
              hp: local.hp,
              worldsCleared: local.worldsCleared,
              defeated: local.defeated,
              collected: local.collected,
              loadout: {
                coins: local.coins,
                weapon: local.weapon,
                outfit: local.outfit,
                ownedWeapons: local.ownedWeapons,
                ownedOutfits: local.ownedOutfits,
              },
            },
          });
        }
        // Run 149 FRESH_START (Payton opened the iPad at the end of the game): the cloud copy is one global record,
        // not a file. Poured over the store at every launch it stamped old progress onto whatever file was active
        // (and the autosave then wrote it in). The three local files are the truth; the cloud is only seeded.
        if (CLOUD_PULL) useGame.setState({
          grade: remote.grade,
          xp: remote.xp,
          hp: remote.hp,
          worldsCleared: remote.worldsCleared,
          defeated: {
            meadow: remote.defeated.meadow ?? [],
            cavern: remote.defeated.cavern ?? [],
            marsh: remote.defeated.marsh ?? [],
            grove: remote.defeated.grove ?? [],
            crater: remote.defeated.crater ?? [],
            lake: remote.defeated.lake ?? [],
            grave: remote.defeated.grave ?? [],
            waste: remote.defeated.waste ?? [],
            keep: remote.defeated.keep ?? [],
            echo: remote.defeated.echo ?? [],
            ridge: remote.defeated.ridge ?? [],
            spire: remote.defeated.spire ?? [],
            fen: remote.defeated.fen ?? [],
            hollow: remote.defeated.hollow ?? [],
            vault: remote.defeated.vault ?? [],
            arena: remote.defeated.arena ?? [],
            tower: remote.defeated.tower ?? [],
          },
          collected: {
            meadow: remote.collected.meadow ?? [],
            cavern: remote.collected.cavern ?? [],
            marsh: remote.collected.marsh ?? [],
            grove: remote.collected.grove ?? [],
            crater: remote.collected.crater ?? [],
            lake: remote.collected.lake ?? [],
            grave: remote.collected.grave ?? [],
            waste: remote.collected.waste ?? [],
            keep: remote.collected.keep ?? [],
            echo: remote.collected.echo ?? [],
            ridge: remote.collected.ridge ?? [],
            spire: remote.collected.spire ?? [],
            fen: remote.collected.fen ?? [],
            hollow: remote.collected.hollow ?? [],
            vault: remote.collected.vault ?? [],
            arena: remote.collected.arena ?? [],
            tower: remote.collected.tower ?? [],
          },
          ...(remote.loadout
            ? {
                coins: remote.loadout.coins,
                weapon: remote.loadout.weapon,
                outfit: remote.loadout.outfit,
                ownedWeapons: remote.loadout.ownedWeapons,
                ownedOutfits: remote.loadout.ownedOutfits,
              }
            : {}),
        });
      })
      .catch(() => {
        /* guest / unauthorized — local save is enough */
      });
  }, [user, isPending]);

  useEffect(() => {
    const unsub = useGame.subscribe(() => {
      window.clearTimeout(saveTimer.current);
      saveTimer.current = window.setTimeout(() => {
        const state = useGame.getState();
        if (state.screen === "gameover" || state.hp <= 0) return;
        if (state.heroName) writeActive();
        if (!user) return;
        void saveProgress({
          data: {
            grade: state.grade,
            xp: state.xp,
            hp: state.hp,
            worldsCleared: state.worldsCleared,
            defeated: state.defeated,
            collected: state.collected,
            loadout: {
              coins: state.coins,
              weapon: state.weapon,
              outfit: state.outfit,
              ownedWeapons: state.ownedWeapons,
              ownedOutfits: state.ownedOutfits,
            },
          },
        }).catch(() => {});
      }, 500);
    });
    const flush = () => {
      const state = useGame.getState();
      if (state.heroName && state.hp > 0 && state.screen !== "gameover") writeActive();
    };
    window.addEventListener("pagehide", flush);
    document.addEventListener("visibilitychange", flush);
    return () => {
      unsub();
      flush();
      window.clearTimeout(saveTimer.current);
      window.removeEventListener("pagehide", flush);
      document.removeEventListener("visibilitychange", flush);
    };
  }, [user]);

  return (
    <div className="relative h-dvh w-full overflow-hidden bg-bg text-fg">
      <MysteryBoot />
      {screen === "title" && <TitleScreen />}
      {screen === "hub" && <HubScreen />}
      {screen === "overworld" && <OverworldScreen />}
      {screen === "gameover" && <GameOverScreen />}
      <PadFocusHost />
      <OnlineOverlay />
    </div>
  );
}
