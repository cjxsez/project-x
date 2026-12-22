// The download is assembled locally using only bundled media.
async function readResource(path: string) {
  const res = await fetch(path)
  if (!res.ok) throw new Error('Missing letter resource: ' + path)
  return res
}
async function dataUrl(path: string) {
  const blob = await (await readResource(path)).blob()
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(blob)
  })
}
async function inlineStyles() {
  const [base, editions, licenses] = await Promise.all(
    ['post.css', 'editions.css', 'media/licences.txt'].map(async (path) =>
      (await readResource(path)).text(),
    ),
  )
  let css = base + '\n' + editions
  const paths = new Set([...css.matchAll(/url\(["']?(media\/[\w.-]+)["']?\)/g)].map((m) => m[1]))
  await Promise.all(
    Array.from(paths, async (path) => {
      const content = await dataUrl(path)
      css = css.replaceAll(path, content)
    }),
  )
  return css + '\n/* ' + licenses + ' */'
}
const printRules = `
body{background:#171514;margin:0}
#reply{display:block;--form:min(94vw,700px);width:100%;padding:0;--line:32px}
#reply .sheet{margin:2vh auto}
.written{display:block;white-space:pre-wrap;overflow-wrap:anywhere;min-height:64px;line-height:32px;font-style:normal;background:repeating-linear-gradient(transparent,transparent 31px,#82583144 31px,#82583144 32px);color:var(--ink)}
.sig{flex:1;overflow-wrap:anywhere;font:32px/1.5 var(--hand,Pen),cursive;border-bottom:1px solid #82583177}
#reply .sheet .return-address{display:flex;align-items:baseline;gap:.75em;color:var(--ink);font-style:italic;margin-top:.55em}
.return-address span{flex:1;min-width:0;overflow-wrap:anywhere;font-style:normal;line-height:1.6;border-bottom:1px solid #79563270}
@media print{*{print-color-adjust:exact;-webkit-print-color-adjust:exact}body{background:white}label{break-inside:avoid}}
`

export async function downloadLetter() {
  const sheet = document.querySelector<HTMLElement>('#reply .sheet')
  const symbols = document.querySelector('#keys')?.closest('svg')
  if (!sheet || !symbols) throw new Error('Letter is missing')
  const copy = sheet.cloneNode(true) as HTMLElement
  copy.querySelectorAll('.moving-ink').forEach((node) => node.remove())
  copy
    .querySelectorAll<HTMLInputElement | HTMLTextAreaElement>('input,textarea')
    .forEach((field) => {
      const writing = document.createElement('span')
      if (field.id === 'name') writing.className = 'sig'
      else if (field.id !== 'email') writing.className = 'written'
      writing.textContent = field.value
      field.replaceWith(writing)
    })
  copy.querySelectorAll('[style]').forEach((node) => node.removeAttribute('style'))
  const html = document.implementation.createHTMLDocument('Letter to Project X')
  html.documentElement.lang = 'en'
  html.documentElement.dataset.cut = document.documentElement.dataset.cut
  const encoding = html.createElement('meta')
  encoding.setAttribute('charset', 'utf-8')
  html.head.prepend(encoding)
  const viewport = html.createElement('meta')
  viewport.name = 'viewport'
  viewport.content = 'width=device-width,initial-scale=1'
  const style = html.createElement('style')
  style.textContent = (await inlineStyles()) + printRules
  html.head.append(viewport, style)
  const main = html.createElement('main')
  main.id = 'reply'
  main.append(copy)
  html.body.append(symbols.cloneNode(true), main)
  const link = document.createElement('a')
  link.download = 'Letter-to-Project-X.html'
  const file = new Blob(['<!DOCTYPE html>', html.documentElement.outerHTML], {
    type: 'text/html;charset=utf-8',
  })
  const url = URL.createObjectURL(file)
  link.href = url
  document.body.append(link)
  link.click()
  link.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 45000)
}
