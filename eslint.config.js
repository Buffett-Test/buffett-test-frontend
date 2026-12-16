import js from '@eslint/js'
import vue from 'eslint-plugin-vue'
import globals from 'globals'

export default [
  { ignores: ['dist/', 'docs/', 'public/'] },
  js.configs.recommended,
  ...vue.configs['flat/recommended'],
  {
    languageOptions: { globals: { ...globals.browser } },
    rules: {
      // 리포트 토큰이 콘솔에 남지 않게 한다(AGENTS.md 핵심 규칙)
      'no-console': 'error',
      'no-unused-vars': ['error', { varsIgnorePattern: '^_' }],
      // 기존 코드 스타일(한 줄 속성 나열)을 유지한다. 서식은 검사 대상이 아니다
      'vue/max-attributes-per-line': 'off',
      'vue/singleline-html-element-content-newline': 'off',
      'vue/html-self-closing': 'off',
      'vue/html-indent': 'off',
      'vue/html-closing-bracket-newline': 'off',
      'vue/attributes-order': 'off',
      'vue/require-default-prop': 'off',
      'vue/first-attribute-linebreak': 'off',
    },
  },
  {
    files: ['**/*.test.js', 'vite.config.js', 'eslint.config.js', 'scripts/**', '.claude/**/*.mjs'],
    languageOptions: { globals: { ...globals.node } },
    rules: { 'no-console': 'off' },
  },
]
