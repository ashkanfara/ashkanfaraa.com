import type { Metadata } from 'next'
import Image from 'next/image'
import { DiscoveryAttribution, DiscoveryForm, DiscoveryLink } from '@/components/sections/DiscoveryForm'
import { ConsultingShowcase } from '@/components/sections/ConsultingShowcase'
import { ConsultingWorkflow } from '@/components/sections/ConsultingWorkflow'
import { getDiscoveryBookingUrl } from '@/lib/discovery-booking'
import styles from './consulting.module.css'

export const metadata: Metadata = {
  title: 'Ashkan Faraa | Technology Consultant',
  description: 'Technology consulting, websites and apps, and AI automation for growing businesses. Book a free 20-minute workflow review.',
}

const businessExamples = [
  ['Consulting firms', 'Turn a new enquiry into a brief, assign the next step and prepare a proposal for review.'],
  ['Migration practices', 'Collect documents, flag what’s missing and keep case officers in charge of decisions.'],
  ['Creators & Instagram businesses', 'Sort sponsorship enquiries, track commitments and route replies for approval.'],
  ['Construction teams', 'Turn site updates into actions and send variations to the right person for approval.'],
]

export default function Home() {
  const bookingUrl = getDiscoveryBookingUrl()

  return (
    <main id="main-content" className={styles.page}>
      <DiscoveryAttribution />
      <div className={styles.shell}>
        <section className={styles.hero} aria-labelledby="hero-title">
          <div className={styles.heroCopy}>
            <p className={styles.eyebrow}>AI automation · Websites &amp; apps · Business systems</p>
            <h1 id="hero-title">Take on more work<br /><em>without chasing every job.</em></h1>
            <p className={styles.lead}>I’ve built tools and automations for businesses that needed to get work out of inboxes and spreadsheets. I build websites, apps and connected systems that help your team serve more customers with less admin.</p>
            <div className={styles.actions}>
              <DiscoveryLink>Book a free workflow review</DiscoveryLink>
              <a className={styles.textLink} href="#approach">See how the work flows</a>
            </div>
            <p className={styles.heroNote}>20 minutes with Ashkan · No obligation</p>
          </div>
          <figure className={styles.portrait}>
            <Image src="/images/portrait.jpg" alt="Ashkan Faraa seated in his study" fill preload sizes="(max-width: 760px) calc(100vw - 36px), (max-width: 1250px) 54vw, 685px" />
            <figcaption><strong>Ashkan Faraa</strong><span>Technology Consultant · Melbourne</span></figcaption>
          </figure>
        </section>

        <section id="opportunities" className={styles.services} aria-labelledby="services-title">
          <h2 id="services-title">Technology that makes work easier.</h2>
          <div className={styles.opportunityStrip}>
            <p>Technology consulting<span>Choose and set up the right platforms. Get help planning how your tools fit together.</span></p>
            <p>Websites &amp; business apps<span>Build a website, client portal or internal tool. Website builds can include technical SEO.</span></p>
            <p>AI &amp; workflow automation<span>Connect existing software and automate routine steps, with human approval where it matters.</span></p>
          </div>
        </section>

        <section id="approach" className={styles.approach} aria-labelledby="approach-title">
          <div className={styles.sectionIntro}>
            <h2 id="approach-title">Keep work moving as demand grows.</h2>
          </div>
          <ConsultingWorkflow />
        </section>

        <section className={styles.businessExamples} aria-labelledby="examples-title">
          <div>
            <p className={styles.eyebrow}>Ways to use AI and automation</p>
            <h2 id="examples-title">What does your team do over and over?</h2>
            <p>Start with work your team already understands. I can connect the tools, automate routine steps and build in a person’s approval where it matters.</p>
          </div>
          <ul>
            {businessExamples.map(([business, workflow]) => (
              <li key={business}><strong>{business}</strong><span>{workflow}</span></li>
            ))}
          </ul>
        </section>

        <ConsultingShowcase />

        <section id="work" className={styles.work} aria-labelledby="work-title">
          <div className={styles.measureIntro}>
            <p className={styles.eyebrow}>On your free call</p>
            <h2 id="work-title">Leave with a clear first step.</h2>
            <p>Bring a workflow that slows your team down or a tool you need. In 20 minutes, we’ll identify what to improve or build first and what it needs to do.</p>
          </div>
          <dl className={styles.measurements}>
            <div><dt>Agree the scope</dt><dd>If you choose to go ahead, we agree what the system should do before I build it.</dd></div>
            <div><dt>Test with your team</dt><dd>I test the build with your real examples and hand it over so your team knows how to use it.</dd></div>
          </dl>
        </section>

        <section id="discovery" className={`${styles.discovery} ${styles.discoveryWithPhoto}`} aria-labelledby="discovery-title">
          <figure className={styles.discoveryPhoto}>
            <Image src="/images/card-consultation.png" alt="Ashkan Faraa writing in an open notebook at his desk" fill sizes="(max-width: 760px) calc(100vw - 60px), (max-width: 1250px) 40vw, 460px" />
          </figure>
          <div className={styles.discoveryCopy}>
            <p className={styles.eyebrow}>Free workflow review · 20 minutes</p>
            <h2 id="discovery-title">Find what to build or improve first.</h2>
            <p>Share a process or project before you book so we can get straight to what would help your team.</p>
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
