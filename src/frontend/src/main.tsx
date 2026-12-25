import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from '@/App'
import { DooTaskProvider } from '@/lib/dootask'
import { LocaleProvider } from '@/lib/i18n'
import '@/styles.css'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <LocaleProvider>
      <DooTaskProvider>
        <App />
      </DooTaskProvider>
    </LocaleProvider>
  </StrictMode>,
)
