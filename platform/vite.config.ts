import { defineConfig } from "vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import viteReact from "@vitejs/plugin-react";

export default defineConfig({
  server: { port: 3000 },
  resolve: { tsconfigPaths: true },
  // Плагин React должен идти после плагина Start
  plugins: [tanstackStart(), viteReact()],
});
