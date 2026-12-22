const fs = require('node:fs'),
  assert = require('node:assert'),
  path = require('node:path')
const read = (f) => fs.readFileSync(path.join(__dirname, '../public', f), 'utf8')
const assets = {}
function asset(f) {
  if (!assets[f]) {
    const kind = { svg: 'svg+xml', webp: 'webp', jpg: 'jpeg', png: 'png', jpeg: 'jpeg' }[
      f.split('.').at(-1)
    ]
    assets[f] =
      'data:image/' +
      kind +
      ';base64,' +
      fs.readFileSync(path.join(__dirname, '../public', f)).toString('base64')
  }
  return assets[f]
}
let html = read('society.html')
  .replace(
    '<link rel="stylesheet" href="style.css">',
    () => '<style>' + read('style.css') + '</style>',
  )
  .replace(/<script src="([^"]+)"><\/script>/g, (_, s) => '<script>\n' + read(s) + '\n</script>')
  .replace(/(?:photos|assets)\/[\w.-]+/g, asset)
assert(!html.includes('assets/'))
assert(!html.includes('<script src='))
const code = Array.from(html.matchAll(/<script>([\s\S]*?)<\/script>/g), (x) => x[1]).join('\n;\n')
new Function(code)
assert(!code.includes('fetch('))
assert(!html.includes('Projectus'))
fs.writeFileSync(path.resolve(process.argv[2] || 'Project-X-Edition.html'), html)
console.log('Standalone verified', Object.keys(assets), html.length)
