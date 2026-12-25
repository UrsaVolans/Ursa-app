// "Back" of a page: the previous screen, or `home` when the page was opened by its address.
import { useCanGoBack, useNavigate, useRouter } from "@tanstack/react-router";
import { useCallback } from "react";

export function useGoBack(home: "/" | "/menu" | "/projects" | "/spheres") {
  const router = useRouter();
  const navigate = useNavigate();
  const canGoBack = useCanGoBack();
  return useCallback(() => {
    if (canGoBack) router.history.back();
    else void navigate({ to: home });
  }, [canGoBack, router, navigate, home]);
}
