import { useCallback } from 'react';
import { useStore } from '@/store/useStore';
import { formatCurrency, formatSignedAmount as formatSigned } from '@/utils/helpers';
import { EntryType } from '@/types';

/**
 * Returns the active currency and formatters that use it.
 * Use this in every component that displays a money amount.
 *
 *   const { currency, formatAmount, formatSignedAmount } = useCurrency();
 *   <Text>{formatAmount(1234.5)}</Text>              →  "₹1,234.50"
 *   <Text>{formatSignedAmount(1234.5, 'income')}</Text>  →  "+₹1,234.50"
 *
 * Both formatters have a stable identity for a given currency, so they're
 * safe to pass to memoized children.
 */
export function useCurrency() {
  const currency = useStore(s => s.currency);

  const formatAmount = useCallback(
    (amount: number): string => formatCurrency(amount, currency),
    [currency]
  );

  const formatSignedAmount = useCallback(
    (amount: number, type?: EntryType): string => formatSigned(amount, type, currency),
    [currency]
  );

  return { currency, formatAmount, formatSignedAmount };
}
