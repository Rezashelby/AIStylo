import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import App from './App'
import { isPrebuilt } from '@/lib/prebuilt'
import './styles/global.css'

const root = document.getElementById('root')!
const app = (
  <React.StrictMode>
    {/* The page stays usable, and answers taps, while the next one is prepared. */}
    <BrowserRouter future={{ v7_startTransition: true }}>
      <App />
    </BrowserRouter>
  </React.StrictMode>
)

// Most pages arrive as finished HTML (scripts/prerender.mjs) and only need
// bringing to life. The rest, and `npm run dev`, start from an empty page.
if (isPrebuilt(root, window.location)) {
  ReactDOM.hydrateRoot(root, app)
} else {
  root.replaceChildren()
  ReactDOM.createRoot(root).render(app)
}
