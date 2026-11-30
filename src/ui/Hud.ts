/** In-game HUD (DOM overlay): speed, distance, score, airtime, Yeti proximity, prompts, cinematics. */
import { glyph, type Action, type Device } from '../input/Input';
import { rearInsetRect } from './scale';

function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls: string, parent?: HTMLElement, html?: string): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  e.className = cls;
  if (html !== undefined) e.innerHTML = html;
  parent?.appendChild(e);
  return e;
}

export interface HudFrame {
  speedKmh: number;
  distanceToFinish: number;
  score: number;
  multiplier: number;
  yetiDistance: number | null;
  /** the player is losing ground to the Yeti (yeti/presence.ts) */
  yetiClosing?: boolean;
  chase: boolean;
  crashed: boolean;
  canRecover: boolean;
  airTime: number;
  progress: number; // 0..1 along the course
  /** where the (next) cave sits on the progress bar, or null when there is none to show */
  caveProgress: number | null;
  /** Endless: no finish — show the distance travelled and the next refuge instead */
  endless?: boolean;
  distance?: number;
  nextRefuge?: number | null;
}

/** 640 m · 8.4 km · 48 km */
export function fmtDistance(m: number): string {
  const v = Math.max(0, m);
  if (Math.round(v) < 1000) return `${Math.round(v)} m`;
  if (v < 20000) return `${(v / 1000).toFixed(1)} km`;
  return `${Math.round(v / 1000)} km`;
}

export class Hud {
  readonly root: HTMLDivElement;
  private speed: HTMLDivElement;
  private speedUnit: HTMLDivElement;
  private dist: HTMLDivElement;
  private distLabel!: HTMLDivElement;
  private distSub!: HTMLDivElement;
  private prog!: HTMLDivElement;
  private score: HTMLDivElement;
  private mult: HTMLDivElement;
  private yetiWrap: HTMLDivElement;
  private yetiBar: HTMLDivElement;
  private yetiLabel: HTMLDivElement;
  private edge: HTMLDivElement;
  private stance: HTMLDivElement;
  private prompt: HTMLDivElement;
  private trick: HTMLDivElement;
  private air: HTMLDivElement;
  private center: HTMLDivElement;
  private sub: HTMLDivElement;
  private letterTop: HTMLDivElement;
  private letterBot: HTMLDivElement;
  private danger: HTMLDivElement;
  private skipHint: HTMLDivElement;
  private progressFill: HTMLDivElement;
  private progressYeti: HTMLDivElement;
  private progressCave: HTMLDivElement;
  private fps: HTMLDivElement;
  private cap: HTMLDivElement;
  private trickTimer = 0;
  private centerTimer = 0;
  private promptKey = '';
  device: Device = 'keyboard';
  bindings: Record<Action, string[]>;
  reduceFlashes = false;

