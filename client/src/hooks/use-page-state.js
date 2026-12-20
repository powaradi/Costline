import { useSearchParams } from 'react-router-dom';

const VALID_STATES = new Set(['populated', 'loading', 'empty', 'error']);

/**
 * Reads ?state=loading|empty|error|populated so every page state can be previewed in mock mode.
 */
export function usePageState() {
  const [searchParams, setSearchParams] = useSearchParams();
  const raw = searchParams.get('state');
  const pageState = VALID_STATES.has(raw) ? raw : 'populated';

  const setPageState = (nextState) => {
    const next = new URLSearchParams(searchParams);
    if (!nextState || nextState === 'populated') {
      next.delete('state');
    } else {
      next.set('state', nextState);
    }
    setSearchParams(next, { replace: true });
  };

  return { pageState, setPageState };
}
