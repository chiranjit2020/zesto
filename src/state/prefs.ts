import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { DEFAULT_PREFERENCES, type Diet, type EffortLevel, type EquipmentId, type Preferences } from '../domain/types';
import type { IconName } from '../components/ui/Icon';

interface PrefsStore extends Preferences {
  /** the white-first redesign has settled this device's theme (see `merge`) */
  whiteFirst: boolean;
  hasOnboarded: boolean;
  set: (patch: Partial<Preferences & { hasOnboarded: boolean }>) => void;
  toggleEquipment: (e: EquipmentId) => void;
  toggleLikedTag: (t: string) => void;
  reset: () => void;
}

const DEFAULTS: Preferences & { hasOnboarded: boolean; whiteFirst: boolean } = {
  ...DEFAULT_PREFERENCES,
  theme: 'light',
  whiteFirst: true,
  hasOnboarded: false,
};

export const usePrefs = create<PrefsStore>()(
  persist(
    (set) => ({
      ...DEFAULTS,
      set: (patch) => set(patch),
      toggleEquipment: (e) =>
        set((s) => ({
          equipmentOwned: s.equipmentOwned.includes(e)
            ? s.equipmentOwned.filter((x) => x !== e)
            : [...s.equipmentOwned, e],
        })),
      toggleLikedTag: (t) =>
        set((s) => ({
          likedTags: s.likedTags.includes(t)
            ? s.likedTags.filter((x) => x !== t)
            : [...s.likedTags, t],
        })),
      reset: () => set(DEFAULTS),
    }),
    {
      name: 'zesto.prefs.v1',
      // Zesto used to default to 'system', so a stored 'system' almost always means "never
      // chose". Move those to light once; picking System afterwards sticks. Done here and
      // not with a persist `version`, which older builds would reject, losing the prefs.
      merge: (stored, current) => {
        const s = (stored ?? {}) as Partial<PrefsStore>;
        const theme = !s.whiteFirst && s.theme === 'system' ? 'light' : (s.theme ?? current.theme);
        return { ...current, ...s, theme, whiteFirst: true };
      },
    },
  ),
);

export const DIETS: { id: Diet; label: string }[] = [
  { id: 'any', label: 'Any' },
  { id: 'vegetarian', label: 'Vegetarian' },
  { id: 'egg', label: 'Egg' },
];

export const EQUIPMENT_OPTIONS: { id: EquipmentId; label: string; icon: IconName }[] = [
  { id: 'no-cook', label: 'No cooking', icon: 'eq-no-cook' },
  { id: 'kettle', label: 'Kettle', icon: 'eq-kettle' },
  { id: 'microwave', label: 'Microwave', icon: 'eq-microwave' },
  { id: 'one-pan', label: 'One pan', icon: 'eq-one-pan' },
  { id: 'one-pot', label: 'One pot', icon: 'eq-one-pot' },
  { id: 'tawa', label: 'Tawa', icon: 'eq-tawa' },
  { id: 'rice-cooker', label: 'Rice cooker', icon: 'eq-rice-cooker' },
];

export const EFFORT_OPTIONS: { id: EffortLevel; label: string }[] = [
  { id: 'very-low', label: 'Very low' },
  { id: 'low', label: 'Low' },
  { id: 'medium', label: 'Medium' },
  { id: 'high', label: 'High' },
];
