import { StrictMode, useSyncExternalStore } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import Acceptance from './Acceptance'
import { AcceptancePreview } from './preview'
import { initialEdition, study } from './TypeStudy'

function watchHash(change: () => void) {
  window.addEventListener('hashchange', change)
  return () => window.removeEventListener('hashchange', change)
}
function edition() {
  if (!study && location.hash.startsWith('#accept=')) return Acceptance
  if (!study && location.hash === '#preview') return AcceptancePreview
  return App
}
function Router() {
  const Page = useSyncExternalStore(watchHash, edition)
  return <Page />
}

document.documentElement.dataset.cut = initialEdition()
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Router />
  </StrictMode>,
)
