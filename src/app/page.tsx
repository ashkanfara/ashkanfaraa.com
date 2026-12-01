import type { Metadata } from 'next'
import Image from 'next/image'
import { DiscoveryForm } from '@/components/sections/DiscoveryForm'
import styles from './consulting.module.css'

export const metadata: Metadata = {
  title: 'Ashkan Faraa | AI Consulting & Workflow Automation',
  description: 'AI consulting and workflow automation for small and midsize businesses. Bring one repetitive process to a free 20-minute discovery call.',
}

const services = [
  ['Workflow assessment', 'Map where work gets stuck, what it costs, and which steps are worth automating. Leave with a prioritised first project.'],
  ['Implementation', 'Connect the tools your team already uses. Build and test a workflow with clear handoffs and human approval where it matters.'],
  ['Ongoing support', 'Monitor failures, review exceptions, and keep workflows working as your team and tools change.'],
]

export default function Home() {
  return (
    <main id="main-content" className={styles.page}>
      <div className={styles.shell}>
        <section className={styles.hero} aria-labelledby="hero-title">
          <div>
            <p className={styles.eyebrow}>AI consulting & workflow automation</p>
            <h1 id="hero-title">Give your team time <em>back.</em></h1>
            <p className={styles.lead}>I help small and midsize businesses automate repetitive work, from qualifying enquiries to moving information between the tools they already use.</p>
            <div className={styles.actions}>
              <a className={styles.button} href="#discovery">Request a free discovery call</a>
              <a className={styles.textLink} href="#work">See how it works</a>
            </div>
          </div>
          <figure className={styles.portrait}>
            <Image src="/images/portrait.jpg" alt="Ashkan Faraa" fill preload sizes="(max-width: 740px) 90vw, 420px" />
            <figcaption><strong>Ashkan Faraa</strong><span>Founder · Melbourne, Australia</span></figcaption>
          </figure>
        </section>

        <section id="approach" className={styles.section} aria-labelledby="services-title">
          <p className={styles.eyebrow}>Services</p>
          <h2 id="services-title">Start with one workflow.</h2>
          <div className={styles.services}>
            {services.map(([title, description]) => (
              <article key={title}><h3>{title}</h3><p>{description}</p></article>
            ))}
          </div>
        </section>

        <section id="work" className={styles.caseStudy} aria-labelledby="work-title">
          <div>
            <p className={styles.eyebrow}>Case study · Internal project</p>
            <h2 id="work-title">Routing enquiries from Instagram</h2>
            <p>People message my business about consultations and courses. The workflow handles approved keyword replies and routes other messages to a draft for review.</p>
          </div>
          <dl className={styles.workflow} aria-label="How the enquiry workflow works">
            <div><dt>Intake</dt><dd>Check incoming messages for approved keywords.</dd></div>
            <div><dt>Reply</dt><dd>Use a predefined response for known requests.</dd></div>
            <div><dt>Review</dt><dd>Queue other replies as drafts so a person can review them.</dd></div>
          </dl>
        </section>

        <section id="discovery" className={styles.discovery} aria-labelledby="discovery-title">
          <div>
            <p className={styles.eyebrow}>Free 20-minute call</p>
            <h2 id="discovery-title">Which task would you take off your team’s plate?</h2>
            <p>Bring one recurring task. We’ll discuss how it works today, where it gets stuck, and whether automation is worth exploring.</p>
            <p>Share a few details and I’ll follow up by email to arrange a time.</p>
            <div className={styles.discoveryPhoto}>
              <Image src="/images/card-consultation.png" alt="Ashkan Faraa reviewing notes at his desk" fill sizes="(max-width: 740px) 90vw, 420px" />
            </div>
          </div>
          <DiscoveryForm />
        </section>

        <footer className={styles.footer}>
          <span>Ashkan Faraa</span>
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
