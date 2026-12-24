import '@fontsource-variable/schibsted-grotesk/index.css'
import './styles.css'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App'
import type { Backend } from './data/backend'
import { demoBackend } from './data/demoBackend'
import { supabaseBackend } from './data/supabaseBackend'

function chooseBackend(): Backend | null {
  const { VITE_DEMO, VITE_SUPABASE_URL, VITE_SUPABASE_KEY } = import.meta.env
  if (VITE_DEMO === 'true') return demoBackend()
  if (VITE_SUPABASE_URL && VITE_SUPABASE_KEY) return supabaseBackend(VITE_SUPABASE_URL, VITE_SUPABASE_KEY)
  return null
}

const backend = chooseBackend()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {backend ? (
      <App backend={backend} />
    ) : (
      <main className="gate">
        <h1>Not connected yet</h1>
        <p>This app has no database address. Follow “Putting it online” in the README, then build it again.</p>
      </main>
    )}
  </StrictMode>,
)
