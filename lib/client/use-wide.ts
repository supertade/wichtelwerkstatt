import { useSyncExternalStore } from 'react';

// Tailwind's lg breakpoint: from here the web designs (design/wichtelpost-web) apply.
const query = '(min-width: 1024px)';

const subscribe = (onChange: () => void) => {
  const list = window.matchMedia(query);
  list.addEventListener('change', onChange);
  return () => list.removeEventListener('change', onChange);
};

/**
 * True on wide screens. For pages whose wide layout is a different arrangement, not just bigger: render one layout
 * instead of both with one hidden. False on the server and in the first render, so use it only for client-loaded content.
 */
export const useWide = () =>
  useSyncExternalStore(
    subscribe,
    () => window.matchMedia(query).matches,
    () => false
  );
