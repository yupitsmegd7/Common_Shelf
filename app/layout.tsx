import { brand } from '@/lib/books'
import type { Metadata } from 'next'
import './globals.css'
export const metadata: Metadata = {
  title: brand + ' · A meeting place for readers',
  description: 'Find someone to discuss a book with, join a reading circle or pitch a literary project.',
}
export default function Root({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body>{children}</body>
    </html>
  )
}
