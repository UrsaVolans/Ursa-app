import { QueryClient } from "@tanstack/react-query";
import { createRouter } from "@tanstack/react-router";
import { setupRouterSsrQueryIntegration } from "@tanstack/react-router-ssr-query";
import { routeTree } from "./routeTree.gen";

export function getRouter() {
  // Свой кэш на каждый запрос к серверу и один на вкладку браузера.
  const queryClient = new QueryClient();
  // Без scrollRestoration: иначе при возврате на раздел нижней панелью
  // восстанавливается прежняя прокрутка, а в прототипе раздел открывается сверху (#253).
  const router = createRouter({ routeTree, context: { queryClient }, scrollRestoration: false });
  // Данные, загруженные на сервере, сразу попадают в кэш браузера — без второй загрузки.
  setupRouterSsrQueryIntegration({ router, queryClient });
  return router;
}
