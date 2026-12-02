import type { Metadata } from 'next'
import { DiscoveryForm } from '@/components/sections/DiscoveryForm'
import { getDiscoveryBookingUrl } from '@/lib/discovery-booking'
import styles from '@/app/consulting.module.css'

export const metadata: Metadata = {
  title: 'Before you book | Ashkan Faraa',
  description: 'Answer a few questions about your business before choosing a discovery call time.',
  robots: { index: false, follow: false },
}

export default function DiscoveryIntakePage() {
  return (
    <main id="main-content" className={styles.page}>
      <div className={styles.shell}>
        <section className={styles.discovery} aria-labelledby="intake-title">
          <div>
            <p className={styles.eyebrow}>Before booking</p>
            <h1 id="intake-title" className={styles.prepTitle}>Tell me about your work.</h1>
            <p>Answer a few questions about your business and the work you want to improve. After you submit, the calendar will open so you can choose a time.</p>
          </div>
          <DiscoveryForm intake bookingUrl={getDiscoveryBookingUrl() ?? undefined} />
        </section>
        <footer className={styles.footer}><a href="/">Back to technology consulting</a></footer>
      </div>
    </main>
  )
}