  constructor(parent: HTMLElement, bindings: Record<Action, string[]>) {
    this.bindings = bindings;
    this.root = el('div', 'hud hidden', parent);
    el('div', 'hud-vignette', this.root);
    this.danger = el('div', 'hud-danger', this.root);
    this.letterTop = el('div', 'letterbox top', this.root);
    this.letterBot = el('div', 'letterbox bottom', this.root);

    const tl = el('div', 'hud-tl', this.root);
    this.score = el('div', 'hud-score', tl, '0');
    this.mult = el('div', 'hud-mult', tl, '×1.0');

    const tr = el('div', 'hud-tr', this.root);
    this.distLabel = el('div', 'hud-label', tr, 'TO FINISH');
    this.dist = el('div', 'hud-dist', tr, '');
    this.distSub = el('div', 'hud-label hud-dist-sub', tr, '');
    const prog = el('div', 'hud-progress', tr);
    this.prog = prog;
    this.progressFill = el('div', 'fill', prog);
    this.progressCave = el('div', 'cave-mark', prog);
    this.progressYeti = el('div', 'yeti-mark', prog);

    const br = el('div', 'hud-br', this.root);
    this.speed = el('div', 'hud-speed', br, '0');
    this.speedUnit = el('div', 'hud-speed-unit', br, 'KM/H');

    this.yetiWrap = el('div', 'hud-yeti hidden', this.root);
    this.yetiLabel = el('div', 'hud-yeti-label', this.yetiWrap, 'YETI');
    const bar = el('div', 'hud-yeti-bar', this.yetiWrap);
    this.yetiBar = el('div', 'fill', bar);

    this.weatherPill = el('div', 'hud-weather hidden', this.root);
    this.windMeter = el('div', 'hud-wind hidden', this.root);
    this.air = el('div', 'hud-air', this.root);
    // (round 7, owner priority 2) the ridge edge's side marker: steady chevrons at the screen edge on the drop side
    this.edge = el('div', 'hud-edge', this.root);
    this.stance = el('div', 'hud-stance', this.root);
    this.stance.textContent = '▲ STAND UP';
    this.stance.setAttribute('aria-hidden', 'true');
    this.edge.setAttribute('aria-hidden', 'true');
    this.trick = el('div', 'hud-trick', this.root);
    this.prompt = el('div', 'hud-prompt', this.root);
    this.center = el('div', 'hud-center', this.root);
    this.sub = el('div', 'hud-sub', this.root);
    this.skipHint = el('div', 'hud-skip hidden', this.root);
    this.fps = el('div', 'hud-fps hidden', this.root);
    this.cap = el('div', 'hud-caption', this.root);
    // (round 4, W-088 / review E F2) captions are announced by screen readers as they appear
    this.cap.setAttribute('role', 'status');
    this.cap.setAttribute('aria-live', 'polite');
    this.capHard = el('div', 'cap-line cap-hard', this.cap);
    this.capSoft = el('div', 'cap-line cap-soft', this.cap);
  }

  show(v: boolean) {
    this.root.classList.toggle('hidden', !v);
  }

  /** Hide the gameplay widgets (cinematics) but keep overlays. */
  gameplayWidgets(v: boolean) {
    this.root.classList.toggle('cine', !v);
  }

  letterbox(on: boolean) {
    this.letterTop.classList.toggle('on', on);
    this.letterBot.classList.toggle('on', on);
  }

  private weatherPill: HTMLElement;
  private weatherText = '';
  /**
   * The storm-front forecast (Whiteout): a pill under the score with the wind's direction (an arrow
   * pointing the way it blows) — e.g. "STORM IN 6 s ←", "STORM ←", "CLEARING". null hides it.
   */
  setWeather(text: string | null, level: 'warn' | 'storm' | 'calm' = 'calm') {
    const t = text ?? '';
    if (t === this.weatherText) return;
    this.weatherText = t;
    this.weatherPill.classList.toggle('hidden', !text);
    this.weatherPill.classList.toggle('warn', level === 'warn');
    this.weatherPill.classList.toggle('storm', level === 'storm');
    this.weatherPill.textContent = t;
  }

  private windMeter: HTMLElement;
  private windText = '';
  /**
   * (round 9, owner priority 2) the wind on the skier in a storm front, under the weather pill: five
   * steady bars (no blinking) for exposure × the front's strength, and "SHELTERED" while the lee takes
   * a real share of it. null hides it. Writes the DOM only when what it shows changes.
   */
  setWind(level: number | null, sheltered = false) {
    let t = '';
    if (level !== null) {
      const q = Math.max(0, Math.min(5, Math.round(level * 5)));
      t = `WIND ${'▮'.repeat(q)}${'▯'.repeat(5 - q)}${sheltered ? '  SHELTERED' : ''}`;
    }
    if (t === this.windText) return;
    this.windText = t;
    this.windMeter.classList.toggle('hidden', !t);
    this.windMeter.classList.toggle('sheltered', sheltered);
    this.windMeter.classList.toggle('high', level !== null && level >= 0.7);
    this.windMeter.textContent = t;
  }

  /** the wind meter's text (tests) */
  get windMeterText(): string | null {
    return this.windText || null;
  }

