import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import { publicResponse } from './src/mocks/public.js'
import { readFile } from 'node:fs/promises'
import { reportDemos } from './src/views/private/reportDemos.js'

const reports = '/api/evaluation/v1/reports/'
const example = new URL('../buffett-test-architecture/docs/architecture/examples/report-response.json', import.meta.url)

const previewReport = {
  name: 'preview-report',
  configureServer(server) {
    server.middlewares.use(async (req, res, next) => {
      if (!req.url.startsWith(reports)) return next()
      res.setHeader('Content-Type', 'application/json')
      res.setHeader('Cache-Control', 'no-store')
      // 합성 토큰: demo(원본), demo-2·demo-3·demo-long(변형, 개선계획 M2), demo-error(서버 오류). 그 밖은 404
      const token = req.url.slice(reports.length)
      if (token === 'demo-error') {
        res.statusCode = 500
        return res.end('{}')
      }
      if (!/^demo(-2|-3|-long)?$/.test(token)) {
        res.statusCode = 404
        return res.end('{"error":"REPORT_NOT_FOUND"}')
      }
      try {
        res.end(JSON.stringify(reportDemos(JSON.parse(await readFile(example, 'utf8')))[token]))
      } catch {
        res.statusCode = 500
        res.end('{}')
      }
    })
  },
}

const previewPublic = {
  name: 'preview-public',
  configureServer(server) {
    if (process.env.PUBLIC_API === 'gateway') return
    const prefix = '/api/data/v1/public/'
    server.middlewares.use((req, res, next) => {
      if (req.method !== 'GET' || !req.url.startsWith(prefix)) return next()
      const [status, data] = publicResponse(req.url.slice(prefix.length))
      res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' })
      res.end(JSON.stringify(data))
    })
  },
}

export default defineConfig({
  plugins: [vue(), previewReport, previewPublic],
  // 개발 중 API는 로컬 Gateway로
  server: { proxy: { '/api': 'http://localhost:8080' } },
  test: { environment: 'jsdom', include: ['src/**/*.test.js'] },
})
