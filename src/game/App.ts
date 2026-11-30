/**
 * Application shell: renderer, loading, menus, settings, run lifecycle, perf overlay, debug harness.
 */
import { applyWhiteoutProto } from '../world/biomes/whiteout/protos';
import { applyRidgeLayout, RIDGE_LAYOUTS, type RidgeLayout } from '../world/biomes/whiteout/layouts';
import { PlaytestLog } from './playtestLog';
import { A11Y } from '../core/a11y';
import * as THREE from 'three';
import { followYetiRim, warmupWithoutLocalLights } from './warmupLights';
import { weatherFx, WEATHER_FX_REDUCED } from '../world/look/weatherFx';
import { atmosphere } from '../world/look/atmosphere';
import { World } from './World';
import { GameSession } from './GameSession';
import { autoUiScale, rearInsetRect } from '../ui/scale';
import { SkierModel } from '../player/SkierModel';
import { YetiModel } from '../yeti/YetiModel';
import { AudioEngine } from '../audio/AudioEngine';
import { Input, ACTION_LABELS, keyName, type Action, DEFAULT_BINDINGS, type GameplayInput, rebindKey } from '../input/Input';

/** (round 9) a frame slower than this (CPU ms) is logged with its context (perf().slowFrames) */
export const SLOW_FRAME_MS = 16;

const NEUTRAL_INPUT: GameplayInput = { steer: 0, tuck: 0, brake: 0, drift: false, pop: false, recoverPressed: false, recoverHeld: false, lookBack: false, pausePressed: false, skipPressed: false, camX: 0, camY: 0 };
import { Hud } from '../ui/Hud';
import { MenuSystem, type Screen, type MenuItem } from '../ui/Menu';
import { applyRun, caveSeen, loadRecordBook, loadSettings, markCaveSeen, recordsFor, saveRecordBook, saveSettings, type RecordBook, type RunStats, type Settings, type Records } from '../core/settings';
import type { QualityPreset } from '../core/types';
import { DIFFICULTY, difficultySummary, LENGTH_INFO, LENGTH_MODES, type Difficulty, addDays, courseId, courseLabel, exampleCodes, makeCourse, msUntilRollover, parseCourseId, utcDate, type CourseConfig, type CourseMode, type LengthMode } from './CourseConfig';
import { fmtDistance } from '../ui/Hud';
import { DEFAULT_BIOME, getBiome, hasBiome, listBiomes, type BiomeId } from '../world/biome';
import { capabilitiesOf } from '../world/capabilities';
import { getHazardKind, hazardPhase } from '../world/hazards/hazard';
import { locationNoteHtml, locationOptionLabel } from '../ui/location';
import type { AutopilotStyle } from '../debug/autopilot';
import { ProgressTracker } from '../progression/tracker';
import { reconcileProgress, viewAchievements } from '../progression/achievements';
import { browserStorage, loadProgress, writeProgress } from '../progression/save';
import { COSMETIC_CATEGORY_LABEL, equip, getCosmetic, grantRewards, lockerItems, reconcileOwnership, resolveLoadout, skierLook } from '../progression/cosmetics';
import { AchievementToast, achievementsGrid, achievementsSummary } from '../ui/achievementsView';
import { BUILD_INFO, PREVIEW, buildLabel } from '../core/buildFlags';

type Mode = 'loading' | 'menu' | 'playing' | 'paused' | 'results';

/** (Round 5, W-082) the rear-view inset's share of the storm fog */
export const REAR_INSET_FOG = 0.45;
/** the Yeti's share of the inset height the telephoto glance frames for */
export const REAR_INSET_FILL = 0.32;
/** the inset's field of view (deg) for the Yeti `d` m away: about REAR_INSET_FILL of the height, 9°–48° */
/** (round 6, W-103) the inset lenses under Reduce Camera Motion: hold `held` until `want` is 35 % away, then cut */
export const HELD_INSET_FOVS = [48, 30, 18, 11] as const;
export function heldInsetFov(held: number, want: number): number {
  if (HELD_INSET_FOVS.includes(held as (typeof HELD_INSET_FOVS)[number]) && Math.abs(Math.log(want / held)) < Math.log(1.35)) return held;
  let best: number = HELD_INSET_FOVS[0];
  for (const f of HELD_INSET_FOVS) if (Math.abs(Math.log(want / f)) < Math.abs(Math.log(want / best))) best = f;
  return best;
}

export function rearInsetFov(d: number): number {
  const f = (2 * Math.atan(2.6 / (REAR_INSET_FILL * 2 * Math.max(1, d))) * 180) / Math.PI;
  return Math.min(48, Math.max(9, f));
}

type PassStat = { calls: number; triangles: number; ms: number };

export class App {
  readonly renderer: THREE.WebGLRenderer;
  readonly camera: THREE.PerspectiveCamera;
  settings: Settings;
  book: RecordBook;
  /** records of the current course */
  get records(): Records {
    return recordsFor(this.book, courseId(this.currentCourse()));
  }
  readonly input: Input;
  readonly audio = new AudioEngine();
  readonly hud: Hud;
  readonly menu: MenuSystem;
  world: World | null = null;
  skier: SkierModel | null = null;
  yeti: YetiModel | null = null;
  session: GameSession | null = null;
  mode: Mode = 'loading';
  private last = performance.now();
  private menuTime = 0;
  private loadingEl: HTMLDivElement;
  private loadingBar: HTMLDivElement;
  private loadingLabel: HTMLDivElement;
  private pendingQuality: QualityPreset | null = null;
  private perf = { fps: 0, frameMs: 0, frames: 0, acc: 0, worst: 0, samples: [] as number[] };
  private ui: HTMLElement;
  private contextLost = false;
  private errorStreak = 0;
  // --- progression (achievements; see docs/PROGRESSION.md) ---
  /** automated test harness (?debug): runs never persist progress */
  readonly debugHarness = typeof location !== 'undefined' && new URLSearchParams(location.search).has('debug');
  /** (round 6, owner ruling 3) the consented playtest log: only with ?playtest (see playtestLog.ts) */
  readonly playtest = typeof location !== 'undefined' && new URLSearchParams(location.search).has('playtest') ? new PlaytestLog() : null;
  private detachPlaytest: (() => void) | null = null;
  private rearFovHeld = 48;
  progress!: ProgressTracker;
  private progressNote: string | null = null;
  private toast!: AchievementToast;
  private detachProgress: (() => void) | null = null;

