import type { Recipe } from '../domain/types';
import type { StepScene } from '../domain/scenes';
import type { StageDish, StageView } from './stage';

/**
 * The app's only door to the 3D stage. Three.js is a big download, so it loads after the
 * first paint; until then the latest request is remembered and replayed. If it can't load
 * (no WebGL, or offline before it was cached) the page collapses the stage and carries on.
 */
type Api = typeof import('./stage')['Stage'];

let api: Api | null = null;
let started = false;
const want: {
  view: StageView;
  dish?: StageDish;
  ids: string[];
  scene: StepScene | null;
  paused: boolean;
} = { view: 'pan', ids: [], scene: null, paused: false };

function sync() {
  if (!api) return;
  api.pause(want.paused);
  api.show(want.view, want.dish);
  if (want.view === 'cook') api.cooking(want.scene);
  if (want.view !== 'dish') api.set(want.ids);
}

const flat = () => document.documentElement.classList.add('no3d');

export function mountStage(canvas: HTMLCanvasElement) {
  if (started) return;
  started = true;
  import('./stage')
    .then(({ Stage }) => {
      if (!Stage.init(canvas)) return flat();
      api = Stage;
      sync();
    })
    .catch(flat);
}

export const stage = {
  pan(ids: string[], view: 'pan' | 'intro' = 'pan') {
    Object.assign(want, { view, ids, scene: null });
    sync();
  },
  dish(r: Recipe) {
    Object.assign(want, { view: 'dish', dish: { n: r.number, t: r.title, k: r.keyIngredients }, scene: null });
    sync();
  },
  cook(scene: StepScene) {
    Object.assign(want, { view: 'cook', scene, ids: scene.inside });
    sync();
  },
  pause(on: boolean) {
    want.paused = on;
    api?.pause(on);
  },
  toss() {
    api?.toss();
  },
};
