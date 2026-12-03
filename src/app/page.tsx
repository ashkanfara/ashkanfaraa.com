import type { Metadata } from 'next'
import Image from 'next/image'
import { DiscoveryAttribution, DiscoveryForm, DiscoveryLink } from '@/components/sections/DiscoveryForm'
import styles from './consulting.module.css'
import { ConsultingShowcase } from '@/components/sections/ConsultingShowcase'
import { ConsultingWorkflow } from '@/components/sections/ConsultingWorkflow'
import { getDiscoveryBookingUrl } from '@/lib/discovery-booking'

export const metadata: Metadata = {
  title: 'Ashkan Faraa | Technology Consultant',
  description: 'Technology consulting for business systems, workflow design and practical automation. Start with a free 20-minute call.',
}

const opportunities = [
  ['Customer enquiries', 'Bring customer messages into one place and draft replies for your team to check.'],
  ['Leads and follow-ups', 'Keep track of new leads and remind the right person when it’s time to follow up.'],
  ['Documents and approvals', 'Send the right document, see who has signed it and follow up on what’s missing.'],
  ['Day-to-day admin', 'Capture information once and use it across the forms and records your team needs.'],
  ['Reports and insights', 'Put the numbers you review each week into one report and flag what has changed.'],
  ['Connected systems', 'Pass information between the tools you already use, so the next person starts with what they need.'],
]

const faqs = [
  ['Is the first call really free?', 'Yes. The 20-minute call is free, with no obligation to proceed. Detailed assessments, solution design, implementation and ongoing support are paid services.'],
  ['Do we need to replace our current software?', 'Often we can start with the tools you already use. We’ll look at how they fit together and flag any gaps before you commit to a project.'],
  ['Do I need to know the technology?', 'No. Bring a task that takes too much time. I’ll ask how it works today and explain practical options in plain English.'],
  ['Can my team approve important actions?', 'Yes. We can design approval steps for sensitive actions, such as sending customer replies or changing a business record.'],
]

