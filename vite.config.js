import {defineConfig} from 'vite'

// Isolate the local, entirely self-hosted game for the dedicated high-
// resolution simulation clock. Static hosts can also use timer mode.
const headers={
  'Cross-Origin-Opener-Policy':'same-origin',
  'Cross-Origin-Embedder-Policy':'require-corp'
}
export default defineConfig({
  server:{headers},
  preview:{headers},
  build:{chunkSizeWarningLimit:1150}
})