  /** the weather pill's text (tests) */
  get weatherPillText(): string | null {
    return this.weatherText || null;
  }

  setSkipHint(text: string | null) {
    this.skipHint.classList.toggle('hidden', !text);
    if (text) this.skipHint.innerHTML = text; // text carries <kbd> glyph markup from g()
  }

  g(a: Action): string {
    return `<kbd>${glyph(this.device, a, this.bindings)}</kbd>`;
  }

  /** Context prompt (tutorial / recover). Pass null to clear. */
  setPrompt(key: string | null, html = '') {
    if (key === this.promptKey) return;
    this.promptKey = key ?? '';
    this.prompt.innerHTML = html;
    this.prompt.classList.toggle('on', !!key);
  }

  refreshPrompt(html: string) {
    this.prompt.innerHTML = html;
  }

  get currentPrompt() {
    return this.promptKey;
  }

  popTrick(text: string, points: number) {
    this.trick.innerHTML = points ? `<span>${text}</span><b>+${points}</b>` : `<span>${text}</span>`;
    this.trick.classList.remove('pop');
    void this.trick.offsetWidth;
    this.trick.classList.add('pop');
    this.trickTimer = 1.8;
  }

  /** Big centred title (e.g. RUN., YOU SURVIVED THE MOUNTAIN). */
  title(text: string, sub = '', cls = '', duration = 2.5) {
    this.center.removeAttribute('style');
    this.center.className = `hud-center on ${cls}`;
    this.center.textContent = text;
    this.sub.className = `hud-sub ${sub ? 'on' : ''} ${cls}`;
    this.sub.textContent = sub;
    this.centerTimer = duration;
  }

  /**
   * (Round 6, W-103 / review E5-1) keep RUN. clear of both the rear-view inset (above it) and the skier
   * (below it): `headY` is the top of the skier's helmet on screen (viewport px). The banner sits just
   * under the inset; if it would reach the helmet it shrinks, and if it would then be too small to read
   * it moves to the left half of the screen, beside the skier, at its full size.
   */
  /**
   * (round 7, owner priority 2) the ridge edge is close: chevrons pointing at it on `side` (-1 left, 1 right),
   * opacity = `level` (0 hides it). Steady: no pulse, so Reduce Flashes needs nothing special.
   */
  setEdge(level: number, side: -1 | 1) {
    // (round 8, review D7-7: rewrote the DOM every frame) only what changed is written
    const o = Math.max(0, Math.min(1, level)).toFixed(2);
    if (o !== this.edgeShown.o) this.edge.style.opacity = o;
    if (side !== this.edgeShown.side) {
      this.edge.classList.toggle('left', side < 0);
      this.edge.classList.toggle('right', side > 0);
      this.edge.textContent = side < 0 ? '‹‹ EDGE' : 'EDGE ››';
    }
    this.edgeShown = { o, side };
  }
  private edgeShown: { o: string; side: number } = { o: '', side: 0 };

  /**
   * (round 8, owner item 1: a gust knocks a skier still tucked when it reaches full strength; the advice
   * to stand up was a caption only) a stance chip, beside the weather pill: '▲ STAND UP' while a gust
   * that can knock is about to reach a tucked skier. Steady (no blink), shown whether or not captions are on.
   */
  setStance(on: boolean) {
    if (on === this.stanceOn) return;
    this.stanceOn = on;
    this.stance.classList.toggle('on', on);
  }
  private stanceOn = false;
  get stanceShown() {
    return this.stanceOn;
  }

  /**
   * (round 7, review E6-3: at UI 150 % the caption box grew up over the skier's legs) keep the caption off
   * the skier as the camera projects him: below his skis if it fits above the screen's bottom HUD band,
   * otherwise above his helmet. Called each frame of play with the projected helmet and skis (px).
   */
  placeCaption(headY: number, feetY: number) {
    const el = this.cap;
    const scale = Number.parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--ui-scale')) || 1;
    const h = el.getBoundingClientRect().height || 40 * scale; // zoomed (screen) px
    el.style.top = `${captionTop(headY, feetY, h, innerHeight, scale)}px`;
    el.style.bottom = 'auto';
  }
  /** back to the stylesheet's place (menus, cinematics) */
  resetCaptionPlace() {
    this.cap.style.removeProperty('top');
    this.cap.style.removeProperty('bottom');
  }

