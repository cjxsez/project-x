// Exercise relative paths as if the site were hosted in a subdirectory.
import assert from 'node:assert/strict'
import { readFileSync, statSync } from 'node:fs'
const root = new URL('../dist/', import.meta.url)
const checked = new Set()
function check(file) {
  const target = new URL(file, root)
  if (target.pathname.endsWith('/')) target.pathname += 'index.html'
  assert(target.href.startsWith(root.href), 'Path outside the build: ' + target.href)
  assert(statSync(target).size > 0, 'Empty file: ' + target.href)
  checked.add(target.href)
  return target
}
for (const entry of [
  'index.html',
  'letter/index.html',
  'letter/type.html',
  'society.html',
  'ink/index.html',
  'letter/post.css',
  'letter/editions.css',
  'letter/proof.css',
  'style.css',
]) {
  const file = check(entry)
  const source = readFileSync(file, 'utf8')
  if (entry.startsWith('letter/') && entry.endsWith('.html')) {
    assert.equal(source.includes('data-type-study'), entry === 'letter/type.html')
    assert.match(source, /<div id="root">/)
    assert.match(source, /<script type="module"[^>]+src="[^"]+\.js"/)
  }
  const refs = entry.endsWith('.html') ? /(?:href|src)="([^"]+)"/g : /url\(["']?([^"')]+)["']?\)/g
  for (const [, ref] of source.matchAll(refs)) {
    if (/^(?:#|data:|https?:)/.test(ref)) continue
    check(new URL(ref, file))
  }
}
for (const asset of [
  'ink/start.png',
  'letter/media/licences.txt',
  'letter/media/private-post.webp',
  'letter/media/seal.webp',
])
  check(asset)
console.log('Verified', checked.size, 'production files across all five entry pages.')
