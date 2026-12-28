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
  // Keep the engine's immutable URL stable across road, car and shader
  // edits. The film, game and lab entries all use the same Three build.
  build:{
    chunkSizeWarningLimit:1150,
    rolldownOptions:{output:{
      codeSplitting:{groups:[{name:'three',test:/[\\/]node_modules[\\/]three[\\/]/}]}
    }}
  }
})