  /** (round 7, E6-1) the RUN. fit's decision for this showing: made on its first frame, then held */
  private runFit: { mode: 'top' | 'beside'; size: number } | null = null;
  /** a new RUN. showing: the next fitRun decides afresh */
  resetRunFit() {
    this.runFit = null;
  }

  fitRun(headY: number, feetY = headY + innerHeight * 0.12, skierX0 = innerWidth * 0.46, skierX1 = innerWidth * 0.54) {
    const el = this.center;
    if (!el.classList.contains('run')) {
      this.runFit = null;
      return;
    }
    // (round 8, review E7-2: at UI 150 % RUN. was squeezed between the larger inset and the helmet, ~54 px
    // against ~82 px at 100 %, and could shrink to 44 px) the place and size are decided ONCE per showing
    // by runLayout and never change: between the inset and the helmet when it fits at full size, otherwise
    // beside the skier, level with him, where the inset is not
    if (!this.runFit) {
      const scale = Number.parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--ui-scale')) || 1;
      el.style.removeProperty('font-size');
      el.style.removeProperty('right');
      el.style.removeProperty('left');
      el.style.removeProperty('text-align');
      const fs = Number.parseFloat(getComputedStyle(el).fontSize) || 96; // CSS px (unzoomed)
      const box = el.getBoundingClientRect(); // zoomed: the glyph line box at fs
      const range = document.createRange();
      range.selectNodeContents(el);
      const glyphs = range.getBoundingClientRect();
      const L = runLayout({ W: innerWidth, H: innerHeight, scale, inset: rearInsetRect(innerWidth, scale), headY, feetY, skierX0, skierX1, lineH: box.height / fs, textW: (glyphs.width || box.width * 0.5) / fs, fs });
      this.runFit = { mode: L.mode, size: L.size };
      el.style.setProperty('font-size', `${L.size}px`, 'important');
      el.style.top = `${L.top}px`;
      if (L.mode === 'beside') {
        el.style.left = 'auto';
        el.style.right = `${L.right}px`;
        el.style.textAlign = 'right';
      }
    }
  }

  clearTitle() {
    this.centerTimer = 0;
    this.center.classList.remove('on');
    this.sub.classList.remove('on');
  }

  captionsOn = true;
  /**
   * Captions (W-046/W-047, round 2): two lines in one box, so a location warning is never lost
   * behind the Yeti's cues and the Yeti's cues are never hidden by one —
   *  - the hard line: the Yeti and the run's own moments (footsteps, howls, roars). A caption with
   *    the same text already on screen is only extended (the footsteps, re-sent each frame);
   *  - the soft line: location sounds (squalls, blizzards, fronts, drifts, rock). A higher priority
   *    replaces a lower one on screen; one that cannot show yet waits in a queue (highest priority
   *    first, then oldest) until the line is free, unless it goes stale (`ttl`, s) first — a
   *    blizzard warning for a cell already behind the skier is no use.
   * Duration follows reading time: at least 1 s + 15 characters a second (capped at 8 s).
   */
  private capHard: HTMLDivElement;
  private capSoft: HTMLDivElement;
  private hardTimer = 0;
  private softTimer = 0;
  private softPriority = 0;
  private softQueue: Array<{ text: string; seconds: number; priority: number; ttl: number; n: number }> = [];
  private softN = 0;
  /** shown seconds for a caption of this text: never shorter than it takes to read */
  static readSeconds(text: string, seconds: number): number {
    return Math.min(8, Math.max(seconds, 1 + text.length / 15));
  }
  /**
   * Closed caption for important non-speech sounds. `soft`: a location sound (the soft line);
   * `queue` (default true for soft captions with priority ≥ 2, the warnings): wait for the line
   * instead of being dropped, for up to `ttl` s. Returns whether it was shown or queued.
   */
  caption(text: string, seconds = 2.2, opts: { soft?: boolean; priority?: number; queue?: boolean; ttl?: number } = {}): boolean {
    if (!this.captionsOn) return false;
    const secs = Hud.readSeconds(text, seconds);
    if (!opts.soft) {
      if (this.hardTimer > 0 && this.capHard.textContent === text) {
        this.hardTimer = Math.max(this.hardTimer, secs);
        return true;
      }
      this.capHard.textContent = text;
      this.capHard.classList.add('on');
      this.hardTimer = secs;
      this.refreshCaption();
      return true;
    }
    const pr = opts.priority ?? 0;
    if (this.softTimer > 0 && pr <= this.softPriority) {
      if (opts.queue ?? pr >= 2) {
        this.softQueue.push({ text, seconds: secs, priority: pr, ttl: opts.ttl ?? 4, n: this.softN++ });
        return true;
      }
      return false;
    }
    this.showSoft(text, secs, pr);
    return true;
  }

