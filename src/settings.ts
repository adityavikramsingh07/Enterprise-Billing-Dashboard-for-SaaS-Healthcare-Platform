import { createContext, useCallback, useContext } from 'react';

import type { Settings } from '../shared/types';
import { formatMoney } from './format';

export const SettingsContext = createContext<{ settings: Settings; reload: () => void } | null>(null);

export function useSettings() {
  const value = useContext(SettingsContext);
  if (!value) throw new Error('SettingsContext is missing');
  return value;
}

/** Formats cents in the clinic's currency. */
export function useMoney() {
  const { currency } = useSettings().settings;
  return useCallback((cents: number) => formatMoney(cents, currency), [currency]);
}
