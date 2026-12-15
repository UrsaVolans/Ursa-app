// Variant hook (src/lib/variants.ts): reads localStorage and updates live across settings changes
// in the current or sibling tabs; returns the default during SSR.
import { useCallback, useSyncExternalStore } from "react";
import {
  readVariant,
  VARIANT_EVENT,
  VARIANTS,
  type VariantName,
  type VariantValue,
  writeVariant,
} from "~/lib/variants";

function subscribe(cb: () => void) {
  window.addEventListener(VARIANT_EVENT, cb);
  window.addEventListener("storage", cb);
  return () => {
    window.removeEventListener(VARIANT_EVENT, cb);
    window.removeEventListener("storage", cb);
  };
}

export function useVariant<N extends VariantName>(name: N) {
  const value = useSyncExternalStore(
    subscribe,
    () => readVariant(name),
    () => VARIANTS[name].fallback as VariantValue<N>,
  );
  const set = useCallback((v: VariantValue<N>) => writeVariant(name, v), [name]);
  return [value, set] as const;
}
