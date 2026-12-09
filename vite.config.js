import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

export default defineConfig({
  plugins: [vue()],
  // 개발 중 API는 로컬 Gateway로
  server: { proxy: { '/api': 'http://localhost:8080' } },
})
