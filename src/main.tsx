import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import { initialEdition } from './TypeStudy'

document.documentElement.dataset.cut = initialEdition()
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
