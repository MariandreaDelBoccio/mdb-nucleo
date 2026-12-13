import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  base: process.env.NODE_ENV === "production" ? "/mdb-nucleo/" : "/",
  plugins: [react()],
  server: { port: 5189, strictPort: true },
});
