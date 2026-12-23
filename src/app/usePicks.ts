import { useMemo } from 'react';
import { findPicks } from '../domain/picks';
import { useSession } from '../state/session';
import { useDecisionContext } from './useDecisionContext';

/** Dishes for this kitchen under tonight's limits. */
export function usePicks() {
  const ctx = useDecisionContext();
  const { budget, time, mood } = useSession();
  return useMemo(() => findPicks(ctx, { budget, time, mood }), [ctx, budget, time, mood]);
}
