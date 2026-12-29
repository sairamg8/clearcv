import { useEffect, useLayoutEffect, useRef } from 'react';

/**
 * Runs `commit`, as last drawn, once when the component goes. The browser's Back takes an open edit off the page with
 * neither a blur nor an Enter, and what was typed was lost. `commit` itself must do nothing when no edit is open:
 * StrictMode mounts, unmounts and mounts again in development.
 */
export function useCommitOnUnmount(commit) {
  const latest = useRef(commit);
  useLayoutEffect(() => { latest.current = commit; });
  useEffect(() => () => latest.current(), []);
}
