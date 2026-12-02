import type { Metadata } from 'next'
import Image from 'next/image'
import { DiscoveryAttribution, DiscoveryForm, DiscoveryLink } from '@/components/sections/DiscoveryForm'
import { ConsultingWorkflow } from '@/components/sections/ConsultingWorkflow'
import { getDiscoveryBookingUrl } from '@/lib/discovery-booking'
import styles from './consulting.module.css'

export const metadata: Metadata = {
  title: 'Ashkan Faraa | AI Consulting & Business Automation',
  description: 'Business systems design and implementation. Connect your people, tools and teams so work moves from sale to delivery.',
}

export default function Home() {
  const bookingUrl = getDiscoveryBookingUrl()

  return (
    <main id="main-content" className={styles.page}>
      <DiscoveryAttribution />
      <div className={styles.shell}>
        <section className={styles.hero} aria-labelledby="hero-title">
          <div className={styles.heroCopy}>
            <p className={styles.eyebrow}>AI consulting &amp; automation</p>
            <h1 id="hero-title">Make work flow<br /><em>across your business.</em></h1>
            <p className={styles.lead}>I design and build the systems that move work between your people, tools and teams.</p>
            <div className={styles.actions}>
              <DiscoveryLink>Tell me what’s slowing you down</DiscoveryLink>
              <a className={styles.textLink} href="#approach">See how the handoff works</a>
            </div>
          </div>
          <figure className={styles.portrait}>
            <Image src="/images/portrait.jpg" alt="Ashkan Faraa seated in his study" fill preload sizes="(max-width: 760px) calc(100vw - 36px), (max-width: 1250px) 54vw, 685px" />
            <figcaption><strong>Ashkan Faraa</strong><span>AI consultant · Melbourne</span></figcaption>
          </figure>
        </section>

        <section id="opportunities" className={styles.opportunityStrip} aria-label="What you can automate">
          <p>Connect your systems<span>Sales, delivery and finance</span></p>
          <p>Build in human approval<span>Decisions stay with the right people</span></p>
          <p>Make work visible<span>Track owners, status and exceptions</span></p>
        </section>

        <section id="approach" className={styles.approach} aria-labelledby="approach-title">
          <div className={styles.sectionIntro}>
            <h2 id="approach-title">From approved quote to invoice.</h2>
          </div>
          <ConsultingWorkflow />
        </section>

        <section id="work" className={styles.work} aria-labelledby="work-title">
          <div className={styles.measureIntro}>
            <p className={styles.eyebrow}>How we work</p>
            <h2 id="work-title">Agree on what better means.</h2>
            <p>We map the work as it happens today and choose what to measure before I build. Then we test the new process with your team.</p>
          </div>
          <dl className={styles.measurements}>
            <div><dt>Time to start</dt><dd>From quote approval to a job ready for delivery.</dd></div>
            <div><dt>Repeat data entry</dt><dd>How often your team copies the same information between tools.</dd></div>
          </dl>
        </section>

        <section id="discovery" className={`${styles.discovery} ${styles.discoveryWithPhoto}`} aria-labelledby="discovery-title">
          <figure className={styles.discoveryPhoto}>
            <Image src="/images/card-consultation.png" alt="Ashkan Faraa writing in an open notebook at his desk" fill sizes="(max-width: 760px) calc(100vw - 60px), (max-width: 1250px) 40vw, 460px" />
          </figure>
          <div className={styles.discoveryCopy}>
            <p className={styles.eyebrow}>Free discovery call · 20 minutes</p>
            <h2 id="discovery-title">Where does work get stuck?</h2>
            <DiscoveryForm bookingUrl={bookingUrl ?? undefined} />
          </div>
        </section>

        <footer className={styles.footer}>
          <strong>Ashkan Faraa</strong>
          <nav aria-label="Other services">
            <a href="/fa" lang="fa" hrefLang="fa">فارسی</a>
            <a href="/en/consultation">Private strategy sessions</a>
            <a href="/en/course">Migration course</a>
            <a href="mailto:info@ashkanfaraa.com">Email</a>
          </nav>
        </footer>
      </div>
    </main>
  )
}
