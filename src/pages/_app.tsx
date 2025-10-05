import '@/styles/globals.css'
import type { AppProps } from 'next/app'
import { ChatHistoryProvider } from '@/hooks/useChatHistory'
import { ThemeProvider } from '@/hooks/useTheme'
import ErrorBoundary from '@/components/ErrorBoundary'

export default function App({ Component, pageProps }: AppProps) {
  return (
    <ErrorBoundary>
      <ThemeProvider>
        <ChatHistoryProvider>
          <Component {...pageProps} />
        </ChatHistoryProvider>
      </ThemeProvider>
    </ErrorBoundary>
  )
}
