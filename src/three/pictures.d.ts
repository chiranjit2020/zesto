import type { StageDish } from './stage';
/** a webp data URL of an ingredient, or of `dish` when given */
export function shoot(ingredientId: string | null, dish?: StageDish): string;
