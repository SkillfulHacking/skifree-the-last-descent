/**
 * (round 9, owner priority 0) build identity and the preview flag. Vite compiles both in (vite.config.ts
 * `define`); in tests and tools they are absent, which reads as "not a preview, unknown build".
 */
export interface BuildInfo {
  gitHead: string;
  srcHash: string;
  builtAt: string;
}

/** true in `npm run build:preview` output (and `npm run dev:preview`) */
export const PREVIEW: boolean = typeof __PREVIEW__ !== 'undefined' && __PREVIEW__;

export const BUILD_INFO: BuildInfo | null = typeof __BUILD_INFO__ !== 'undefined' ? __BUILD_INFO__ : null;

/** the badge text: "preview 3c102c3 · 5afb06c8", so a screenshot names the exact commit and sources */
export function buildLabel(info: BuildInfo | null = BUILD_INFO, preview = PREVIEW): string {
  if (!info) return preview ? 'preview (unknown build)' : 'unknown build';
  const sha = /^[0-9a-f]{7,40}$/.test(info.gitHead) ? info.gitHead.slice(0, 7) : 'unknown';
  return `${preview ? 'preview ' : ''}${sha} · ${String(info.srcHash).slice(0, 8)}`;
}
