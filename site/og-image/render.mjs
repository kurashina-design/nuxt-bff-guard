// Renders og-image.html to public/og-image.png (English) and public/og-image-ja.png.
// Run in site/: node og-image/render.mjs   Needs Google Chrome; set CHROME to its path elsewhere than macOS.
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const chrome = process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
const html = new URL('./og-image.html', import.meta.url)

for (const [lang, file] of [['en', 'og-image.png'], ['ja', 'og-image-ja.png']]) {
  const messages = JSON.parse(readFileSync(new URL(`../i18n/locales/${lang}.json`, import.meta.url), 'utf8'))
  const url = new URL(html)
  url.search = new URLSearchParams({ lang, title: messages.hero.title, tag: messages.build.title }).toString()
  const out = fileURLToPath(new URL(`../public/${file}`, import.meta.url))
  execFileSync(chrome, [
    '--headless', '--disable-gpu', '--hide-scrollbars', '--force-device-scale-factor=1',
    '--window-size=1200,630', `--screenshot=${out}`, url.href,
  ], { stdio: 'ignore' })
  console.log(`wrote ${out}`)
}
