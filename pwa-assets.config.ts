import { defineConfig, minimal2023Preset } from '@vite-pwa/assets-generator/config';

export default defineConfig({
  headLinkOptions: { preset: '2023' },
  preset: {
    ...minimal2023Preset,
    // The artwork is full-bleed navy, so no padding is needed for maskable/apple icons.
    maskable: {
      ...minimal2023Preset.maskable,
      padding: 0,
      resizeOptions: { background: '#13244A' },
    },
    apple: { ...minimal2023Preset.apple, padding: 0, resizeOptions: { background: '#13244A' } },
  },
  images: ['public/icon.svg'],
});
