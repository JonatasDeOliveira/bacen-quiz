// Copia o dataset (data/questions e data/edital) para public/data, para que o
// Vite sirva os JSONs e as imagens tanto no dev quanto no build. O workflow de
// deploy também faz essa cópia; rodar duas vezes é inofensivo.
import { cpSync, existsSync, mkdirSync, rmSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const repoRoot = resolve(here, '..', '..', '..')
const publicData = resolve(here, '..', 'public', 'data')

for (const dir of ['questions', 'edital']) {
  const src = resolve(repoRoot, 'data', dir)
  const dst = resolve(publicData, dir)
  if (!existsSync(src)) {
    console.warn(`[sync-data] origem ausente: ${src}`)
    continue
  }
  rmSync(dst, { recursive: true, force: true })
  mkdirSync(dst, { recursive: true })
  cpSync(src, dst, { recursive: true })
  console.log(`[sync-data] ${src} -> ${dst}`)
}
