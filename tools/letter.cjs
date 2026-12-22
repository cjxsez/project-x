const fs = require('fs')
const pen = fs.readFileSync('public/assets/wordmark.svg', 'utf8')
const strokes = [...pen.matchAll(/<path transform="translate\((\d+) 0\)" d="([^"]+)"/g)].map(
  (x) => [Number(x[1]), x[2]],
)
strokes.splice(4, 0, [26, 'M296.7 49a13.8 13.8 0 1 0 27.6 0a13.8 13.8 0 1 0 -27.6 0Z'])
fs.writeFileSync('public/letter.js', 'const letter=' + JSON.stringify(strokes) + ';\n')
