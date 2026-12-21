import { createApp } from 'vue'
import App from './App.vue'
import router from './router'
import './styles/tokens.css'
import './styles/paper.css'
import './styles/imprint.css'

const imprint = document.getElementById('imprint')
const title = imprint.querySelector('span')
const letters = Array.from(title.textContent)
title.style.setProperty('--last', letters.length - 1)
title.replaceChildren(...letters.map((letter, index) => {
  const type = document.createElement('span')
  type.textContent = letter
  type.style.setProperty('--index', index)
  return type
}))
const tokens = getComputedStyle(document.documentElement)
function waitFor(token) {
  // 빌드에서 800ms가 .8s로 압축되어도 타이머에는 밀리초를 전달한다.
  const raw = tokens.getPropertyValue(token).trim()
  const ms = parseFloat(raw) * (raw.endsWith('ms') ? 1 : 1000)
  return new Promise(resolve => setTimeout(resolve, ms))
}
let observer
const ready = new Promise(resolve => {
  observer = new MutationObserver(() => {
    if (document.querySelector('#app [data-state]:not([data-state="loading"])')) resolve()
  })
  observer.observe(document.getElementById('app'), { childList: true, subtree: true, attributes: true })
  waitFor('--data-wait').then(resolve)
})
Promise.all([
  ready, waitFor('--draw'),
  Promise.race([document.fonts.load(['--fw-heading', '--fs-display', '--font-title'].map(t => tokens.getPropertyValue(t)).join(' '), '주간').catch(() => {}), waitFor('--font-wait')]),
]).then(async () => {
  observer.disconnect()
  imprint.classList.add('lift')
  await Promise.allSettled(imprint.getAnimations().map(animation => animation.finished))
  imprint.remove()
})

createApp(App).use(router).mount('#app')