  private showSoft(text: string, secs: number, pr: number) {
    this.capSoft.textContent = text;
    this.capSoft.classList.add('on');
    this.cap.classList.remove('hint');
    this.softTimer = secs;
    this.softPriority = pr;
    this.refreshCaption();
  }

  private refreshCaption() {
    const on = this.hardTimer > 0 || this.softTimer > 0;
    this.cap.classList.toggle('on', on);
    if (!on) this.cap.classList.remove('hint');
  }

  /** captions waiting for the soft line (tests) */
  get captionQueue(): readonly string[] {
    return [...this.softQueue].sort((a, b) => b.priority - a.priority || a.n - b.n).map((q) => q.text);
  }

  /**
   * A one-time control hint in the caption line (not a sound caption, so it shows with captions
   * off). Never replaces a caption on screen; returns whether it was shown.
   */
  hint(text: string, seconds = 5): boolean {
    if (this.hardTimer > 0 || this.softTimer > 0) return false;
    this.capSoft.textContent = text;
    this.capSoft.classList.add('on');
    this.cap.classList.add('on', 'hint');
    this.softTimer = seconds;
    this.softPriority = 1;
    return true;
  }

  /** the caption(s) on screen (tests): the hard line, then the soft line */
  get captionText(): string | null {
    const parts: string[] = [];
    if (this.hardTimer > 0) parts.push(this.capHard.textContent ?? '');
    if (this.softTimer > 0) parts.push(this.capSoft.textContent ?? '');
    return parts.length ? parts.join('\n') : null;
  }

  /**
   * Take back a soft caption that no longer holds (round 3, R2 A N8: "a storm front rolls in" stayed
   * up into the clearing): drops it from the queue, and ends it if it is on screen.
   */
  withdrawCaption(match: (text: string) => boolean) {
    for (let i = this.softQueue.length - 1; i >= 0; i--) if (match(this.softQueue[i]!.text)) this.softQueue.splice(i, 1);
    if (this.softTimer > 0 && match(this.capSoft.textContent ?? '')) {
      this.softTimer = 0;
      this.softPriority = 0;
      this.capSoft.classList.remove('on');
      this.refreshCaption();
    }
  }

  clearCaption() {
    this.hardTimer = 0;
    this.softTimer = 0;
    this.softPriority = 0;
    this.softQueue.length = 0;
    this.capHard.classList.remove('on');
    this.capSoft.classList.remove('on');
    this.cap.classList.remove('on', 'hint');
  }

