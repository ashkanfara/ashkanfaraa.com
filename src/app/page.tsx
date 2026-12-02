import type { Metadata } from 'next'
import Image from 'next/image'
import { DiscoveryAttribution, DiscoveryForm, DiscoveryLink } from '@/components/sections/DiscoveryForm'
import { ConsultingWorkflow } from '@/components/sections/ConsultingWorkflow'
import { getDiscoveryBookingUrl } from '@/lib/discovery-booking'
import styles from './consulting.module.css'

export const metadata: Metadata = {
  title: 'Ashkan Faraa | AI Consulting & Business Automation',
  description: 'Find where repetitive work costs your team time and what is worth automating. Book a free, no-obligation 20-minute workflow review.',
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
            <h1 id="hero-title">What is manual work<br /><em>costing you?</em></h1>
            <p className={styles.lead}>Every week, your team spends time copying information and chasing handoffs. In 20 minutes, we’ll find where that time goes and what’s worth fixing first.</p>
            <div className={styles.actions}>
              <DiscoveryLink>Book a free workflow review</DiscoveryLink>
              <a className={styles.textLink} href="#approach">See what you could change</a>
            </div>
            <p className={styles.heroNote}>20 minutes with Ashkan · No obligation</p>
          </div>
          <figure className={styles.portrait}>
            <Image src="/images/portrait.jpg" alt="Ashkan Faraa seated in his study" fill preload sizes="(max-width: 760px) calc(100vw - 36px), (max-width: 1250px) 54vw, 685px" />
            <figcaption><strong>Ashkan Faraa</strong><span>AI consultant · Melbourne</span></figcaption>
          </figure>
        </section>

        <section id="opportunities" className={styles.opportunityStrip} aria-label="What you can automate">
          <p>Fix the recurring bottleneck<span>Workflow design</span></p>
          <p>Enter information once<span>Systems integration</span></p>
          <p>Handle more work with the same team<span>Automation with human approval</span></p>
        </section>

        <section id="approach" className={styles.approach} aria-labelledby="approach-title">
          <div className={styles.sectionIntro}>
            <h2 id="approach-title">Give your team room to take on more.</h2>
          </div>
          <ConsultingWorkflow />
        </section>

        <section id="work" className={styles.work} aria-labelledby="work-title">
          <div className={styles.measureIntro}>
            <p className={styles.eyebrow}>On your free call</p>
            <h2 id="work-title">Find the first fix worth making.</h2>
            <p>Bring one task your team repeats. We’ll estimate what it costs in time and what could change. If building a solution makes sense, I can design it, connect your tools and test it with your team.</p>
          </div>
          <dl className={styles.measurements}>
            <div><dt>Time you could get back</dt><dd>Estimate the hours spent on one recurring process.</dd></div>
            <div><dt>What those hours cost</dt><dd>Translate the time into an estimate using your numbers.</dd></div>
            <div><dt>Capacity you could free up</dt><dd>Identify what to change first so the team can handle more work.</dd></div>
          </dl>
        </section>

        <section id="discovery" className={`${styles.discovery} ${styles.discoveryWithPhoto}`} aria-labelledby="discovery-title">
          <figure className={styles.discoveryPhoto}>
            <Image src="/images/card-consultation.png" alt="Ashkan Faraa writing in an open notebook at his desk" fill sizes="(max-width: 760px) calc(100vw - 60px), (max-width: 1250px) 40vw, 460px" />
          </figure>
          <div className={styles.discoveryCopy}>
            <p className={styles.eyebrow}>Free workflow review · 20 minutes</p>
            <h2 id="discovery-title">See what you could get back.</h2>
            <p>No obligation. You don’t need to know what to automate yet.</p>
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
