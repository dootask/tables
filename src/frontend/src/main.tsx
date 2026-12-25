import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from '@/App'
import { PublicTablePage } from '@/components/PublicTablePage'
import { DooTaskProvider } from '@/lib/dootask'
import { LocaleProvider } from '@/lib/i18n'
import '@/styles.css'

function extractPublicShareToken(pathname: string): string | null {
  const match = pathname.match(/(?:^|\/apps\/tables)\/s\/([^/?#]+)/)
  return match?.[1] ? decodeURIComponent(match[1]) : null
}

const publicShareToken = extractPublicShareToken(window.location.pathname)

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <LocaleProvider>
      {publicShareToken ? (
        <PublicTablePage token={publicShareToken} />
      ) : (
        <DooTaskProvider>
          <App />
        </DooTaskProvider>
      )}
    </LocaleProvider>
  </StrictMode>,
)
