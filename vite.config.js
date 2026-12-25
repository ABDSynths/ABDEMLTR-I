import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import { createSynthViteConfig } from '../ABDShared/Components/StandaloneHost/createSynthViteConfig.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig(createSynthViteConfig({
  synthRoot: __dirname,
  devPort: 5368,
  bankModelId: 'emu-emulator1',
  sharedAssets: [
    'models/emu-emulator1.webp',
    'backgrounds/bg_tile512.webp',
  ],
}));
