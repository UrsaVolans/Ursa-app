// Cover image tone (light/dark) and load-error tracking — resolved asynchronously without setState on effect start.
import { useEffect, useState } from "react";
import { coverTone } from "~/lib/cover";

export function useCoverTone(src: string | null | undefined): {
  light: boolean;
  failed: boolean;
} {
  const [state, setState] = useState<{ src: string; light: boolean; failed: boolean } | null>(null);

  useEffect(() => {
    if (!src) return;
    let cancelled = false;
    const img = new Image();
    img.onerror = () => {
      if (!cancelled) setState({ src, light: false, failed: true });
    };
    img.src = src;
    coverTone(src, (light) => {
      if (!cancelled) setState({ src, light, failed: false });
    });
    return () => {
      cancelled = true;
    };
  }, [src]);

  if (!src) return { light: false, failed: false };
  if (!state || state.src !== src) return { light: false, failed: false };
  return { light: state.light, failed: state.failed };
}
