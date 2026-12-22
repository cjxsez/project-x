const fs = require('fs')
const num = (v) => +v.toFixed(2)
let arms = [],
  back = [],
  front = []
for (let i = 0; i < 8; i++) {
  const a = ((i + 0.5) * Math.PI) / 4,
    c = Math.cos(a),
    s = Math.sin(a),
    x = num(c * 98),
    y = num(s * 35),
    r = num(19 + s * 3)
  const ball = '<circle cx="' + x + '" cy="' + y + '" r="' + r + '"/>'
  ;(s < 0 ? back : front).push(ball)
  arms.push('<path d="M' + num(x * 0.8) + ' ' + num(y * 0.81) + 'L0 0" stroke-width="6"/>')
}
const svg =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="-116 -57 232 114"><title>Project X</title><g fill="#000" stroke="#f6f6f6" stroke-width="4">' +
  back.join('') +
  arms.join('') +
  '<ellipse rx="68" ry="24" fill="none" stroke-width="12"/><ellipse rx="68" ry="24" fill="none" stroke="#000" stroke-width="4"/><circle r="17"/>' +
  front.join('') +
  '</g></svg>'
fs.writeFileSync('public/assets/crown.svg', svg)
