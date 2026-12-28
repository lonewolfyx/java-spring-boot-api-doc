import tailwindcss from '@tailwindcss/vite'

export default defineNuxtConfig({
  compatibilityDate: '2025-07-15',
  devtools: { enabled: false },
  modules: ['shadcn-nuxt'],
  shadcn: { prefix: 'Ui', componentDir: '@/components/ui' },
  css: ['~/assets/css/main.css'],
  vite: { plugins: [tailwindcss()] },
  hooks: {
    'vite:extendConfig'(config) {
      // Nuxt 4.7 still supplies Vite's old CSS sourcemap option.
      if (config.css?.devSourcemap === undefined) return
      const sourcemap = config.dev?.sourcemap
      if (typeof sourcemap !== 'boolean') {
        Object.assign(config, { dev: { ...config.dev, sourcemap: { css: config.css.devSourcemap, ...sourcemap } } })
      }
      delete config.css.devSourcemap
    },
  },
  app: {
    head: {
      htmlAttrs: { lang: 'zh-CN' },
      link: [{ rel: 'icon', href: '/leaf.svg' }],
    },
  },
})
