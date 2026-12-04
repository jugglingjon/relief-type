export type ProfileName = 'chamfer' | 'dome' | 'cove';
export type EasingName = 'out' | 'spring' | 'inout' | 'linear';

export interface ReliefOptions {
  /** Text to render. Defaults to the element's text. */
  text: string | null;
  /** Layers per letter, 2 or more. */
  layers: number;
  /** Slope shape, or f(t) from 1 at the base (t = 0) to 0 at the summit (t = 1). */
  profile: ProfileName | ((t: number) => number);
  /** 'wght' grows weight; 'GRAD' grows grade, which never changes width but has a smaller range. */
  axis: 'wght' | 'GRAD';
  summitWeight: number;
  baseWeight: number;
  /** Weight of the invisible copy that sets each letter's slot. */
  slotWeight: number;
  /** GRAD at summit and base when axis is 'GRAD'. */
  grade: [number, number];
  /** wdth as a percentage; null inherits. */
  width: number | null;
  /** em added between slots. */
  tracking: number;
  /** 'glyph' keeps every letter in place; 'word' centres whole words, so letters drift. */
  split: 'glyph' | 'word';
  /** Base → summit colour stops, any CSS colours. */
  colors: string[];
  /** Degrees the light comes from; 0 is the top, clockwise. */
  lightAngle: number;
  /** Rim light and shade strength, 0–1. */
  rim: number;
  /** Cast shadow strength, 0–1. */
  shadow: number;
  /** Summit offset at full height, em. */
  leanX: number;
  leanY: number;
  /** Summit growth toward the viewer. */
  perspective: number;
  /** Seconds per layer. */
  duration: number;
  /** Seconds between layers: positive starts at the summit, negative at the base. */
  layerStagger: number;
  /** Seconds between letters. */
  letterStagger: number;
  /** A named easing, a function x => y, or any CSS easing string. */
  easing: EasingName | ((x: number) => number) | string;
  /** Rise and fall forever. */
  loop: boolean;
  autoplay: boolean;
  /** Skip the autoplay rise when the viewer prefers reduced motion. */
  respectReducedMotion: boolean;
  /**
   * em of outline added at the base, tapering to 0 at the summit. Gives fonts without a
   * weight axis (or with a narrow one) a slope. 0 turns it off.
   */
  outline: number;
  /** Snap animated weights to this step so the browser reuses font instances. */
  weightStep: number;
  /** Set false if you include `css` yourself. */
  injectCSS: boolean;
}

export interface Relief {
  readonly el: Element;
  readonly options: Readonly<ReliefOptions>;
  /** Resolves once the font has loaded and the first rise has started or been skipped. */
  readonly ready: Promise<void>;
  /** Seconds from the first layer starting to the last finishing. */
  readonly duration: number;
  /** 0 to 1 through the rise. */
  readonly progress: number;
  readonly paused: boolean;
  /** Play from the start. Resolves when the rise ends, or at once when looping. */
  play(): Promise<void>;
  /** Hold at a point from 0 (flat) to 1 (fully risen). */
  seek(progress: number): this;
  /** Change options; letters are rebuilt only when needed. */
  set(options: Partial<ReliefOptions>): this;
  /** Re-measure letter positions for perspective. Runs on resize by itself. */
  measure(): this;
  /** Restore the element's original content. */
  destroy(): void;
}

export const defaults: Readonly<ReliefOptions>;
export const profiles: Record<ProfileName, (t: number) => number>;
export const easings: Record<EasingName, (x: number) => number>;
/** The stylesheet the library injects. */
export const css: string;

export function relief(el: Element | string, options?: Partial<ReliefOptions>): Relief;
/** Apply relief to every match; a data-relief attribute's value may be JSON options. */
export function autoInit(root?: ParentNode, selector?: string): Relief[];
export default relief;
