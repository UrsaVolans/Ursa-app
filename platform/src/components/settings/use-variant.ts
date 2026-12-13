// Хук варианта (src/lib/variants.ts): читает localStorage и обновляется сразу, когда вариант
// сменили в «Настройках» этой вкладки или на другой вкладке. На сервере — запасной вариант.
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