  /** advance the caption timers and the queue (from update; separate for tests) */
  tickCaptions(dt: number) {
    if (this.hardTimer > 0) {
      this.hardTimer -= dt;
      if (this.hardTimer <= 0) this.capHard.classList.remove('on');
    }
    for (const q of this.softQueue) q.ttl -= dt;
    if (this.softTimer > 0) {
      this.softTimer -= dt;
      if (this.softTimer <= 0) {
        this.capSoft.classList.remove('on');
        this.cap.classList.remove('hint');
        this.softPriority = 0;
      }
    }
    if (this.softTimer <= 0) {
      this.softQueue = this.softQueue.filter((q) => q.ttl > 0);
      if (this.softQueue.length && this.captionsOn) {
        this.softQueue.sort((a, b) => b.priority - a.priority || a.n - b.n);
        const q = this.softQueue.shift()!;
        this.showSoft(q.text, q.seconds, q.priority);
      }
    }
    this.refreshCaption();
  }

  showFps(on: boolean) {
    this.fps.classList.toggle('hidden', !on);
  }

  setFps(text: string) {
    this.fps.textContent = text;
  }

  update(dt: number, f: HudFrame) {
    this.speed.textContent = String(Math.round(f.speedKmh));
    this.speed.classList.toggle('fast', f.speedKmh > 90);
    this.speedUnit.textContent = 'KM/H';
    if (f.endless) {
      this.distLabel.textContent = 'DISTANCE';
      this.dist.textContent = fmtDistance(f.distance ?? 0);
      this.distSub.textContent = f.nextRefuge != null && f.nextRefuge > 0 ? `REFUGE IN ${fmtDistance(f.nextRefuge)}` : '';
    } else {
      this.distLabel.textContent = 'TO FINISH';
      this.dist.textContent = fmtDistance(f.distanceToFinish);
      this.distSub.textContent = '';
    }
    this.prog.classList.toggle('hidden', !!f.endless);
    this.score.textContent = Math.round(f.score).toLocaleString('en-US');
    this.mult.textContent = `×${f.multiplier.toFixed(1)}`;
    this.mult.classList.toggle('hot', f.multiplier >= 2);
    this.progressFill.style.width = `${(f.progress * 100).toFixed(1)}%`;
    this.progressCave.classList.toggle('hidden', f.caveProgress === null);
    if (f.caveProgress !== null) this.progressCave.style.left = `${(f.caveProgress * 100).toFixed(1)}%`;
    if (f.airTime > 0.35) {
      this.air.textContent = `AIR ${f.airTime.toFixed(1)}s`;
      this.air.classList.add('on');
    } else this.air.classList.remove('on');

    // (no widget until the chase has a distance: no stale text from the last run on its first frame)
    const chase = f.chase && f.yetiDistance !== null && Number.isFinite(f.yetiDistance);
    this.yetiWrap.classList.toggle('hidden', !chase);
    this.progressYeti.classList.toggle('hidden', !chase);
    // (a chase's first frame, before the Yeti's first update, has no distance yet: W-076 review)
    if (chase && f.yetiDistance !== null && Number.isFinite(f.yetiDistance)) {
      const d = f.yetiDistance;
      const threat = Math.max(0, Math.min(1, 1 - (d - 3) / 120));
      this.yetiBar.style.width = `${(threat * 100).toFixed(1)}%`;
      const closing = !!f.yetiClosing;
      this.yetiLabel.textContent = d < 25 ? `YETI  ${Math.round(d)} m  — MOVE!` : closing ? `YETI  ${Math.round(d)} m  ▲ CLOSING` : `YETI  ${Math.round(d)} m`;
      // (W-076 review F, F7) red only when he is close; losing ground further back is amber
      this.yetiWrap.classList.toggle('near', d < 40);
      this.yetiWrap.classList.toggle('closing', closing && d >= 40);
      const pulse = this.reduceFlashes ? 0.55 : 0.5 + 0.5 * Math.sin(performance.now() / (d < 25 ? 90 : 160));
      this.danger.style.opacity = String(Math.max(0, threat - 0.55) * 2.0 * (0.6 + 0.4 * pulse));
      const total = f.progress > 0 ? (f.distance ?? 0) / f.progress : 3000;
      const yetiProg = Math.max(0, Math.min(1, f.progress - d / Math.max(1, total)));
      this.progressYeti.style.left = `${(yetiProg * 100).toFixed(1)}%`;
    } else this.danger.style.opacity = '0';

    if (this.trickTimer > 0) {
      this.trickTimer -= dt;
      if (this.trickTimer <= 0) this.trick.classList.remove('pop');
    }
    this.tickCaptions(dt);
    if (this.centerTimer > 0) {
      this.centerTimer -= dt;
      if (this.centerTimer <= 0) this.clearTitle();
    }
  }

