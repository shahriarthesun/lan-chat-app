import { defineConfig } from 'vite';
import angular from '@analogjs/vite-plugin-angular';

export default defineConfig({
  plugins: [angular()],
  server: {
    host: "0.0.0.0",
    port: 4200,
    https: {
      cert: "./ssl/cert.pem",
      key: "./ssl/key.pem",
    },
    allowedHosts: [
      "chat.local",
      "localhost",
      "127.0.0.1",
      "::1"
    ]
  }
});
