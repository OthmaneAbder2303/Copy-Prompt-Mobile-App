import React, { useRef, useCallback } from 'react';

interface DoubleTapConfig {
  onDoubleTap: () => void;
  onSingleTap?: () => void;
  delay?: number;
}

/**
 * Hook pour détecter les double-taps
 * Utilisé pour PU-05: Ajout aux favoris
 */
export const useDoubleTap = ({
  onDoubleTap,
  onSingleTap,
  delay = 300,
}: DoubleTapConfig) => {
  const lastTapRef = useRef<number | null>(null);

  const handlePress = useCallback(() => {
    const now = Date.now();
    const timeSinceLastTap = lastTapRef.current ? now - lastTapRef.current : null;

    if (timeSinceLastTap && timeSinceLastTap < delay) {
      // Double-tap détecté
      lastTapRef.current = null;
      onDoubleTap();
    } else {
      // Possible single tap
      lastTapRef.current = now;
      onSingleTap?.();
    }
  }, [onDoubleTap, onSingleTap, delay]);

  return handlePress;
};

/**
 * Hook pour debouncer les appels de fonction
 */
export const useDebounce = <T extends (...args: any[]) => any>(
  fn: T,
  delay: number
): ((...args: Parameters<T>) => void) => {
  const timeoutRef = useRef<NodeJS.Timeout | null>(null);

  return useCallback(
    (...args: Parameters<T>) => {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }
      timeoutRef.current = setTimeout(() => {
        fn(...args);
      }, delay);
    },
    [fn, delay]
  );
};

/**
 * Hook pour throttler les appels de fonction
 */
export const useThrottle = <T extends (...args: any[]) => any>(
  fn: T,
  delay: number
): ((...args: Parameters<T>) => void) => {
  const lastCallRef = useRef<number>(0);
  const timeoutRef = useRef<NodeJS.Timeout | null>(null);

  return useCallback(
    (...args: Parameters<T>) => {
      const now = Date.now();

      if (now - lastCallRef.current >= delay) {
        lastCallRef.current = now;
        fn(...args);
      } else {
        if (timeoutRef.current) {
          clearTimeout(timeoutRef.current);
        }
        timeoutRef.current = setTimeout(() => {
          lastCallRef.current = Date.now();
          fn(...args);
        }, delay - (now - lastCallRef.current));
      }
    },
    [fn, delay]
  );
};

/**
 * Hook pour gérer async operations avec cleanup
 */
export const useAsync = <T,>(
  asyncFunction: () => Promise<T>,
  immediate = true
) => {
  const [status, setStatus] = React.useState<'idle' | 'pending' | 'success' | 'error'>('idle');
  const [data, setData] = React.useState<T | null>(null);
  const [error, setError] = React.useState<Error | null>(null);

  const execute = React.useCallback(async () => {
    setStatus('pending');
    setData(null);
    setError(null);

    try {
      const response = await asyncFunction();
      setData(response);
      setStatus('success');
      return response;
    } catch (err) {
      setError(err instanceof Error ? err : new Error(String(err)));
      setStatus('error');
    }
  }, [asyncFunction]);

  React.useEffect(() => {
    if (immediate) {
      execute();
    }
  }, [execute, immediate]);

  return { execute, status, data, error };
};

/**
 * Hook pour pagination
 */
export const usePagination = <T,>(items: T[], itemsPerPage: number) => {
  const [currentPage, setCurrentPage] = React.useState(1);

  const indexOfLastItem = currentPage * itemsPerPage;
  const indexOfFirstItem = indexOfLastItem - itemsPerPage;
  const currentItems = items.slice(indexOfFirstItem, indexOfLastItem);

  const totalPages = Math.ceil(items.length / itemsPerPage);

  const goToPage = (pageNumber: number) => {
    setCurrentPage(Math.max(1, Math.min(pageNumber, totalPages)));
  };

  const goToNextPage = () => goToPage(currentPage + 1);
  const goToPrevPage = () => goToPage(currentPage - 1);

  return {
    currentPage,
    currentItems,
    totalPages,
    goToPage,
    goToNextPage,
    goToPrevPage,
  };
};
