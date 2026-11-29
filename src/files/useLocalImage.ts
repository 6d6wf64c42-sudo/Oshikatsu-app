import { useEffect, useState } from 'react';

import { resolveDisplayUri, subscribeMedia } from './mediaStore';

export function useLocalImage(path: string | null | undefined): string | null {
  const [loaded, setLoaded] = useState<{ path: string; uri: string | null } | null>(null);
  const [revision, setRevision] = useState(0);

  useEffect(() => subscribeMedia(() => setRevision((value) => value + 1)), []);

  useEffect(() => {
    if (!path) return;
    let cancelled = false;
    resolveDisplayUri(path)
      .then((next) => {
        if (!cancelled) setLoaded({ path, uri: next });
      })
      .catch(() => {
        if (!cancelled) setLoaded({ path, uri: null });
      });
    return () => {
      cancelled = true;
    };
  }, [path, revision]);

  if (!path || loaded?.path !== path) return null;
  return loaded.uri;
}