  constructor(container: HTMLElement) {
    this.settings = loadSettings();
    this.book = loadRecordBook();
    this.renderer = new THREE.WebGLRenderer({ antialias: this.settings.quality !== 'low', powerPreference: 'high-performance', stencil: false });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    // (round 4, W-086 / review D3-3) no synchronous shader status query per program in production
    // (getProgramInfoLog after each link: 80 ms stalls in a profile); dev and tests keep the checks
    if (import.meta.env.PROD) this.renderer.debug.checkShaderErrors = false;
    this.renderer.toneMapping = THREE.AgXToneMapping;
    this.renderer.toneMappingExposure = 0.78;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.applyPixelRatio();
    container.appendChild(this.renderer.domElement);
    this.renderer.domElement.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      this.contextLost = true;
      this.showFatal('The graphics context was lost. Reload the page to continue (try a lower graphics preset).');
    });
    this.renderer.domElement.addEventListener('contextmenu', (e) => e.preventDefault());
    this.camera = new THREE.PerspectiveCamera(60, innerWidth / innerHeight, 0.15, 12000);
    this.ui = document.createElement('div');
    this.ui.className = 'ui';
    container.appendChild(this.ui);
    this.input = new Input({ ...this.inputSettings() });
    this.input.onDeviceChange = (d) => {
      this.hud.device = d;
      document.body.dataset.device = d;
      this.menu.current && this.menu.refresh();
    };
    this.hud = new Hud(this.ui, this.settings.bindings);
    this.applyUiScale();
    this.hud.reduceFlashes = this.settings.reduceFlashes;
    A11Y.reduceFlashes = this.settings.reduceFlashes;
    weatherFx.scale = this.settings.reduceWeather ? WEATHER_FX_REDUCED : 1;
    this.hud.showFps(this.settings.showFps);
    this.menu = new MenuSystem(this.ui);
    this.initProgress();
    this.menu.onSound = (k) => (k === 'move' ? this.audio.playUiMove() : this.audio.playUiClick());

    this.loadingEl = document.createElement('div');
    this.loadingEl.className = 'loading';
    this.loadingEl.innerHTML = `<div class="logo"><span class="sk">SKIFREE</span><span class="tld">THE LAST DESCENT</span></div><div class="load-bar"><div class="fill"></div></div><div class="load-label">Preparing</div>`;
    this.ui.appendChild(this.loadingEl);
    this.loadingBar = this.loadingEl.querySelector('.fill') as HTMLDivElement;
    this.loadingLabel = this.loadingEl.querySelector('.load-label') as HTMLDivElement;

    addEventListener('resize', () => this.resize());
    // audio needs a user gesture
    const unlock = () => void this.audio.unlock().then(() => this.applyVolumes());
    addEventListener('pointerdown', unlock);
    addEventListener('keydown', unlock);
    addEventListener('blur', () => {
      if (this.mode === 'playing') this.pause();
    });
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && this.mode === 'playing') this.pause();
    });
  }

  private inputSettings() {
    const s = this.settings;
    return { deadzone: s.deadzone, steerSensitivity: s.steerSensitivity, cameraSensitivity: s.cameraSensitivity, invertCameraY: s.invertCameraY, invertCameraX: s.invertCameraX, bindings: s.bindings };
  }

  private applyPixelRatio() {
    const cap = { low: 1, medium: 1.25, high: 1.5, ultra: 2 }[this.settings.quality];
    this.renderer.setPixelRatio(Math.min(devicePixelRatio || 1, cap) * this.settings.renderScale);
    this.renderer.setSize(innerWidth, innerHeight);
  }

  private resize() {
    this.camera.aspect = innerWidth / innerHeight;
    this.camera.updateProjectionMatrix();
    this.applyPixelRatio();
    this.world?.particles.setPixelRatio(this.renderer.getPixelRatio(), innerHeight);
    this.applyUiScale();
  }

  private applyVolumes() {
    this.audio.setVolumes({ master: this.settings.masterVolume, music: this.settings.musicVolume, sfx: this.settings.sfxVolume });
  }

  private applyUiScale() {
    document.documentElement.style.setProperty('--ui-scale', String(this.settings.uiScale * autoUiScale(innerWidth, innerHeight)));
  }

  private saveAll() {
    saveSettings(this.settings);
    this.applyUiScale();
    this.input.settings = this.inputSettings();
    this.hud.bindings = this.settings.bindings;
    this.hud.reduceFlashes = this.settings.reduceFlashes;
    A11Y.reduceFlashes = this.settings.reduceFlashes;
    weatherFx.scale = this.settings.reduceWeather ? WEATHER_FX_REDUCED : 1;
    this.hud.showFps(this.settings.showFps);
    this.hud.captionsOn = this.settings.captions;
    if (this.session) {
      this.session.follow.shakeScale = this.settings.cameraShake;
      this.session.follow.reduceMotion = this.settings.reduceCameraMotion;
    }
    this.applyVolumes();
  }

  async start() {
    // (round 6, art prototypes) ?debug&proto=A|B|C: a Whiteout art-direction prototype (debug harness only)
    const proto = this.debugHarness ? new URLSearchParams(location.search).get('proto') : null;
    if (proto && /^[A-G]$/.test(proto)) applyWhiteoutProto(proto as 'A' | 'B' | 'C' | 'D' | 'E' | 'F' | 'G');
    // (round 8, owner item 2) ?debug&layout=cirque|arete: a candidate ridge composition (debug harness only)
    const layout = this.debugHarness ? new URLSearchParams(location.search).get('layout') : null;
    if (layout && (RIDGE_LAYOUTS as readonly string[]).includes(layout)) applyRidgeLayout(layout as RidgeLayout);
    await this.buildWorld(this.settings.quality, this.currentCourse());
    this.loop();
    if (new URLSearchParams(location.search).has('debug')) this.installDebug();
    if (this.playtest) this.installPlaytest();
    // (round 9, owner priority 0) a preview build names its commit on screen, so screenshots trace to it
    if (PREVIEW) this.installBuildBadge();
    this.toMenu();
    (window as unknown as { __ready: boolean }).__ready = true;
  }

  /** The course the menu currently selects (Daily follows the UTC date unless a past day is chosen). */
  currentCourse(): CourseConfig {
    const s = this.settings;
    const today = utcDate();
    const date = s.dailyDate && s.dailyDate < today ? s.dailyDate : today;
    return makeCourse(s.course, s.courseLength, { date, customText: s.customSeed, difficulty: s.difficulty, biome: s.biome });
  }

  private async buildWorld(q: QualityPreset, course: CourseConfig) {
    this.mode = 'loading';
    this.loadingEl.classList.remove('hidden');
    const t0 = performance.now();
    this.session?.dispose();
    this.session = null;
    if (this.world) {
      this.world.dispose();
      this.world = null;
    }
    this.skier?.dispose();
    this.yeti?.dispose();
    const world = await World.create(this.renderer, q, course, (f, label) => {
      this.loadingBar.style.width = `${(f * 100).toFixed(0)}%`;
      this.loadingLabel.textContent = label;
    });
    this.skier = new SkierModel({ quality: q, jacketColor: skierLook(this.progress.saved.cosmetics).jacketColor });
    this.yeti = new YetiModel({ quality: q });
    world.scene.add(this.skier.root, this.yeti.root);
    // cold rim light that makes the white beast read against white snow (always in the scene: no recompiles).
    // (round 8, W-105 / review D7-1) it is a child of the scene, not of the Yeti: hidden with the Yeti it
    // left the light count, and a program's key includes that count, so 'rim only' was a third, unwarmed
    // light state. It follows the Yeti each frame (followYetiRim) and is dark until he is released.
    const rim = new THREE.PointLight(0x9cc8ff, 0, 14, 2);
    world.scene.add(rim);
    this.yetiRim = rim;
    this.yeti.setVisible(false);
    this.world = world;
    // location: exposure and wind character follow the biome (alpine: 0.78 / unchanged)
    this.renderer.toneMappingExposure = world.biome.lighting.exposure;
    this.audio.setAmbience(world.biome.audio, capabilitiesOf(world.biome).audio.ambience);
    world.particles.setPixelRatio(this.renderer.getPixelRatio(), innerHeight);
    // warm up shaders to avoid first-frame hitches
    this.placeMenuSkier();
    const r0 = world.mountain.routeX(0);
    this.camera.position.set(r0 + 20, world.mountain.heightAt(r0, 0) + 10, -30);
    this.camera.lookAt(r0, world.mountain.heightAt(r0, 0), 40);
    // warm up every shader permutation (including shadow passes) to avoid hitches at first sight
    this.yeti.setVisible(true);
    world.showAllForWarmup();
    if (world.resort) world.resort.group.visible = true;
    this.renderer.compile(world.scene, this.camera);
    this.renderer.shadowMap.needsUpdate = true;
    this.renderer.render(world.scene, this.camera);
    // (round 7, W-105) a program's key includes the count of local lights in view: the warm-up above sees
    // the lodge's or the rescue station's lamps, open slopes see none, so every material linked a second
    // program in play (7 links in the first 1.5 km). Compile the no-local-lights variant too.
    warmupWithoutLocalLights(this.renderer, world.scene, this.camera, [rim], () => {
      this.renderer.shadowMap.needsUpdate = true;
      this.renderer.render(world.scene, this.camera);
    });
    this.yeti.setVisible(false);
    this.loadingBar.style.width = '100%';
    console.info(`[skifree] ${world.id} built in ${(performance.now() - t0).toFixed(0)} ms (${q}); obstacles loaded: ${world.obstacles.obstacleCount}`);
    this.loadingEl.classList.add('hidden');
  }

  private placeMenuSkier() {
    if (!this.world || !this.skier) return;
    const x = this.world.mountain.routeX(1);
    this.skier.root.position.set(x, this.world.mountain.heightAt(x, 1), 1);
    this.skier.root.rotation.set(0, 0, 0);
    this.skier.setVisible(true);
    this.skier.setPoleVisible(1, true);
  }

  // --- progression ---------------------------------------------------------------
  private initProgress() {
    const kv = browserStorage();
    const loaded = loadProgress(kv);
    const store = loaded.readOnly ? null : { write: (sv: typeof loaded.save) => void writeProgress(kv, sv) };
    this.progressNote = loaded.readOnly ? 'saved by a newer version: read-only here' : this.debugHarness ? 'test mode (?debug): progress is not saved' : null;
    // goals already met by stored statistics (achievements added in an update) are earned now,
    // and rewards of earned achievements are owned (rewards added in an update)
    const sv = loaded.save;
    const now = Date.now();
    const changed = reconcileProgress(sv.stats, sv.achievements, now).length + reconcileOwnership(sv.cosmetics, Object.keys(sv.achievements), now).length;
    if (changed && store && !this.debugHarness) store.write(sv);
    this.progress = new ProgressTracker(sv, store, undefined, undefined, (w, earned, t) => void grantRewards(w.cosmetics, earned, t));
    this.toast = new AchievementToast(this.ui);
    this.progress.onUnlock = (def, persisted) => {
      const reward = def.reward ? getCosmetic(def.reward) : undefined;
      const sub = !persisted ? 'Test run: not saved' : reward ? `New ${COSMETIC_CATEGORY_LABEL[reward.category].toLowerCase()}: ${reward.name} (Locker)` : null;
      this.toast.show(def.name, def.icon, sub);
    };
  }

  /** Apply the equipped cosmetics to the skier model (visual only). */
  private applyCosmetics() {
    this.skier?.setJacketColor(skierLook(this.progress.saved.cosmetics).jacketColor);
  }

  private lockerScreen(): Screen {
    const st = this.progress.saved.cosmetics;
    const items = lockerItems(st, 'jacket');
    const owned = items.filter((i) => i.owned);
    const locked = items.filter((i) => !i.owned);
    const worn = resolveLoadout(st).jacket!;
    const lockedHtml = locked.length
      ? `<h3>Locked</h3>${locked.map((i) => `<p class="menu-note locker-locked"><b>${i.def.name}</b> — earn <i>${i.unlockedBy?.name ?? 'a future achievement'}</i></p>`).join('')}`
      : '<p class="menu-note">Every jacket unlocked.</p>';
    return {
      id: 'locker',
      title: 'LOCKER',
      subtitle: 'Cosmetic only: nothing here changes how the skier handles.',
      // no backdrop blur: the menu skier on the right shows the jacket live
      cls: 'locker',
      onBack: () => this.menu.pop(),
      items: [
        {
          kind: 'select',
          label: 'Jacket',
          note: worn.description,
          options: owned.map((i) => ({ value: i.def.id, label: i.def.name })),
          get: () => resolveLoadout(this.progress.saved.cosmetics).jacket!.id,
          set: (v) => {
            this.progress.updateSaved((s) => void equip(s.cosmetics, v));
            this.applyCosmetics();
            this.menu.replace(this.lockerScreen());
          },
        },
        { kind: 'info', html: lockedHtml },
        { kind: 'info', html: '<p class="menu-note">More gear (helmets, goggles, skis, outfits, Yeti cosmetics, victory poses) will come as rewards for mastering the new locations and Daily runs.</p>' },
        { kind: 'button', label: 'Back', action: () => this.menu.pop() },
      ],
    };
  }

  /** Start evaluating achievements for the session's events (persist policy: a real, unassisted run). */
  /** (round 9) the preview's build badge: small, steady, never over the HUD's readouts, no pointer events */
  private installBuildBadge() {
    const badge = document.createElement('div');
    badge.className = 'build-badge';
    badge.textContent = buildLabel();
    if (BUILD_INFO) badge.title = `commit ${BUILD_INFO.gitHead}\nsources ${BUILD_INFO.srcHash}\nbuilt ${BUILD_INFO.builtAt}`;
    document.body.appendChild(badge);
  }

  /** the playtest log's visible tag and the facilitator's download (Ctrl+Shift+L) */
  private installPlaytest() {
    const log = this.playtest!;
    void fetch('build-info.json').then((r) => (r.ok ? r.json() : null)).then((b) => b && Object.assign(log.build, b)).catch(() => undefined);
    const tag = document.createElement('div');
    tag.className = 'playtest-tag';
    tag.textContent = 'Playtest log on';
    document.body.appendChild(tag);
    addEventListener('keydown', (e) => {
      if (!(e.ctrlKey && e.shiftKey && e.code === 'KeyL')) return;
      e.preventDefault();
      const url = URL.createObjectURL(new Blob([JSON.stringify(log.toJSON())], { type: 'application/json' }));
      const a = document.createElement('a');
      a.href = url;
      a.download = `playtest_${new Date().toISOString().replace(/[:.]/g, '-')}.json`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    });
  }

  private trackSession(s: GameSession) {
    this.untrackSession();
    this.detachProgress = this.progress.attach(s.events, () => !this.debugHarness && !s.debugUsed);
    if (this.playtest && this.world) {
      this.detachPlaytest = this.playtest.attach(s.events);
      this.playtest.runStarted(this.world.id, this.settings as unknown as Record<string, unknown>, this.debugHarness);
    }
  }

  private untrackSession() {
    this.detachProgress?.();
    this.detachProgress = null;
    this.detachPlaytest?.();
    this.detachPlaytest = null;
  }

  private achievementsScreen(): Screen {
    const views = viewAchievements(this.progress.saved.stats, this.progress.saved.achievements, this.progress.defs);
    return {
      id: 'achievements',
      title: 'ACHIEVEMENTS',
      subtitle: achievementsSummary(views, this.progressNote),
      cls: 'wide achievements',
      onBack: () => this.menu.pop(),
      items: [
        { kind: 'info', html: achievementsGrid(views, (id) => getCosmetic(id)?.name ?? null) },
        { kind: 'button', label: 'Locker', hint: 'cosmetic jackets', action: () => this.menu.push(this.lockerScreen()) },
        { kind: 'button', label: 'Back', action: () => this.menu.pop() },
      ],
    };
  }

  // --- screens -------------------------------------------------------------------
  toMenu() {
    this.session?.dispose();
    this.session = null;
    this.untrackSession();
    this.mode = 'menu';
    this.hud.show(false);
    this.placeMenuSkier();
    this.yeti?.setVisible(false);
    this.world?.resetTrophy();
    this.audio.setMusicMode('menu');
    this.audio.setPaused(false);
    this.input.captureKeys = true;
    this.menu.open(this.mainScreen());
  }

  private codeDraft = '';
  private menuDay = '';
  private codeError: string | null = null;

  private mainScreen(): Screen {
    const st = this.settings;
    const c = this.currentCourse();
    const r = this.records;
    const today = utcDate();
    const changed = () => {
      this.saveAll();
      this.menu.replace(this.mainScreen());
    };
    const items: MenuItem[] = [
      {
        kind: 'button',
        label: 'Start',
        hint: `${c.mode === 'daily' ? 'Daily' : c.mode === 'custom' ? 'Custom' : 'Classic'} · ${LENGTH_INFO[c.length].label}${c.difficulty !== 'normal' ? ` · ${DIFFICULTY[c.difficulty].label}` : ''}${listBiomes().length > 1 ? ` · ${getBiome(c.biome).name}` : ''}`,
        primary: true,
        action: () => void this.startRun(false),
      },
      {
        kind: 'select',
        label: 'Mountain',
        options: [
          { value: 'classic', label: 'The Last Descent' },
          { value: 'daily', label: 'Daily Mountain' },
          { value: 'custom', label: 'Custom seed' },
        ],
        get: () => st.course,
        set: (v) => {
          st.course = v as CourseMode;
          changed();
        },
      },
      // Location (biome): only shown once there is more than one to choose from, so the
      // single-biome menu keeps its no-scroll layout
      ...(listBiomes().length > 1
        ? [
            {
              kind: 'select' as const,
              label: 'Location',
              note: locationNoteHtml(getBiome(c.biome)),
              options: listBiomes().map((b) => ({ value: b.id, label: locationOptionLabel(b) })),
              get: () => c.biome,
              set: (v: string) => {
                st.biome = v;
                changed();
              },
            },
          ]
        : []),
      {
        kind: 'select',
        label: 'Length',
        options: LENGTH_MODES.map((l) => ({ value: l, label: LENGTH_INFO[l].label })),
        get: () => st.courseLength,
        set: (v) => {
          st.courseLength = v as LengthMode;
          changed();
        },
      },
    ];
    items.push({
      kind: 'select',
      // (round 6, owner ruling 1) "Difficulty", with what it changes here (not "Yeti": on some mountains
      // the pursuit pace barely differs, and the difference is the weather)
      label: 'Difficulty',
      note: difficultySummary(st.difficulty, st.biome ?? DEFAULT_BIOME),
      options: (Object.keys(DIFFICULTY) as Difficulty[]).map((d) => ({ value: d, label: DIFFICULTY[d].label })),
      get: () => st.difficulty,
      set: (v) => {
        st.difficulty = v as Difficulty;
        changed();
      },
    });
    if (st.course === 'daily') {
      const days = Array.from({ length: 14 }, (_, i) => addDays(today, -i));
      const hrs = Math.floor(msUntilRollover() / 3600000);
      items.push({
        kind: 'select',
        label: 'Day (UTC)',
        note: `new mountain in ${hrs} h · rolls over 00:00 UTC`,
        options: days.map((d, i) => ({ value: d, label: i === 0 ? `Today · ${d}` : d })),
        get: () => c.date ?? today,
        set: (v) => {
          st.dailyDate = v === today ? null : v;
          changed();
        },
      });
    } else if (st.course === 'custom') {
      items.push({
        kind: 'text',
        label: 'Seed',
        note: 'any word or number',
        placeholder: 'POWDER',
        maxLength: 24,
        get: () => st.customSeed,
        set: (v) => {
          st.customSeed = v.toUpperCase().slice(0, 24);
          changed();
        },
      });
    }
    const best = r.runs ? `Best ${r.bestScore.toLocaleString('en-US')} pts${r.bestTime !== null ? ` · ${fmtTime(r.bestTime)}` : ''} · ${fmtDistance(r.bestDistance)} · ${r.runs} run${r.runs === 1 ? '' : 's'}` : 'No runs on this course yet';
    items.push(
      { kind: 'info', html: `<div class="course-card"><span>Course code <span class="code">${courseId(c)}</span></span><span>seed ${c.seed}</span><span class="rec">${best} <i>(this device only)</i></span>${this.codeError ? `<span class="rec err">${this.codeError}</span>` : ''}</div>` },
      {
        kind: 'text',
        label: 'Enter a course code',
        note: 'play a code a friend shared',
        placeholder: `DAILY-${today}-STD`,
        maxLength: 32,
        get: () => this.codeDraft,
        set: (v) => {
          const parsed = parseCourseId(v);
          if (!parsed) {
            // keep what was typed and say why, right next to the field (E1)
            this.codeDraft = v.slice(0, 32);
            const esc = this.codeDraft.replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[ch]!);
            this.codeError = `“${esc}” is not a course code (or that day hasn't happened yet). Codes look like ${exampleCodes(today)}.`;
            changed();
            return false;
          }
          this.codeDraft = '';
          this.codeError = null;
          st.course = parsed.mode;
          st.courseLength = parsed.length;
          st.difficulty = parsed.difficulty;
          st.biome = parsed.biome;
          if (parsed.mode === 'daily') st.dailyDate = parsed.date === today ? null : parsed.date;
          if (parsed.mode === 'custom' && parsed.customText) st.customSeed = parsed.customText;
          changed();
        },
      },
      { kind: 'button', label: 'Achievements', hint: `${Object.keys(this.progress.saved.achievements).filter((id) => this.progress.defs.some((d) => d.id === id)).length} / ${this.progress.defs.length}`, action: () => this.menu.push(this.achievementsScreen()) },
      { kind: 'button', label: 'Controls', action: () => this.menu.push(this.controlsScreen()) },
      { kind: 'button', label: 'Settings', action: () => this.menu.push(this.settingsScreen()) },
      // Credits & Licences moved to the bottom of Settings: the Achievements row takes its place so
      // the main menu keeps its height budget for 1366x768 (pass 4)
    );
    return {
      id: 'main',
      cls: 'main',
      title: 'SKIFREE',
      hero: { title: 'SKIFREE', tagline: 'THE LAST DESCENT' },
      items,
    };
  }

  async startRun(retry: boolean, sameCourse = retry) {
    // a stale, unconfirmed code (and its error) doesn't survive into the next menu visit (E13)
    this.codeDraft = '';
    this.codeError = null;
    void this.audio.unlock().then(() => this.applyVolumes());
    // a retry replays exactly the same course, even if the Daily day rolled over meanwhile (B8)
    const course = sameCourse && this.world ? this.world.course : this.currentCourse();
    const q = this.pendingQuality ?? this.settings.quality;
    if (q !== this.world?.quality || courseId(course) !== this.world?.id) {
      this.menu.close();
      await this.buildWorld(q, course);
      this.applyPixelRatio();
    }
    this.pendingQuality = null;
    if (!this.world || !this.skier || !this.yeti) return;
    this.session?.dispose();
    this.menu.close();
    this.input.clearHeld();
    this.audio.setPaused(false);
    this.hud.show(true);
    this.session = new GameSession(this.world, this.skier, this.yeti, this.audio, this.hud, this.settings, this.camera, {
      onResults: (stats, won) => this.showResults(stats, won),
      onPauseRequest: () => this.pause(),
    }, { skipIntro: retry });
    this.trackSession(this.session);
    // compile what the session brings (Hard: the snowball glint sprite) now, not at the first throw
    for (const o of this.session.warmupObjects) this.renderer.compile(o, this.camera, this.world.scene);
    // (round 4, owner's decision B) each location keeps its own cave-cinematic history: the first
    // complete viewing in this location can only be paused, never skipped, whatever was seen elsewhere
    const biome = this.world.course.biome;
    this.session.recordsSeenCave = caveSeen(this.book, biome);
    this.session.onCaveSeen = () => {
      if (caveSeen(this.book, biome)) return;
      markCaveSeen(this.book, biome);
      saveRecordBook(this.book);
    };
    // the controls are taught once: after a run that showed the tutorial (or once every lesson is
    // done) it is switched off; Settings → Tutorial prompts turns it back on for another pass
    this.session.onTutorialDone = () => this.retireTutorial();
    // (W-088) the player can turn vibration off (Settings → Controller vibration)
    this.session.rumble = (a, b, ms) => {
      if (this.settings.vibration) this.input.rumble(a, b, ms);
    };
    // the one-time pole push hint is remembered (no tutorial reset; Settings → Control hints)
    this.session.onPoleHint = () => saveSettings(this.settings);
    this.mode = 'playing';
  }

  private retireTutorial() {
    if (!this.settings.showTutorial) return;
    this.settings.showTutorial = false;
    saveSettings(this.settings);
  }

  pause() {
    if (this.mode !== 'playing' || !this.session) return;
    if (this.session.isCinematic() && this.session.run.phase !== 'caveCinematic' && !this.session.inIntro) return;
    this.mode = 'paused';
    this.session.paused = true;
    this.audio.setPaused(true);
    const resume = () => {
      this.menu.close();
      this.mode = 'playing';
      if (this.session) this.session.paused = false;
      this.audio.setPaused(false);
      this.input.clearHeld();
    };
    const s = this.session;
    const retire: MenuItem[] = s.endless
      ? [{ kind: 'button', label: 'Retire & bank', hint: `${s.banked.toLocaleString('en-US')} pts`, action: () => {
          // two-step: the first press asks for confirmation (E9)
          const it = this.menu.current?.items.find((x) => x.kind === 'button' && x.label.startsWith('Retire'));
          if (it && it.kind === 'button' && it.label === 'Retire & bank') {
            it.label = 'Retire — press again to confirm';
            this.menu.refresh();
            return;
          }
          this.menu.close();
          this.mode = 'playing';
          s.paused = false;
          this.audio.setPaused(false);
          s.retire();
        } }]
      : [];
    this.menu.open({
      id: 'pause',
      cls: 'pause',
      title: 'PAUSED',
      subtitle: `${courseLabel(this.world!.course)} · <span class="code">${this.world!.id}</span>`,
      onBack: resume,
      items: [
        { kind: 'button', label: 'Resume', primary: true, action: resume },
        ...retire,
        { kind: 'button', label: 'Restart Run', action: () => void this.startRun(true) },
        { kind: 'button', label: 'Controls', action: () => this.menu.push(this.controlsScreen()) },
        { kind: 'button', label: 'Settings', action: () => this.menu.push(this.settingsScreen()) },
        { kind: 'button', label: 'Exit to Menu', action: () => this.toMenu() },
      ],
    });
  }

  private showResults(stats: RunStats, won: boolean) {
    if (this.session?.tutorialShown) this.retireTutorial();
    const id = stats.courseId ?? courseId(this.currentCourse());
    const { records, newBest } = applyRun(recordsFor(this.book, id), stats);
    this.book.courses[id] = records;
    saveRecordBook(this.book);
    const endless = !!this.session?.endless;
    this.mode = 'results';
    const nb = (k: string) => (newBest.includes(k) ? ' <em>NEW BEST</em>' : '');
    const row = (k: string, v: string) => `<div class="stat"><span>${k}</span><b>${v}</b></div>`;
    const html = `<div class="stats">
      ${row('Course', `${courseLabel(this.world!.course)}`)}
      ${row('Course code', `<span class="code">${id}</span> · seed ${stats.seed ?? this.world!.seed}`)}
      ${row('Result', won ? `Reached the ${this.world!.finishDef.goal ?? 'resort'}` : stats.banked ? `Retired at refuge ${stats.checkpoints}` : endless ? `Caught after ${stats.checkpoints} refuge${stats.checkpoints === 1 ? '' : 's'}` : 'Caught by the Yeti')}
      ${row('Score', stats.score.toLocaleString('en-US') + nb('score'))}
      ${row('Time', fmtTime(stats.time) + (won ? nb('time') : ''))}
      ${row('Distance', fmtDistance(stats.distance) + nb('distance'))}
      ${row('Max speed', `${Math.round(stats.maxSpeed * 3.6)} km/h`)}
      ${row('Airtime', `${stats.airtime.toFixed(1)} s (longest ${stats.longestAir.toFixed(1)} s)`)}
      ${row('Major crashes', String(stats.crashes))}
      ${row('Survived the Yeti', `${stats.survival.toFixed(1)} s` + nb('survival'))}
      ${row('Personal best', `${records.bestScore.toLocaleString('en-US')} pts${records.bestTime !== null ? ' · ' + fmtTime(records.bestTime) : ''}`)}
    </div>`;
    this.menu.open({
      id: 'results',
      cls: won ? 'results win' : 'results lose',
      title: won ? 'YOU SURVIVED THE MOUNTAIN' : stats.banked ? 'RUN BANKED' : 'THE YETI WAS HUNGRY',
      items: [
        { kind: 'info', html },
        { kind: 'button', label: 'Retry', primary: true, action: () => void this.startRun(true) },
        { kind: 'button', label: 'Main Menu', action: () => this.toMenu() },
      ],
    });
  }

  private settingsScreen(): Screen {
    const s = this.settings;
    const pct = (v: number) => `${Math.round(v * 100)}%`;
    const changed = () => this.saveAll();
    const items: MenuItem[] = [
      { kind: 'info', html: '<h3>Graphics</h3>' },
      {
        kind: 'select',
        label: 'Quality preset',
        note: 'applies on next run',
        options: [
          { value: 'low', label: 'Low' },
          { value: 'medium', label: 'Medium' },
          { value: 'high', label: 'High' },
          { value: 'ultra', label: 'Ultra' },
        ],
        get: () => this.pendingQuality ?? s.quality,
        set: (v) => {
          s.quality = v as QualityPreset;
          this.pendingQuality = s.quality;
          changed();
        },
      },
      { kind: 'slider', label: 'Render scale', min: 0.5, max: 1, step: 0.05, get: () => s.renderScale, set: (v) => ((s.renderScale = v), this.applyPixelRatio(), changed()), fmt: pct },
      { kind: 'toggle', label: 'Show performance stats', get: () => s.showFps, set: (v) => ((s.showFps = v), changed()) },
      { kind: 'toggle', label: 'Rear-view glance in the chase', get: () => s.rearView, set: (v) => ((s.rearView = v), changed()) },
      { kind: 'info', html: '<h3>Audio</h3>' },
      { kind: 'slider', label: 'Master volume', min: 0, max: 1, step: 0.05, get: () => s.masterVolume, set: (v) => ((s.masterVolume = v), changed()), fmt: pct },
      { kind: 'slider', label: 'Music', min: 0, max: 1, step: 0.05, get: () => s.musicVolume, set: (v) => ((s.musicVolume = v), changed()), fmt: pct },
      { kind: 'slider', label: 'Effects', min: 0, max: 1, step: 0.05, get: () => s.sfxVolume, set: (v) => ((s.sfxVolume = v), changed()), fmt: pct },
      { kind: 'info', html: '<h3>Camera & accessibility</h3>' },
      { kind: 'slider', label: 'Camera shake', min: 0, max: 1, step: 0.1, get: () => s.cameraShake, set: (v) => ((s.cameraShake = v), changed()), fmt: pct },
      { kind: 'toggle', label: 'Reduce camera motion', note: 'No shake; cinematics cut between held views', get: () => s.reduceCameraMotion, set: (v) => ((s.reduceCameraMotion = v), changed()) },
      { kind: 'toggle', label: 'Reduce flashes & pulsing', get: () => s.reduceFlashes, set: (v) => ((s.reduceFlashes = v), changed()) },
      { kind: 'toggle', label: 'Controller vibration', get: () => s.vibration, set: (v) => ((s.vibration = v), changed()) },
      // (W-049) presentation only: hazards, physics and every warning are unchanged
      { kind: 'toggle', label: 'Reduce weather effects', get: () => s.reduceWeather, set: (v) => ((s.reduceWeather = v), changed()) },
      { kind: 'slider', label: 'Interface text size', min: 0.85, max: 1.5, step: 0.05, get: () => s.uiScale, set: (v) => ((s.uiScale = v), changed()), fmt: pct },
      { kind: 'toggle', label: 'Sound captions', get: () => s.captions, set: (v) => ((s.captions = v), changed()) },
      { kind: 'toggle', label: 'Tutorial prompts', get: () => s.showTutorial, set: (v) => ((s.showTutorial = v), changed()) },
      { kind: 'toggle', label: 'Control hints', get: () => s.controlHints, set: (v) => ((s.controlHints = v), changed()) },
      { kind: 'button', label: 'Credits & Licences', action: () => this.menu.push(this.creditsScreen()) },
      { kind: 'button', label: 'Reset settings to defaults', action: () => {
        const keepQ = s.quality;
        Object.assign(s, loadSettings({ getItem: () => null, setItem: () => {} }));
        s.quality = keepQ;
        changed();
        this.applyPixelRatio();
        this.menu.refresh();
      } },
      { kind: 'button', label: 'Back', action: () => this.menu.pop() },
    ];
    return { id: 'settings', title: 'SETTINGS', items, onBack: () => this.menu.pop(), cls: 'wide' };
  }

  private controlsScreen(): Screen {
    const s = this.settings;
    const changed = () => this.saveAll();
    const actions: Action[] = ['left', 'right', 'tuck', 'brake', 'drift', 'pop', 'recover', 'lookback', 'pause'];
    const bindRows: MenuItem[] = actions.map((a) => ({
      kind: 'bind',
      label: ACTION_LABELS[a],
      get: () => s.bindings[a].map(keyName).join(' / '),
      listen: (done) => {
        const timer = setTimeout(() => {
          this.input.listenNextKey = null;
          done();
        }, 6000);
        this.menu.onCancelListen = () => {
          clearTimeout(timer);
          this.input.listenNextKey = null;
        };
        this.input.listenNextKey = (code) => {
          clearTimeout(timer);
          if (code !== 'Escape') {
            if (!rebindKey(s.bindings, a, code, actions)) {
              done();
              return;
            }
            changed();
          }
          done();
        };
      },
    }));
    const tester: MenuItem = {
      kind: 'custom',
      render: (el) => {
        el.innerHTML = '<div class="pad-test"><div class="pad-name">No controller detected — press any button on your controller</div><div class="axes"></div><div class="btns"></div></div>';
      },
      update: (el) => {
        const snap = this.input.padSnapshot();
        const name = el.querySelector('.pad-name') as HTMLElement;
        const axes = el.querySelector('.axes') as HTMLElement;
        const btns = el.querySelector('.btns') as HTMLElement;
        if (!snap) {
          name.textContent = 'No controller detected — connect one and press any button';
          axes.innerHTML = '';
          btns.innerHTML = '';
          return;
        }
        name.textContent = `${this.input.activeDevice === 'playstation' ? 'PlayStation' : this.input.activeDevice === 'xbox' ? 'Xbox' : 'Controller'}: ${snap.id.slice(0, 60)}`;
        axes.innerHTML = snap.axes.slice(0, 4).map((v, i) => `<span class="axis"><i style="left:${((v + 1) * 50).toFixed(0)}%"></i><b>${['LX', 'LY', 'RX', 'RY'][i]}</b></span>`).join('');
        btns.innerHTML = snap.buttons.slice(0, 16).map((v, i) => `<span class="b ${v > 0.1 ? 'on' : ''}" style="--v:${v.toFixed(2)}">${i}</span>`).join('');
      },
    };
    const items: MenuItem[] = [
      { kind: 'info', html: `<div class="controls-grid">
        <div><h3>Keyboard</h3>
        <p><kbd>A</kbd>/<kbd>←</kbd> <kbd>D</kbd>/<kbd>→</kbd> steer · <kbd>W</kbd>/<kbd>↑</kbd> french fry (tuck) · <kbd>S</kbd>/<kbd>↓</kbd> pizza (brake)</p>
        <p><kbd>Shift</kbd> drift · <kbd>Space</kbd> hold &amp; release to pop · <kbd>${s.bindings.recover[0] ? keyName(s.bindings.recover[0]) : '—'}</kbd> recover — when upright and slow, hold it to push with your poles · <kbd>C</kbd> look back · <kbd>Esc</kbd> pause · mouse drag: look around</p></div>
        <div><h3>Controller</h3>
        <p>Left stick steer · Right stick camera · <kbd>RT</kbd>/<kbd>R2</kbd> tuck · <kbd>LT</kbd>/<kbd>L2</kbd> brake (analog)</p>
        <p><kbd>RB</kbd>/<kbd>R1</kbd> drift · <kbd>A</kbd>/<kbd>✕</kbd> pop · <kbd>Y</kbd>/<kbd>△</kbd> recover / pole push · <kbd>B</kbd>/<kbd>○</kbd> look back · <kbd>Start</kbd>/<kbd>Options</kbd> pause</p></div>
      </div>` },
      { kind: 'info', html: '<h3>Remap keyboard</h3><p class="menu-note">Select an action and press the new key (Esc / controller B cancels). Controller buttons use the standard layout above.</p>' },
      ...bindRows,
      { kind: 'button', label: 'Restore default keys', action: () => ((s.bindings = structuredClone(DEFAULT_BINDINGS)), changed(), this.menu.refresh()) },
      { kind: 'info', html: '<h3>Controller & steering</h3>' },
      { kind: 'slider', label: 'Stick dead zone', min: 0.02, max: 0.4, step: 0.01, get: () => s.deadzone, set: (v) => ((s.deadzone = v), changed()), fmt: (v) => v.toFixed(2) },
      { kind: 'slider', label: 'Steering sensitivity', min: 0.5, max: 1.6, step: 0.05, get: () => s.steerSensitivity, set: (v) => ((s.steerSensitivity = v), changed()), fmt: (v) => `${v.toFixed(2)}×` },
      { kind: 'slider', label: 'Camera sensitivity', min: 0.3, max: 2, step: 0.1, get: () => s.cameraSensitivity, set: (v) => ((s.cameraSensitivity = v), changed()), fmt: (v) => `${v.toFixed(1)}×` },
      { kind: 'toggle', label: 'Invert camera X', get: () => s.invertCameraX, set: (v) => ((s.invertCameraX = v), changed()) },
      { kind: 'toggle', label: 'Invert camera Y', get: () => s.invertCameraY, set: (v) => ((s.invertCameraY = v), changed()) },
      tester,
      { kind: 'button', label: 'Back', action: () => this.menu.pop() },
    ];
    return { id: 'controls', title: 'CONTROLS', items, onBack: () => this.menu.pop(), cls: 'wide' };
  }

  private creditsScreen(): Screen {
    return {
      id: 'credits',
      title: 'CREDITS',
      cls: 'wide',
      onBack: () => this.menu.pop(),
      items: [
        { kind: 'info', html: `<p>An original reimagining inspired by the 1991 game <i>SkiFree</i> by Chris Pirih. No assets from the original are used.</p>
        <p>Everything you see and hear — the mountain, skier, Yeti, resort, guests, music and sound — is generated procedurally at runtime in code written for this project.</p>
        <p>Built with <b>three.js</b> (MIT) and <b>Vite</b> (MIT). See <code>docs/ASSETS_AND_LICENSES.md</code>.</p>` },
        { kind: 'button', label: 'Back', action: () => this.menu.pop() },
      ],
    };
  }

  // --- loop ----------------------------------------------------------------------
  private loop = () => {
    requestAnimationFrame(this.loop);
    if (this.contextLost) return;
    const now = performance.now();
    const dt = Math.min(0.1, (now - this.last) / 1000);
    this.last = now;
    this.input.poll();
    this.updateAudioHint();
    try {
      this.frame(dt);
      this.errorStreak = 0;
      if (this.playtest) {
        const d = this.mode === 'playing' ? this.session?.debugState() : null;
        this.playtest.tick(dt, d ? { phase: d.phase, z: d.z, speed: d.speed, yetiDistance: d.yetiDistance, crashes: d.crashes, ...this.session!.playtestFields() } : null);
      }
    } catch (err) {
      this.errorStreak++;
      if (this.errorStreak <= 3) console.error(err);
      if (this.errorStreak === 60) this.showFatal(`Something went wrong and the game stopped responding (${String(err)}). Reload the page to continue.`);
    }
    this.trackPerf(dt, performance.now() - now);
  };

  private frame(dt: number) {
    const w = this.world;
    if (!w) return;
    if (this.mode === 'menu' || this.mode === 'loading') {
      this.menuTime += dt;
      // the Daily card/date must not go stale across 00:00 UTC while the menu is open (B8)
      const day = utcDate();
      if (day !== this.menuDay) {
        if (this.menuDay && this.mode === 'menu' && this.menu.current?.id === 'main') this.menu.replace(this.mainScreen());
        this.menuDay = day;
      }
      this.menu.update(this.input.menu(dt));
      // living mountain: slow crane around the summit
      const cx = w.mountain.routeX(0);
      const cy = w.mountain.heightAt(cx, 0);
      const a = this.menuTime * 0.04 + 2.4;
      this.camera.position.set(cx + Math.sin(a) * 26, cy + 6 + Math.sin(this.menuTime * 0.1) * 1.5, Math.cos(a) * 26 + 4);
      // the crane swings over the rising valley sides: never let it sink into the hillside
      const gy = w.mountain.heightAt(this.camera.position.x, this.camera.position.z);
      this.camera.position.y = Math.max(this.camera.position.y, gy + 3.5);
      this.camera.lookAt(cx + 4, cy + 1.5, 60);
      this.camera.fov = 55;
      if (w.scenery?.menuCamera?.(this.menuTime, this.menuCam)) {
        this.camera.position.copy(this.menuCam.pos);
        this.camera.lookAt(this.menuCam.look);
        this.camera.fov = this.menuCam.fov;
      }
      this.camera.updateProjectionMatrix();
      this.skier?.update(dt, { steer: 0, lean: 0, tuck: 0, pizza: 0.25, drift: 0, driftAngle: 0, crouch: 0, airborne: false, airTime: 0, landImpact: 0, crashed: false, crashTime: 0, recover: 0, speed: 0, lookBack: 0, celebrate: 0, wobble: 0, time: this.menuTime });
      w.update(dt, this.menuTime, this.skier?.root.position ?? this.camera.position, this.camera.position, 4);
      // the resort is 3 km away from the menu view: don't animate it
      this.audio.update(dt, { listenerPos: this.camera.position, listenerForward: new THREE.Vector3(0, 0, 1), speed: 0, grounded: true, edgeLoad: 0, brake: 0, drifting: false, surface: 'snow', crashed: false, yetiPos: null, yetiDistance: null, yetiRunning: false, chaseIntensity: 0, crowdLevel: 0, eerie: 0 });
    } else if (this.session && this.hold) {
      // debug: simulation held (captures)
    } else if (this.session) {
      if (this.mode === 'paused' || this.mode === 'results') this.menu.update(this.input.menu(dt));
      if (this.mode === 'results') {
        // keep the ending alive behind the results panel (without consuming menu input)
        this.session.frame(dt, NEUTRAL_INPUT, this.input.activeDevice);
      } else if (this.mode === 'playing') this.session.frame(dt, this.input.gameplay(dt), this.input.activeDevice);
      // only animate the resort (guests, steam, flames) when the camera is anywhere near it
      if (w.resort && Math.abs(this.camera.position.z - w.resort.finishZ) < 900) w.resort.update(dt, performance.now() / 1000, this.session.resortState);
    }
    if (this.freeCam) {
      this.camera.position.copy(this.freeCam.pos);
      this.camera.lookAt(this.freeCam.look);
      this.camera.fov = this.freeCam.fov;
      this.camera.updateProjectionMatrix();
    }
    if (this.yetiRim) {
      this.yetiRim.intensity = this.session && this.session.run.yetiReleased && this.yeti?.root.visible ? 6 : 0;
      if (this.yeti) followYetiRim(this.yetiRim, this.yeti.root);
    }
    if (this.mode === 'menu' || this.mode === 'loading') w.updateOrigin(this.camera.position);
    // the rear-view pose is computed in absolute coordinates BEFORE the origin shift, so both
    // cameras are shifted together with the scene (B2)
    const rear = this.prepareRearView();
    w.renderShifted([this.camera, this.rearCam], () => {
      // (round 8, review D7-4) renderer.info resets on every render(): each pass's draw calls and
      // triangles are kept, and in measurement mode (?debug, timePasses) each pass is timed to gl.finish()
      const gl = this.timePasses ? this.renderer.getContext() : null;
      gl?.finish();
      let t = performance.now();
      const tr = t;
      this.renderer.render(w.scene, this.camera);
      gl?.finish();
      const i = this.renderer.info.render;
      this.passStats.main = { calls: i.calls, triangles: i.triangles, ms: gl ? performance.now() - t : 0 };
      this.lastRenderMs = performance.now() - tr;
      if (rear) {
        t = performance.now();
        this.renderRearView(rear);
        gl?.finish();
        this.passStats.inset = { calls: i.calls, triangles: i.triangles, ms: gl ? performance.now() - t : 0 };
      } else this.passStats.inset = null;
    });
  }

  private menuCam = { pos: new THREE.Vector3(), look: new THREE.Vector3(), fov: 55 };
  private yetiRim: THREE.PointLight | null = null;
  /** (round 8, D7-4) the last frame's passes; timed only when the debug harness asks */
  private passStats: { main: PassStat; inset: PassStat | null } = { main: { calls: 0, triangles: 0, ms: 0 }, inset: null };
  private timePasses = false;
  private rearCam = new THREE.PerspectiveCamera(48, 2.4, 0.2, 2500);
  private rearPose = { pos: new THREE.Vector3(), look: new THREE.Vector3() };
  private rearFrame: HTMLDivElement | null = null;
  /** A small "glance back" window during the chase so the threat is visible, not just a HUD bar. */
  private prepareRearView(): { x: number; y: number; w: number; h: number } | null {
    const s = this.session;
    // (round 4, W-082) on Low the inset still shows the leap and the landing (2–3 s, a small viewport):
    // the chase's first beat had no image at all there; the player's own setting still turns it off
    const leap = s ? s.rearViewZoom() : 0;
    // (Round 5, W-082 / review F4-2: no inset on Low after the leap) on Low too, for the whole chase: the
    // telephoto inset (below) culls most of the scene, so it is cheap
    const k = s && this.mode === 'playing' && this.settings.rearView && !s.isCinematic() ? s.rearView(this.rearPose) : 0;
    if (!this.rearFrame) {
      this.rearFrame = document.createElement('div');
      this.rearFrame.className = 'rear-view';
      document.body.appendChild(this.rearFrame);
    }
    this.rearFrame.style.opacity = String(k);
    // (W-082) the leap's inset is there at once (no 0.3 s fade-in over the first beat)
    this.rearFrame.classList.toggle('snap', leap > 0);
    if (k <= 0.02 || !this.world) return null;
    const W = innerWidth;
    const H = innerHeight;
    // (round 4b, E r4: the window and its label scale with the UI, like the HUD around it)
    const ui = this.settings.uiScale * autoUiScale(W, H);
    const { x, top, w, h } = rearInsetRect(W, ui);
    this.rearFrame.style.cssText = `left:${x}px;top:${top}px;width:${w}px;height:${h}px;opacity:${k}`;
    this.rearCam.position.copy(this.rearPose.pos);
    this.rearCam.lookAt(this.rearPose.look);
    // (W-076 review F, F2) the leap and landing framed tight in the inset: 22° while he is in the air
    // and for a second after the landing, then the usual 48° (eased)
    const zoom = this.session?.rearViewZoom() ?? 0;
    // (Round 5, W-082 / review F4-2: the Yeti was ~15 px at 28 m, 3–4 px at 75 m) a telephoto glance: the
    // lens narrows with his distance so he fills about a third of the inset's height (12°–48°)
    const fov = Math.min(48 + (22 - 48) * zoom, rearInsetFov(this.rearPose.pos.distanceTo(this.rearPose.look)));
    // (round 6, W-103 / review E5-5) with "Reduce camera motion" the inset's lens does not zoom: it holds one
    // of a few fixed lenses and cuts to the next only when the Yeti's size has drifted well away from it
    this.rearCam.fov = this.settings.reduceCameraMotion ? heldInsetFov(this.rearFovHeld, fov) : fov;
    this.rearFovHeld = this.rearCam.fov;
    this.rearCam.aspect = w / h;
    this.rearCam.updateProjectionMatrix();
    this.rearCam.updateMatrixWorld();
    return { x, y: H - top - h, w, h };
  }

  private renderRearView(v: { x: number; y: number; w: number; h: number }) {
    if (!this.world) return;
    const { x, w, h } = v;
    const W = innerWidth;
    const H = innerHeight;
    const r = this.renderer;
    const auto = r.shadowMap.autoUpdate;
    r.shadowMap.autoUpdate = false; // reuse this frame's shadow map
    r.setScissorTest(true);
    r.setViewport(x, v.y, w, h);
    r.setScissor(x, v.y, w, h);
    r.autoClear = false;
    r.clearDepth();
    // (Round 5, W-082) the glance sees through the storm better than the eye: the inset's fog is lighter
    const fog = this.world.scene.fog as THREE.FogExp2 | null;
    const d0 = fog?.density ?? 0;
    const u0 = atmosphere.uFogExp.value;
    if (fog) fog.density = d0 * REAR_INSET_FOG;
    atmosphere.uFogExp.value = u0 * REAR_INSET_FOG;
    r.render(this.world.scene, this.rearCam);
    if (fog) fog.density = d0;
    atmosphere.uFogExp.value = u0;
    r.autoClear = true;
    r.setScissorTest(false);
    r.setViewport(0, 0, W, H);
    r.shadowMap.autoUpdate = auto;
  }

  private freeCam: { pos: THREE.Vector3; look: THREE.Vector3; fov: number } | null = null;
  private hold = false;

  private audioHint: HTMLDivElement | null = null;
  private updateAudioHint() {
    const need = !this.audio.ready && this.input.activeDevice !== 'keyboard';
    if (need && !this.audioHint) {
      this.audioHint = document.createElement('div');
      this.audioHint.className = 'audio-hint';
      this.audioHint.textContent = 'Press any key or click once to enable sound (browsers block audio until then).';
      this.ui.appendChild(this.audioHint);
    }
    this.audioHint?.classList.toggle('hidden', !need);
  }

  /**
   * (round 9, owner priority 6) every frame whose CPU time passes SLOW_FRAME_MS, with what it was spent
   * on (the session's profile and the render passes) and where the run was: phase, distance, the
   * course segment, the location, streaming backlog, cave slicing and new shader programs. The last 200
   * are kept; perf().slowFrames reads them.
   */
  private readonly slowFrames: Array<Record<string, number | string | null>> = [];
  private lastPrograms = 0;
  private logSlowFrame(frameMs: number) {
    const programs = this.renderer.info.programs?.length ?? 0;
    const newPrograms = programs - this.lastPrograms;
    this.lastPrograms = programs;
    if (frameMs < SLOW_FRAME_MS) return;
    const rec = this.frameContext(newPrograms);
    if (!rec) return;
    rec.ms = +frameMs.toFixed(1);
    this.slowFrames.push(rec);
    if (this.slowFrames.length > 200) this.slowFrames.shift();
  }

  /** what the last frame spent its CPU time on, and where the run was (null outside a run) */
  private frameContext(newPrograms: number | null = null): Record<string, number | string | null> | null {
    if (!this.session || !this.world) return null;
    const s = this.session;
    const w = this.world;
    const z = s.phys.s.pos.z;
    return {
      ms: null,
      phase: s.run.phase,
      km: +(z / 1000).toFixed(3),
      segment: w.mountain.profile.segmentAt(z) ?? null,
      biome: w.biome.id,
      physMs: +s.profile.physMs.toFixed(1),
      physSteps: s.profile.physSteps,
      worldMs: +s.profile.worldMs.toFixed(1),
      visualsMs: +s.profile.visualsMs.toFixed(1),
      cuesMs: +s.profile.cuesMs.toFixed(1),
      cineMs: +s.profile.cineMs.toFixed(1),
      renderMs: +this.lastRenderMs.toFixed(1),
      terrainPending: w.terrain.pending,
      caveSliceMs: +w.caveSliceLastMs.toFixed(1),
      newPrograms,
      particles: w.particles.aliveCount,
    };
  }
  private lastRenderMs = 0;

  private trackPerf(dt: number, frameMs: number) {
    this.logSlowFrame(frameMs);
    const p = this.perf;
    p.frames++;
    p.acc += dt;
    p.worst = Math.max(p.worst, dt * 1000);
    p.samples.push(dt * 1000);
    if (p.samples.length > 600) p.samples.shift();
    if (p.acc >= 0.5) {
      p.fps = p.frames / p.acc;
      p.frameMs = frameMs;
      if (this.settings.showFps) {
        const i = this.renderer.info;
        const mem = (performance as unknown as { memory?: { usedJSHeapSize: number } }).memory;
        this.hud.setFps(`${p.fps.toFixed(0)} fps · cpu ${frameMs.toFixed(1)} ms · worst ${p.worst.toFixed(0)} ms · ${i.render.calls} draws · ${(i.render.triangles / 1000).toFixed(0)}k tris · geo ${i.memory.geometries} · tex ${i.memory.textures}${mem ? ` · heap ${(mem.usedJSHeapSize / 1048576).toFixed(0)} MB` : ''}`);
      }
      p.frames = 0;
      p.acc = 0;
      p.worst = 0;
    }
  }

  private showFatal(msg: string) {
    const d = document.createElement('div');
    d.className = 'fatal';
    d.textContent = msg;
    this.ui.appendChild(d);
  }

  // --- debug harness (only with ?debug in the URL; never shown in the UI) ---------
  private installDebug() {
    let debugVeils: THREE.Object3D[] = [];
    const api = {
      state: () => ({ mode: this.mode, menu: this.menu.current?.id ?? null, session: this.session?.debugState() ?? null, records: this.records, course: this.world ? { id: this.world.id, label: courseLabel(this.world.course), seed: this.world.seed, finishZ: this.world.mountain.finishZ } : null }),
      /** select a course like the menu does (persists to settings), e.g. setCourse('daily','sprint',{date}) */
      setCourse: (mode: CourseMode, length: LengthMode, opts: { date?: string | null; custom?: string; difficulty?: Difficulty; biome?: string } = {}) => {
        this.settings.course = mode;
        this.settings.courseLength = length;
        if (opts.date !== undefined) this.settings.dailyDate = opts.date;
        if (opts.custom) this.settings.customSeed = opts.custom;
        if (opts.difficulty) this.settings.difficulty = opts.difficulty;
        if (opts.biome && hasBiome(opts.biome)) this.settings.biome = opts.biome;
        this.saveAll();
        if (this.mode === 'menu') this.menu.replace(this.mainScreen());
        return courseId(this.currentCourse());
      },
      currentCourse: () => ({ ...this.currentCourse(), id: courseId(this.currentCourse()) }),
      toChase: () => this.session?.debugToChase(),
      skipCave: () => this.session?.debugSkipCave(),
      heap: () => (performance as unknown as { memory?: { usedJSHeapSize: number } }).memory?.usedJSHeapSize ?? null,
      gc: () => (window as unknown as { gc?: () => void }).gc?.(),
      retire: () => this.session?.retire(),
      menuFocus: (label: string) => this.menu.focusLabel(label),
      menuFocusIndex: () => this.menu.focusIndex,
      perf: () => {
        const s = [...this.perf.samples].sort((a, b) => a - b);
        const i = this.renderer.info;
        return { slowFrames: [...this.slowFrames], fps: this.perf.fps, p50: s[Math.floor(s.length * 0.5)] ?? 0, p95: s[Math.floor(s.length * 0.95)] ?? 0, calls: this.passStats.main.calls + (this.passStats.inset?.calls ?? 0), triangles: this.passStats.main.triangles + (this.passStats.inset?.triangles ?? 0), passes: { main: { ...this.passStats.main }, inset: this.passStats.inset ? { ...this.passStats.inset } : null }, geometries: i.memory.geometries, textures: i.memory.textures, programs: i.programs?.length ?? 0, particles: this.world?.particles.aliveCount ?? 0, terrainPending: this.world?.terrain.pending ?? 0, caveSliceMaxMs: +(this.world?.caveSliceMaxMs ?? 0).toFixed(2), caveSlice: this.world ? { dressing: +this.world.caveSliceMax.dressing.toFixed(2), cave: +this.world.caveSliceMax.cave.toFixed(2) } : null };
      },
      /** (round 8, D7-4) time each render pass to gl.finish() (measurement only: it stalls the pipeline) */
      timePasses: (on: boolean) => {
        this.timePasses = on;
      },
      startRun: (skipIntro = true) => this.startRun(skipIntro, false),
      toMenu: () => this.toMenu(),
      /** (evidence captures) optional x and heading (rad, 0 = down the course +Z) */
      teleport: (z: number, speed = 18, x?: number, heading?: number) => this.session?.debugTeleport(z, speed, x, heading),
      /** (evidence captures) set the physics clock (s): the weather timeline jumps with it */
      setTime: (t: number) => this.session?.debugSetTime(t),
      /** (evidence captures) end a cinematic's weather hand-back now (World.finishWeatherBlend) */
      settleWeather: () => this.session?.world.finishWeatherBlend(),
      /** (evidence captures) the weather front at physics time t (Whiteout), or null */
      front: (t: number) => {
        const env = this.session?.world.environment;
        if (!env) return null;
        const f = env.caps.weather.front?.(t, env.seed);
        return f ? { ...f } : null;
      },
      toCave: () => {
        const e = this.session?.run.encounter;
        if (e) this.session?.debugTeleport(e.triggerZ - 12, 16);
      },
      advance: (sec: number) => this.session?.debugAdvance(sec),
      /** (tests) what the HUD tells the player about the weather: the pill and the caption on screen */
      weatherHud: () => ({ pill: this.hud.weatherPillText, caption: this.hud.captionText }),
      /** (captures/tests) buttons held while frames() steps the game, e.g. { recoverHeld: true } */
      holdInput: (inp: Partial<GameplayInput>) => {
        if (this.session) this.session.debugHeld = { ...inp };
      },
      /** (tests) wipe the skier out where they are */
      crash: () => this.session?.phys.forceCrash('debug'),
      autopilot: (style: AutopilotStyle | null) => {
        if (this.session) this.session.autopilot = style;
        if (style) this.playtest?.assisted(`autopilot:${style}`);
      },
      placeYeti: (gap: number) => this.session?.debugPlaceYeti(gap),
      /** set a location's cave-cinematic history in memory (default: the current course's location) */
      seenCave: (v: boolean, biome?: BiomeId) => {
        const b = biome ?? this.world?.course.biome ?? DEFAULT_BIOME;
        if (v) markCaveSeen(this.book, b);
        else delete this.book.seenCave[b];
        if (this.session && (!biome || biome === this.world?.course.biome)) this.session.recordsSeenCave = v;
      },
      /** (round 4) the per-location cave-cinematic history, in memory and as stored */
      caveHistory: () => ({ book: { ...this.book.seenCave }, legacy: this.book.seenCaveCinematic, stored: localStorage.getItem('skifree-tld.records.v2') }),
      pause: () => this.pause(),
      menuId: () => this.menu.current?.id ?? null,
      progress: () => ({ saved: structuredClone(this.progress.saved), persisting: this.progress.persisting, attached: this.progress.attached, toast: this.toast.text, jacket: this.skier?.jacketColor ?? null, events: this.session ? this.session.events.history.map((e) => e.type) : [] }),
      pressMenu: (label: string) => {
        const it = this.menu.current?.items.find((i) => i.kind === 'button' && i.label === label);
        if (it && it.kind === 'button') it.action();
        return !!it;
      },
      setInputPads: (fn: () => ReadonlyArray<unknown>) => {
        this.input.padSource = fn as never;
      },
      input: this.input,
      frames: (n: number, dt = 1 / 30) => this.session?.debugFrames(n, dt),
      /** (round 9, perf captures) the last frame's CPU breakdown and where the run was */
      frameContext: () => this.frameContext(),
      /**
       * (round 9, owner priority 6: the Low inset) what the rear-view camera sees, by scene group: visible
       * meshes whose bounds meet its frustum, their triangles (× instances) and distance band
       */
      insetBreakdown: () => {
        if (!this.world) return null;
        const cam = this.rearCam;
        cam.updateMatrixWorld();
        const fr = new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
        const groups: Record<string, { tris: number; meshes: number; far: number }> = {};
        const sph = new THREE.Sphere();
        const camPos = cam.getWorldPosition(new THREE.Vector3());
        const top = (o: THREE.Object3D) => {
          let t = o;
          while (t.parent && t.parent !== this.world!.scene) t = t.parent;
          return t.name || t.type;
        };
        this.world.scene.traverseVisible((o) => {
          const m = o as THREE.Mesh;
          if (!m.isMesh || !m.geometry) return;
          if (m.frustumCulled) {
            if (!m.geometry.boundingSphere) m.geometry.computeBoundingSphere();
            sph.copy(m.geometry.boundingSphere!).applyMatrix4(m.matrixWorld);
            if (!fr.intersectsSphere(sph)) return;
          }
          const g = m.geometry;
          const tris = (g.index ? g.index.count : (g.getAttribute('position')?.count ?? 0)) / 3;
          const inst = (m as unknown as THREE.InstancedMesh).isInstancedMesh ? (m as unknown as THREE.InstancedMesh).count : 1;
          const k = top(m);
          const e = (groups[k] ??= { tris: 0, meshes: 0, far: 0 });
          e.tris += tris * inst;
          e.meshes++;
          e.far = Math.max(e.far, Math.round(sph.center.distanceTo(camPos)));
        });
        return { far: cam.far, groups };
      },
      /**
       * (tests) step n frames at a fixed dt through the REAL input pipeline (keyboard, pads), as the
       * loop does when playing — with hold(true) the loop itself steps nothing, so the run is
       * deterministic while a real key press or pad button still goes through Input (round 3, the
       * cinematic-skip test). Stops when the game leaves 'playing' (a pause).
       */
      framesLive: (n: number, dt = 1 / 30) => {
        for (let i = 0; i < n && this.session && this.mode === 'playing'; i++) {
          this.input.poll();
          this.session.frame(dt, this.input.gameplay(dt), this.input.activeDevice);
        }
      },
      hold: (v: boolean) => {
        this.hold = v;
      },
      freeCam: (pos: number[] | null, look?: number[], fov = 50) => {
        this.freeCam = pos && look ? { pos: new THREE.Vector3(...pos), look: new THREE.Vector3(...look), fov } : null;
      },
      /** (diagnostics) hide/show scene objects by name; returns how many matched (kept hidden by a flag
       *  the game does not reset: hidden objects stay hidden until shown again) */
      /** (diagnostics, W-031) shared-atmosphere debug view: see atmosphere.uAtmDebug */
      atmoDebug: (mode: number) => {
        atmosphere.uAtmDebug.value = mode;
      },
      /** (diagnostics, W-031) set a scalar shared-atmosphere uniform (it is rewritten by the game's own updates) */
      atmoSet: (key: string, v: number) => {
        const u = (atmosphere as unknown as Record<string, { value: unknown }>)[key];
        if (u && typeof u.value === 'number') u.value = v;
        return u?.value;
      },
      /**
       * (diagnostics, W-031) the render transform as the next frame will use it: the camera in
       * simulation (absolute) coordinates, the render origin, the camera as the shader will see it
       * (absolute − origin), whether matrixWorld agrees with position/quaternion, the projection, the
       * fog uniforms, and named objects' world positions (absolute)
       */
      renderProbe: (names: string[] = []) => {
        const w = this.world;
        const c = this.camera;
        const o = w?.origin ?? new THREE.Vector3();
        c.updateMatrixWorld();
        const mp = new THREE.Vector3().setFromMatrixPosition(c.matrixWorld);
        const dir = c.getWorldDirection(new THREE.Vector3());
        const objs: Record<string, number[][]> = {};
        if (w)
          for (const n of names) {
            const list: number[][] = [];
            w.scene.traverse((ob) => {
              if (ob.name === n || (n.endsWith('*') && ob.name.startsWith(n.slice(0, -1)))) {
                const box = new THREE.Box3().setFromObject(ob);
                const ctr = box.isEmpty() ? ob.getWorldPosition(new THREE.Vector3()) : box.getCenter(new THREE.Vector3());
                list.push([...ctr.toArray(), ob.visible ? 1 : 0]);
              }
            });
            objs[n] = list.slice(0, 8);
          }
        const fog = w?.scene.fog as THREE.FogExp2 | null;
        // every visible transparent / non-depth-writing drawable, nearest first (what could veil the frame)
        const veils: { name: string; type: string; mat: string; parent: string; dist: number; size: number; opacity: number; renderOrder: number; ref?: THREE.Object3D }[] = [];
        if (w)
          w.scene.traverseVisible((ob) => {
            const m = (ob as THREE.Mesh).material as THREE.Material | THREE.Material[] | undefined;
            if (!m) return;
            const mats = Array.isArray(m) ? m : [m];
            if (!mats.some((x) => x.transparent || !x.depthWrite)) return;
            const box = new THREE.Box3().setFromObject(ob);
            if (box.isEmpty()) return;
            const sph = box.getBoundingSphere(new THREE.Sphere());
            veils.push({
              name: ob.name || '(unnamed)',
              type: ob.type,
              mat: mats.map((x) => x.type + (x.name ? ':' + x.name : '')).join('+'),
              parent: ob.parent?.name || ob.parent?.type || '',
              dist: Math.max(0, sph.center.distanceTo(c.position) - sph.radius),
              size: sph.radius,
              opacity: (mats[0] as THREE.MeshBasicMaterial).opacity ?? 1,
              renderOrder: ob.renderOrder,
              ref: ob,
            });
          });
        veils.sort((a, b) => a.dist - b.dist);
        debugVeils = veils.map((v) => v.ref!);
        return {
          snow: (w?.env as unknown as { debugSnow?: (c: THREE.Vector3) => unknown })?.debugSnow?.(c.position) ?? null,
          veils: veils.slice(0, 40).map(({ ref: _r, ...v }) => v),
          camAbs: c.position.toArray(),
          camMatrixPos: mp.toArray(),
          matrixAgrees: mp.distanceTo(c.position) < 1e-3,
          camRender: c.position.clone().sub(o).toArray(),
          origin: o.toArray(),
          dir: dir.toArray(),
          near: c.near,
          far: c.far,
          fov: c.fov,
          parent: c.parent ? c.parent.name || c.parent.type : null,
          fogDensity: fog?.density ?? null,
          uFogExp: atmosphere.uFogExp.value,
          uFogLin: atmosphere.uFogLin.value,
          uFogFalloff: atmosphere.uFogFalloff.value,
          uFogColor: atmosphere.uFogColor.value.toArray(),
          uCloudK: atmosphere.uCloudK.value,
          uDriftK: atmosphere.uDriftK.value,
          objs,
        };
      },
      /** (diagnostics, W-031) disable frustum culling scene-wide (is something culled that should draw?) */
      noCull: () => {
        let n = 0;
        this.world?.scene.traverse((o) => {
          if (o.frustumCulled) {
            o.frustumCulled = false;
            n++;
          }
        });
        return n;
      },
      /** (diagnostics, W-031) terrain chunks: how many, how many visible, the nearest to a point */
      terrainProbe: (x: number, z: number) => {
        const out: { n: number; visible: number; nearest: number[][] } = { n: 0, visible: 0, nearest: [] };
        const list: number[][] = [];
        this.world?.scene.traverse((o) => {
          if (o.name !== 'terrain-chunk' && o.name !== 'terrain-far') return;
          out.n++;
          if (o.visible && o.parent?.visible !== false) out.visible++;
          const p = o.getWorldPosition(new THREE.Vector3());
          const g = (o as THREE.Mesh).geometry;
          g.computeBoundingSphere();
          list.push([Math.hypot(p.x + 32 - x, p.z + 32 - z), p.x, p.y, p.z, o.visible ? 1 : 0, o.name === 'terrain-far' ? 1 : 0, g.boundingSphere?.radius ?? -1, g.boundingSphere?.center.y ?? 0]);
        });
        list.sort((a, b) => a[0]! - b[0]!);
        out.nearest = list.slice(0, 6);
        return out;
      },
      /** (diagnostics, W-031) hide the i-th drawable of the last renderProbe's veil list */
      hideVeil: (i: number) => {
        const o = debugVeils[i];
        if (!o) return null;
        o.visible = false;
        o.userData.debugHidden = true;
        return `${o.type} ${(o as THREE.Mesh).material ? ((o as THREE.Mesh).material as THREE.Material).type : ''} parent=${o.parent?.name || o.parent?.type}`;
      },
      setVisible: (name: string, v: boolean) => {
        let n = 0;
        this.world?.scene.traverse((o) => {
          if (o.name === name) {
            o.visible = v;
            o.userData.debugHidden = !v;
            n++;
          }
        });
        return n;
      },
      breakdown: () => {
        const out: Record<string, { meshes: number; tris: number }> = {};
        const w = this.world;
        if (!w) return out;
        const groups: Record<string, THREE.Object3D> = { terrain: w.terrain.group, vegetation: w.vegetation.group, cave: w.cave.group, start: w.start.group, skier: this.skier!.root, yeti: this.yeti!.root };
        if (w.resort) groups['resort'] = w.resort.group;
        for (const [k, g] of Object.entries(groups)) {
          const r = { meshes: 0, tris: 0 };
          g.traverseVisible((o) => {
            const m = o as THREE.Mesh;
            if (!m.isMesh) return;
            const geo = m.geometry;
            const n = geo.index ? geo.index.count : (geo.getAttribute('position')?.count ?? 0);
            const inst = (m as unknown as THREE.InstancedMesh).isInstancedMesh ? (m as unknown as THREE.InstancedMesh).count : 1;
            r.meshes++;
            r.tris += (n / 3) * inst;
          });
          out[k] = r;
        }
        return out;
      },
      /** Independent grounding check: every sole probe vs the surface the Yeti stands on. */
      yetiGround: () => {
        const w = this.world;
        const y = this.yeti;
        if (!w || !y) return null;
        const inCave = this.session?.run.phase === 'caveCinematic';
        const floor = (x: number, z: number) => (inCave ? w.cave.floorHeightAt(x, z) : w.mountain.heightAt(x, z));
        const probes = Array.from({ length: 5 }, () => new THREE.Vector3());
        const out: Record<string, number> = {};
        for (const side of ['left', 'right'] as const) {
          y.getSoleProbes(side, probes);
          out[side] = Math.min(...probes.map((p) => p.y - floor(p.x, p.z)));
        }
        const r = y.root.position;
        const roof = inCave ? w.cave.clearanceAt(r.x, r.z) : Infinity;
        // hands: lowest knuckle/palm point vs the floor under it; head: distance below the roof
        const hp = new THREE.Vector3();
        y.getHandWorldPosition('left', hp);
        const handL = hp.y - floor(hp.x, hp.z);
        y.getHandWorldPosition('right', hp);
        const handR = hp.y - floor(hp.x, hp.z);
        y.getHeadWorldPosition(hp);
        const headRoof = inCave ? floor(hp.x, hp.z) + w.cave.clearanceAt(hp.x, hp.z) - hp.y : Infinity;
        const s = this.session;
        return { visible: y.root.visible, phase: s?.run.phase ?? null, mode: s?.yetiAnim.mode ?? null, t: s?.debugState().cinematicTime ?? -1, rootAboveFloor: r.y - floor(r.x, r.z), left: out['left']!, right: out['right']!, handL, handR, headBelowRoof: headRoof, roofClearance: roof, pos: r.toArray().map((v) => +v.toFixed(3)) };
      },
      world: () => this.world,
      /** evidence captures: hide/show the HUD (letterbox/titles stay under the session's control) */
      hud: (v: boolean) => this.hud.show(v),
      /** streamed hazards around the skier with their phase on the physics clock */
      hazards: (kind?: string) => {
        const w = this.world;
        if (!w) return [];
        const t = w.environment.clock;
        return [...w.environment.hazards.all()].filter((h) => !kind || h.kind === kind).map((h) => ({ id: h.id, kind: h.kind, x: h.x, y: h.y, z: h.z, r: h.r, phase: hazardPhase(getHazardKind(h.kind), h, t).phase }));
      },
      /** a coastal location's features: viewpoints, sea levels, rim (evidence captures / tests) */
      coast: (z0 = 0, z1 = 60000) => {
        const c = this.world?.mountain.coast;
        if (!c) return null;
        return { lookouts: c.lookouts(z0, z1), reaches: c.reaches(z0, z1).map((r) => ({ ...r, z1: Number.isFinite(r.z1) ? r.z1 : null })), seaLevel: c.seaLevel, discovered: [...(this.session?.discovered ?? [])] };
      },
      /** scenery streaming counts (water surfaces, chunks, ships, mist) */
      scenery: () => this.world?.scenery?.stats?.() ?? null,
      renderer: this.renderer,
      camera: this.camera,
      cameraPose: () => ({ pos: this.camera.position.toArray(), fov: this.camera.fov, dir: this.camera.getWorldDirection(new THREE.Vector3()).toArray() }),
      /** (evidence) a world point's place on screen through the game camera (NDC: in view when |x|,|y| < 1) */
      projectToScreen: (p: { x: number; y: number; z: number }) => {
        const v = new THREE.Vector3(p.x, p.y, p.z).project(this.camera);
        return { x: v.x, y: v.y, z: v.z };
      },
      /** (round 6, W-103) the skier on screen, viewport px: helmet top, and the body's x span (head to skis) */
      skierScreen: () => {
        if (!this.skier) return null;
        const px = (v: THREE.Vector3) => ({ x: ((v.x + 1) / 2) * innerWidth, y: ((1 - v.y) / 2) * innerHeight });
        const head = px(this.skier.getHeadTopWorldPosition(new THREE.Vector3()).project(this.camera));
        const feet = px(this.skier.root.getWorldPosition(new THREE.Vector3()).project(this.camera));
        return { headY: head.y, feetY: feet.y, x0: Math.min(head.x, feet.x) - 40, x1: Math.max(head.x, feet.x) + 40 };
      },
    };
    (window as unknown as { __skifree: typeof api }).__skifree = api;
    (window as unknown as { __THREE: unknown }).__THREE = { Raycaster: THREE.Raycaster };
  }
}

export function fmtTime(s: number): string {
  const m = Math.floor(s / 60);
  const r = s - m * 60;
  return `${m}:${r.toFixed(1).padStart(4, '0')}`;
}


