import { defineConfig } from "vite";

// Two pages: the public demo form (index.html) and the private portal of signed artists (artista.html).
export default defineConfig({
  build: {
    rollupOptions: { input: { main: "index.html", artista: "artista.html" } },
  },
});
