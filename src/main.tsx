import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/ibm-plex-sans'
import '@fontsource/ibm-plex-mono/400.css'
import './index.css'
import './styles/palette.css'
import './styles/brixy.css'
import './styles/entry.css'
import App from './App.tsx'
import { bootstrapWorld } from './core/runtime.ts'

bootstrapWorld()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
