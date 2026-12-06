import { createContext, useContext, useEffect, type ReactNode } from 'react';

/** Lets a page put its own buttons into the header bar (a back button, settings). */
export const HeaderBarContext = createContext<(bar: ReactNode) => void>(() => {});

/** Shows `bar` in the header while the calling component is mounted; `deps` decide when it changes. */
export const useHeaderBar = (bar: ReactNode, deps: unknown[]) => {
  const setBar = useContext(HeaderBarContext);
  useEffect(() => {
    setBar(bar);
    return () => setBar(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
};