export default function Home() {
  const bookingUrl = getDiscoveryBookingUrl()
  const callLabel = bookingUrl ? 'Book a free 20-minute call' : 'Request a free 20-minute call'
  return (
    <main id="main-content" className={styles.page}>
      <DiscoveryAttribution />
      <div className={styles.shell}>
        <section className={styles.hero} aria-labelledby="hero-title">
          <div className={styles.heroCopy}>
            <p className={styles.eyebrow}>For service businesses</p>
            <h1 id="hero-title">Keep customer enquiries<br /><em>from slipping through.</em></h1>
            <p className={styles.lead}>Bring website and Instagram enquiries into one inbox. Send routine replies automatically, flag urgent requests and let your team handle conversations that need a person.</p>
            <div className={styles.actions}>
              <DiscoveryLink bookingUrl={bookingUrl ?? undefined}>{bookingUrl ? 'Book a free 20-minute enquiry review' : 'Request a free 20-minute enquiry review'}</DiscoveryLink>
              <a className={styles.textLink} href="#demo-dm-inbox">See the Instagram workflow I built</a>
            </div>
            <p className={styles.reassurance}>Bring one missed or delayed enquiry. We’ll identify what’s worth fixing first and what it would take to build.</p>
          </div>
          <figure className={styles.portrait}>
            <Image src="/images/portrait.jpg" alt="Ashkan Faraa seated in his study" fill preload sizes="(max-width: 760px) calc(100vw - 36px), (max-width: 1250px) 53vw, 650px" />
            <figcaption><strong>Ashkan Faraa</strong><span>Technology consultant · Melbourne, Australia</span></figcaption>
          </figure>
        </section>

        <section className={styles.section} aria-labelledby="services-title">
          <h2 id="services-title">What I can build for your business</h2>
          <div className={styles.opportunities}>
            <article><h3>Websites &amp; client portals</h3><p>Get a website that brings in enquiries or a portal where customers can upload documents and your team can see what’s missing.</p></article>
            <article><h3>AI &amp; workflow automation</h3><p>Get a workflow that prepares replies, sends reminders or passes work to the right person, with your team approving important steps.</p></article>
            <article><h3>Technology consulting</h3><p>Get a clear plan for which tools to keep, what to connect and what’s worth building first.</p></article>
          </div>
        </section>

        <section className={styles.problem} aria-labelledby="problems-title">
          <h2 id="problems-title">Where does the week go?</h2>
          <ul>
            <li>Copying the same information into different tools.</li>
            <li>Chasing documents, approvals and signatures.</li>
            <li>Finding missed enquiries and overdue follow-ups.</li>
            <li>Pulling numbers together for the same weekly report.</li>
          </ul>
        </section>

        <section id="opportunities" className={styles.section} aria-labelledby="opportunities-title">
          <h2 id="opportunities-title">Where can better systems help?</h2>
          <a className={styles.textLink} href="/en/enquiry-automation-melbourne">Explore enquiry automation in Melbourne</a>
          <div className={styles.opportunities}>
            {opportunities.map(([title, description]) => (
              <article key={title}><h3>{title}</h3><p>{description}</p></article>
            ))}
          </div>
          <ol className={styles.workflow} aria-label="Example customer enquiry workflow">
            <li><strong>Enquiry arrives</strong><span>Capture a new message.</span></li>
            <li><strong>Reply is prepared</strong><span>Use the details already on hand.</span></li>
            <li><strong>Your team approves</strong><span>Check the reply before it goes out.</span></li>
          </ol>
        </section>

        <section className={styles.section} aria-labelledby="built-title">
          <p className={styles.eyebrow}>Built for my own business</p>
          <h2 id="built-title">An Instagram enquiry system I built for my business.</h2>
          <p>I designed the rules for common booking and course questions and built the workflow that sends approved answers. For unfamiliar questions, it prepares a draft for someone to check.</p>
          <p>A first project could give your team one inbox, tested replies for common questions and a clear way to hand urgent requests to the right person.</p>
          <a className={styles.textLink} href="#demo-dm-inbox">See how it works</a>
        </section>

        <ConsultingShowcase bookingAction={
          <DiscoveryLink bookingUrl={bookingUrl ?? undefined}>{callLabel}</DiscoveryLink>
        } />

        <section className={styles.section} aria-labelledby="next-title">
          <h2 id="next-title">From first call to handover</h2>
          <ol className={styles.workflow}>
            <li><strong>Pick the first project</strong><span>In 20 minutes, we’ll identify what’s worth building or improving first.</span></li>
            <li><strong>Agree the scope and price</strong><span>I’ll explain what’s included, give you a quote and discuss timing before you decide.</span></li>
            <li><strong>Test and hand over</strong><span>We test with examples from your team, then I show them how to use what we built.</span></li>
          </ol>
          <DiscoveryLink bookingUrl={bookingUrl ?? undefined}>{callLabel}</DiscoveryLink>
        </section>

        <section id="approach" className={styles.section} aria-labelledby="approach-title">
          <h2 id="approach-title">Start with one workflow.</h2>
          <ConsultingWorkflow />
        </section>

        <section className={styles.about} aria-labelledby="about-title">
          <div>
            <p className={styles.eyebrow}>Meet your consultant</p>
            <h2 id="about-title">I’m Ashkan Faraa.</h2>
          </div>
          <div>
            <p>I work directly with business owners and operations teams. My job is to understand what slows your team down and help you build a simpler way to do the work.</p>
            <p>I’m based in Melbourne and work with teams online.</p>
            <DiscoveryLink bookingUrl={bookingUrl ?? undefined}>{callLabel}</DiscoveryLink>
          </div>
        </section>

        <section className={styles.faq} aria-labelledby="faq-title">
          <h2 id="faq-title">Frequently asked questions</h2>
          <div>
            {faqs.map(([question, answer]) => <details key={question}><summary>{question}</summary><p>{answer}</p></details>)}
          </div>
        </section>

        <section id="discovery" className={`${styles.discovery} ${styles.discoveryWithPhoto}`} aria-labelledby="discovery-title">
          <div className={styles.discoveryCopy}>
            <p className={styles.eyebrow}>Free 20-minute discovery call</p>
            <h2 id="discovery-title">Find the right technology improvement for your business.</h2>
            <ul>
              <li>Talk about the tasks that take up too much of your time.</li>
              <li>Identify where better systems, integration or automation could help.</li>
              <li>Discuss practical next steps.</li>
            </ul>
            <p>Bring one task your team keeps repeating, or one tool you wish you had. In 20 minutes, we’ll identify what’s worth building or improving first and what you’d need to get started.</p>
          </div>
          <div className={styles.discoveryBooking}>
          {bookingUrl ? (
            <div className={styles.formPanel}>
              <p>Answer a few quick questions first. After you submit, choose an available time in the calendar and confirm with your name and email.</p>
              <DiscoveryLink bookingUrl={bookingUrl}>Book my free call</DiscoveryLink>
              <p className={styles.formNote}>Already booked? <a className={styles.textLink} href="/en/discovery/preparation">Share a few details before we meet</a> (optional).</p>
            </div>
          ) : <DiscoveryForm />}
          </div>
          <figure className={styles.discoveryPhoto}>
            <Image src="/images/card-consultation.png" alt="Ashkan Faraa writing in an open notebook at his desk" fill sizes="(max-width: 760px) calc(100vw - 80px), (max-width: 1250px) 40vw, 460px" />
          </figure>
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
