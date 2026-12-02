import type { Metadata } from 'next'
import Image from 'next/image'
import { DiscoveryAttribution, DiscoveryForm, DiscoveryLink } from '@/components/sections/DiscoveryForm'
import { ConsultingWorkflow } from '@/components/sections/ConsultingWorkflow'
import { getDiscoveryBookingUrl } from '@/lib/discovery-booking'
import styles from './consulting.module.css'

export const metadata: Metadata = {
  title: 'Ashkan Faraa | AI Consulting & Business Automation',
  description: 'Practical AI and automation for teams that want to spend less time on admin. Book a free 20-minute discovery call.',
}

const ideas = [
  ['Clinic paperwork', 'Send contracts and track missing signatures.'],
  ['Delivery assignments', 'See who owns each job and what happened last.'],
  ['Renovation approvals', 'Keep decisions and changes with the job.'],
]

export default function Home() {
  const bookingUrl = getDiscoveryBookingUrl()
  const callLabel = bookingUrl ? 'Book my free call' : 'Request a free call'

  return (
    <main id="main-content" className={styles.page}>
      <DiscoveryAttribution />
      <div className={styles.shell}>
        <section className={styles.hero} aria-labelledby="hero-title">
          <div className={styles.heroCopy}>
            <p className={styles.eyebrow}>AI consulting &amp; automation</p>
            <h1 id="hero-title">Less busywork.<br /><em>More business.</em></h1>
            <p className={styles.lead}>Automate enquiries, follow-ups and everyday admin.</p>
            <div className={styles.actions}>
              <DiscoveryLink>{callLabel}</DiscoveryLink>
              <a className={styles.textLink} href="#approach">See a workflow in action</a>
            </div>
          </div>
          <figure className={styles.portrait}>
            <Image src="/images/portrait.jpg" alt="Ashkan Faraa seated in his study" fill preload sizes="(max-width: 760px) calc(100vw - 36px), (max-width: 1250px) 54vw, 685px" />
            <figcaption><strong>Ashkan Faraa</strong><span>AI consultant · Melbourne</span></figcaption>
          </figure>
        </section>

        <section id="opportunities" className={styles.opportunityStrip} aria-label="What you can automate">
          <p>Faster replies<span>Enquiries &amp; follow-ups</span></p>
          <p>Less manual admin<span>Documents &amp; approvals</span></p>
          <p>Tools that work together<span>Data entry &amp; reporting</span></p>
        </section>

        <section id="approach" className={styles.approach} aria-labelledby="approach-title">
          <div className={styles.sectionIntro}>
            <h2 id="approach-title">Start with one workflow.</h2>
          </div>
          <ConsultingWorkflow />
        </section>

        <section id="work" className={styles.work} aria-labelledby="work-title">
          <h2 id="work-title">What this looks like.</h2>
          <article className={styles.featuredWork}>
            <div>
              <p className={styles.eyebrow}>Built for my business</p>
              <h3>Instagram enquiries</h3>
              <p>Routine replies go out from approved templates. Your team reviews the rest.</p>
            </div>
            <ol className={styles.branch} aria-label="Instagram enquiry routing">
              <li>Incoming message</li>
              <li><span>Known question</span>Approved reply</li>
              <li><span>Needs judgement</span>Draft for review</li>
            </ol>
          </article>
          <div className={styles.examples}>
            <p className={styles.eyebrow}>Illustrative examples</p>
            <ul>
              {ideas.map(([title, description]) => (
                <li key={title}><strong>{title}</strong><span>{description}</span></li>
              ))}
            </ul>
          </div>
        </section>

        <section id="discovery" className={`${styles.discovery} ${styles.discoveryWithPhoto}`} aria-labelledby="discovery-title">
          <figure className={styles.discoveryPhoto}>
            <Image src="/images/card-consultation.png" alt="Ashkan Faraa writing in an open notebook at his desk" fill sizes="(max-width: 760px) calc(100vw - 60px), (max-width: 1250px) 40vw, 460px" />
          </figure>
          <div className={styles.discoveryCopy}>
            <p className={styles.eyebrow}>Free discovery call · 20 minutes</p>
            <h2 id="discovery-title">Bring me one task.</h2>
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
