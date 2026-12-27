import type { CatId, EngineConfig, GameState, ResultKind } from '../domain';
import type { LessonState } from './lesson';

export interface Prefs { sound: boolean; reduced: boolean; flash: boolean; remindEnd: boolean }
export type Scene = 'forecourt' | 'transition' | 'battle' | 'result';
export type Overlay = null | 'rules' | 'log' | 'set' | 'pile' | 'inspect' | 'exit';
export interface FloatFx { target: 'boss' | CatId; text: string; sub?: string; cls: string; key: number }
export interface LastReturn { result: ResultKind; turn: number; topCard: string; topCount: number }

export interface AppModel {
  scene: Scene;
  overlay: Overlay;
  game: GameState;
  display: GameState;
  animating: boolean;
  busyLabel: string;
  selected: string | null;
  targetCat: CatId | null;
  feedback: string;
  caption: string;
  captionKey: number;
  float: FloatFx | null;
  lastBossHit: { amount: number; key: number } | null;
  bossGhost: number | null;
  endBanner: ResultKind | null;
  shaking: boolean;
  bossHit: boolean;
  bossCharge: boolean;
  bossHeavy: boolean;
  bossDead: boolean;
  bossEye: string | null;
  catHit: CatId | null;
  catFlash: Partial<Record<CatId, string>>;
  flashing: boolean;
  prefs: Prefs;
  lesson: LessonState;
  touchInput: boolean;
  rulesPage: number;
  inspectKey: string | null;
  transitionOpen: boolean;
  confirmEnd: boolean;
  lastReturn: LastReturn | null;
  config: EngineConfig;
}

export interface RenderCtx {
  model: AppModel;
  game: GameState; // display state used for battle visuals
  config: EngineConfig;
}
