import type { Metadata } from 'next'
import './globals.css'

export const metadata: Metadata = {
  title: 'Krüger Toledo Advocacia | Diagnóstico de Dívidas',
  description: 'Em 10 segundos faremos um diagnóstico se a sua dívida pode ser reduzida em até 90%',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR">
      <body>{children}</body>
    </html>
  )
}
