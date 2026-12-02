import type { Metadata } from 'next'
import { DiscoveryForm } from '@/components/sections/DiscoveryForm'
import styles from '@/app/consulting.module.css'

export const metadata: Metadata = {
  title: 'Prepare for your discovery call | Ashkan Faraa',
  robots: { index: false, follow: false },
}

export default function DiscoveryPreparationPage() {
  return (
    <main id="main-content" className={styles.page}>
      <div className={styles.shell}>
        <section className={`${styles.discovery} ${styles.preparation}`}>
          <div>
            <p className={styles.eyebrow}>Optional preparation</p>
            <h1 className={styles.prepTitle}>Before we meet</h1>
            <p>If you’ve booked a discovery call, share a little about the work you’d like to simplify. Your booking stands either way.</p>
          </div>
          <DiscoveryForm preparation />
        </section>
        <footer className={styles.footer}><a href="/">Back to AI consulting</a></footer>
      </div>
    </main>
  )
}
