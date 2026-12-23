import type { Recipe } from './types';

/** What the 3D stove shows for one cooking step, read out of the recipe's own wording. */
export interface StepScene {
  flame: 'off' | 'low' | 'medium' | 'high';
  vessel: 'pan' | 'bowl';
  oil: boolean;
  water: boolean;
  /** key ingredients that have gone in by this step */
  inside: string[];
  /** a timer worth offering, or 0 */
  seconds: number;
}

const HEAT =
  /(?:flame|heat|stove)[^.;]{0,28}?\b(medium|lowest|low|high)\b|\b(medium|low|high)(?:[- ]\w+)?[- ](?:flame|heat)\b/i;
const OFF =
  /\b(?:turn|switch)(?:es|ed)? (?:off|the (?:stove|flame|heat|gas) off)|\b(?:flame|stove|gas|heat) off\b/i;
const PUT = /\b(add|pour|put|place|drop|spread|sprinkle|toss|crack|lay|tip|scatter|squeeze|mix|stir|mash|slide|combine)\b/;
const TIME = /(\d+(?:\.\d+)?)(?:\s*[–-]\s*\d+)?\s*(?:more |full |whole )?(second|sec|minute|min)/;

/** ingredients whose id isn't the word the recipe uses */
const WORD: Record<string, RegExp> = {
  'maggi-noodles': /noodle|maggi/,
  'green-chilli': /chill?i/,
  'curry-leaves': /curry lea/,
  'boiled-chickpeas': /chickpea|chana/,
  'mixed-vegetables': /vegetable/,
  'moong-dal': /\bdal\b/,
  'toor-dal': /\bdal\b/,
  'cheese-slice': /cheese/,
  atta: /atta|flour|dough/,
  besan: /besan|batter/,
  'rolled-oats': /oats/,
  'soy-sauce': /soy/,
  'chilli-sauce': /chilli sauce/,
  'spring-onion': /spring onion/,
  'desiccated-coconut': /coconut/,
};
const wordFor = (id: string) => WORD[id] ?? new RegExp(id.split('-').pop()!.replace(/(s|es)$/, ''));

export function stepScenes(recipe: Pick<Recipe, 'steps' | 'equipment' | 'keyIngredients'>): StepScene[] {
  const bowlOnly = recipe.equipment.includes('no-cook') || recipe.equipment.includes('microwave');
  let flame: StepScene['flame'] = 'off';
  let vessel: StepScene['vessel'] = bowlOnly ? 'bowl' : 'pan';
  let oil = false;
  let water = false;
  const inside = new Set<string>();

  return recipe.steps.map((step) => {
    const l = step.toLowerCase();
    if (!bowlOnly) {
      if (/\b(pan|pot|tawa|kadh?ai|stove|flame)\b/.test(l)) vessel = 'pan';
      else if (/\b(bowl|plate|glass|mug|cup)\b/.test(l)) vessel = 'bowl';
    }
    const off = OFF.exec(l);
    const heat = HEAT.exec(l);
    if (off && !(heat && heat.index > off.index)) flame = 'off';
    else if (heat) flame = (heat[1] ?? heat[2]).replace('lowest', 'low') as StepScene['flame'];

    const put = PUT.test(l);
    if (put) recipe.keyIngredients.forEach((id) => wordFor(id).test(l) && inside.add(id));
    if (put && /\boil\b/.test(l)) oil = true;
    if (/\bwater\b/.test(l) && /\b(add|pour|boil)\b/.test(l) && !/pour[^.]*water out|drain|rinse/.test(l)) water = true;
    if (/drain|absorb|no water left|fluff/.test(l)) water = false;

    const t = TIME.exec(l);
    const seconds = t ? Math.round(Number(t[1]) * (t[2][0] === 's' ? 1 : 60)) : 0;
    return {
      flame: bowlOnly ? 'off' : flame,
      vessel,
      oil: oil && !bowlOnly,
      water: water && vessel === 'pan',
      inside: [...inside],
      seconds: seconds >= 20 ? seconds : 0,
    };
  });
}
