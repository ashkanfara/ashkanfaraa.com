import type { Metadata } from 'next'
import Image from 'next/image'
import { DiscoveryAttribution, DiscoveryForm, DiscoveryLink } from '@/components/sections/DiscoveryForm'
import { ConsultingWorkflow } from '@/components/sections/ConsultingWorkflow'
import { DemoGallery } from '@/components/sections/DemoGallery'
import { getDiscoveryBookingUrl } from '@/lib/discovery-booking'
import styles from './consulting.module.css'

export const metadata: Metadata = {
  title: 'Ashkan Faraa | AI Consulting & Business Automation',
  description: 'Take on more work without chasing every job. Book a free, no-obligation 20-minute discovery call with Ashkan Faraa.',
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
            <p className={styles.eyebrow}>AI consulting &amp; automation</p>
            <h1 id="hero-title">Take on more work<br /><em>without chasing every job.</em></h1>
            <p className={styles.lead}>I connect your tools and build the workflows your team needs to keep approvals, handoffs and delivery moving as you grow.</p>
            <div className={styles.actions}>
              <DiscoveryLink>Book a free 20-minute discovery call</DiscoveryLink>
              <a className={styles.textLink} href="#approach">See how the work flows</a>
            </div>
            <p className={styles.heroNote}>20 minutes · A fit check, not a technical consultation · No obligation</p>
          </div>
          <figure className={styles.portrait}>
            <Image src="/images/portrait.jpg" alt="Ashkan Faraa seated in his study" fill preload sizes="(max-width: 760px) calc(100vw - 36px), (max-width: 1250px) 54vw, 685px" />
            <figcaption><strong>Ashkan Faraa</strong><span>AI consultant · Melbourne</span></figcaption>
          </figure>
        </section>

        <DemoGallery />

        <section id="opportunities" className={styles.opportunityStrip} aria-label="What you can automate">
          <p>Fix the recurring bottleneck<span>Workflow design</span></p>
          <p>Enter information once<span>Systems integration</span></p>
          <p>Handle more work with the same team<span>Automation with human approval</span></p>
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

        <section id="work" className={styles.work} aria-labelledby="work-title">
          <div className={styles.measureIntro}>
            <p className={styles.eyebrow}>Free discovery call · 20 minutes</p>
            <h2 id="work-title">See if there’s a fit to work together.</h2>
            <p>We’ll talk about your goals and the kind of support you need. This is a short fit check—not a workflow audit, technical plan or implementation session. If a paid project makes sense, we can agree its scope separately.</p>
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
            <p className={styles.eyebrow}>Free discovery call · 20 minutes</p>
            <h2 id="discovery-title">Talk through your goals and next step.</h2>
            <p>Share a little context so we can focus on fit and the kind of support that may make sense. Detailed diagnosis and recommendations belong in a separately scoped paid engagement.</p>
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