  reset() {
    this.clearCaption();
    this.clearTitle();
    this.setPrompt(null);
    this.letterbox(false);
    this.gameplayWidgets(true);
    this.setSkipHint(null);
    this.trick.classList.remove('pop');
    this.danger.style.opacity = '0';
  }
}

/**
 * (round 7; focused review E7-1: the HUD sits inside CSS `zoom: --ui-scale`, so a top written in screen
 * px landed `scale ×` lower — off the screen at UI 150 % and on 1440p/4K defaults) where the caption box
 * goes, in the HUD's own (unzoomed) px. Inputs are screen px: the skier's projected helmet and skis, the
 * caption's zoomed height, the viewport height. Below the skis if the box fits above the bottom HUD band,
 * otherwise above the helmet; always inside the viewport.
 */
export function captionTop(headY: number, feetY: number, h: number, viewH: number, scale: number): number {
  const floor = viewH - Math.max(56, viewH * 0.08);
  const below = feetY + 14;
  const screenTop = below + h <= floor ? below : headY - 14 - h;
  const clamped = Math.min(Math.max(8, screenTop), Math.max(8, viewH - 8 - h));
  return clamped / scale;
}

/**
 * (round 8, review E7-2) where RUN. goes at the hand-off, decided once. All inputs are screen px except
 * `fs` (the stylesheet's size, CSS px) and the per-font-px line height and text width (screen px per CSS
 * px of font size). Returns CSS (unzoomed) px. 'top': centred between the rear-view inset and the helmet,
 * at the stylesheet's size, when that fits with a margin; otherwise 'beside': right-aligned just left of
 * the skier, level with him (below the inset's bottom), as large as the stylesheet allows and the space
 * permits — never smaller than at 100 % UI on the same screen unless the screen cannot hold it.
 */
export function runLayout(o: { W: number; H: number; scale: number; inset: { top: number; h: number; x: number; w: number }; headY: number; feetY: number; skierX0: number; skierX1: number; lineH: number; textW: number; fs: number }): { mode: 'top' | 'beside'; size: number; top: number; right: number } {
  const { W, H, scale } = o;
  const insetBottom = o.inset.top + o.inset.h + 4;
  const top0 = Math.max(insetBottom + 8, H * 0.12);
  const room = o.headY - 14 - top0;
  const full = o.fs * o.lineH; // screen px of the line box at the stylesheet's size
  if (full * 1.3 <= room) return { mode: 'top', size: o.fs, top: (top0 + (room - full) / 2) / scale, right: 0 };
  // beside: from the left margin to just left of the skier; vertically centred on him, below the inset
  const gap = 20 * scale;
  const avail = Math.max(0, o.skierX0 - gap - 16 * scale);
  const byWidth = avail / Math.max(1e-3, o.textW);
  const bandTop = Math.max(insetBottom + 8, H * 0.12);
  const bandBottom = H - Math.max(56, H * 0.08) - 8;
  const byHeight = (bandBottom - bandTop) / Math.max(1e-3, o.lineH);
  const size = Math.max(1, Math.min(o.fs, byWidth, byHeight));
  const h = size * o.lineH;
  const mid = (o.headY + o.feetY) / 2;
  const top = Math.min(Math.max(mid - h / 2, bandTop), bandBottom - h);
  const rightEdge = o.skierX0 - gap; // screen px of the text's right edge
  return { mode: 'beside', size, top: top / scale, right: (W - rightEdge) / scale };
}
