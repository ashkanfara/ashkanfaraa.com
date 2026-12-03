import type { Metadata } from 'next'
import { DiscoveryAttribution, DiscoveryLink } from '@/components/sections/DiscoveryForm'
import { getDiscoveryBookingUrl } from '@/lib/discovery-booking'
import styles from '@/app/consulting.module.css'

export const metadata: Metadata = {
  title: 'Customer Enquiry Automation Melbourne | Ashkan Faraa',
  description: 'Bring website and Instagram enquiries together, reply to common questions and get urgent requests to the right person. Book a free 20-minute review.',
}

export default function EnquiryAutomationPage() {
  const bookingUrl = getDiscoveryBookingUrl() ?? undefined
  const contact = <DiscoveryLink bookingUrl={bookingUrl}>
    {bookingUrl ? 'Book a free 20-minute enquiry review' : 'Request a free 20-minute enquiry review'}
  </DiscoveryLink>

  return (
    <main id="main-content" className={styles.page}>
      <DiscoveryAttribution />
      <div className={styles.shell}>
        <section className={styles.section}>
          <p className={styles.eyebrow}>For Melbourne service businesses</p>
          <h1 className={styles.prepTitle}>Keep customer enquiries from slipping through.</h1>
          <p>Bring website and Instagram enquiries into one inbox. Give routine questions an approved reply and get urgent or unusual requests to the right person.</p>
          {bookingUrl ? contact : <a className={styles.button} href="/#discovery">Request a free 20-minute enquiry review</a>}
        </section>
        <section className={styles.section}>
          <h2>What a first project could include</h2>
          <ol className={styles.workflow}>
            <li><strong>Collect enquiries</strong><span>Bring website requests and Instagram messages into one place.</span></li>
            <li><strong>Answer common questions</strong><span>Use replies your team has approved for questions you hear every week.</span></li>
            <li><strong>Hand over urgent requests</strong><span>Notify the right person and give them the details they need to follow up.</span></li>
          </ol>
        </section>
        <section className={styles.section}>
          <h2>See the Instagram workflow I built</h2>
          <p>I built it for my own business to answer common consultation and course enquiries. Questions outside the approved replies go to a person for review.</p>
          <a className={styles.textLink} href="/#demo-dm-inbox">Open the interactive walkthrough</a>
        </section>
        <section className={styles.section}>
          <h2>Start with one delayed or missed enquiry</h2>
          <p>In 20 minutes, we’ll identify what’s worth fixing first and what it would take to build.</p>
          {bookingUrl ? contact : <a className={styles.button} href="/#discovery">Request a free 20-minute enquiry review</a>}
        </section>
      </div>
    </main>
  )
}
