import type { StepScene } from '../domain/scenes';

export type StageView = 'intro' | 'pan' | 'dish' | 'cook';
/** the three fields the dish models read */
export interface StageDish {
  n: number;
  t: string;
  k: string[];
}
export const Stage: {
  /** false when the browser has no WebGL */
  init(canvas: HTMLCanvasElement): boolean;
  show(view: StageView, dish?: StageDish): void;
  set(ingredientIds: string[]): void;
  cooking(scene: StepScene | null): void;
  toss(): void;
  pause(on: boolean): void;
};
