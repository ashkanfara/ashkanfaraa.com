import type { Metadata } from 'next'
import Image from 'next/image'
import { DiscoveryAttribution, DiscoveryForm, DiscoveryLink } from '@/components/sections/DiscoveryForm'
import styles from './consulting.module.css'

export const metadata: Metadata = {
  title: 'Ashkan Faraa | AI Consulting & Business Automation',
  description: 'Practical AI and automation to save time, reduce manual work and help your business grow. Start with a free 20-minute call.',
}

const opportunities = [
  ['Customer enquiries', 'Bring customer messages into one place and draft replies for your team to check.'],
  ['Leads and follow-ups', 'Keep track of new leads and remind the right person when it’s time to follow up.'],
  ['Documents and approvals', 'Send the right document, see who has signed it and follow up on what’s missing.'],
  ['Day-to-day admin', 'Capture information once and use it across the forms and records your team needs.'],
  ['Reports and insights', 'Put the numbers you review each week into one report and flag what has changed.'],
  ['Connected systems', 'Pass information between the tools you already use, so the next person starts with what they need.'],
]

const projects = [
  { title: 'Customer messaging', type: 'Internal project · Built', problem: 'Consultation and course enquiries arrived through Instagram.', solution: 'Approved keywords get a predefined reply. Other enquiries can be drafted for human review.', benefit: 'Routine questions have a clear response, and a person can check replies that need judgement.' },
  { title: 'Clinic contracts and signatures', type: 'Illustrative scenario', problem: 'Staff spend time checking who has signed and chasing missing paperwork.', solution: 'Use a shared checklist to send the right documents and flag outstanding signatures.', benefit: 'Staff can see what’s ready and who needs a reminder.' },
  { title: 'Logistics assignments', type: 'Illustrative scenario', problem: 'Dispatchers look through scattered messages for assignments and past deliveries.', solution: 'Keep each assignment and its delivery history in one place.', benefit: 'Dispatchers can see who owns a job and look up what happened.' },
  { title: 'Renovation handoffs', type: 'Illustrative scenario', problem: 'Approvals and changes get buried in long message threads.', solution: 'Put decisions, documents and next steps into one shared job record.', benefit: 'The team can find the latest decision before starting the next task.' },
]

const steps = [
  ['Discover', 'We pick a recurring task and agree what a better process would look like.'],
  ['Build', 'We agree on the scope. I connect your tools and test the workflow with your team, including any approval steps.'],
  ['Improve', 'We review how the workflow is working. I can maintain it and help you expand when you’re ready.'],
]

const faqs = [
  ['Is the first call really free?', 'Yes. The 20-minute call is free, with no obligation to proceed. Detailed assessments, solution design, implementation and ongoing support are paid services.'],
  ['Do we need to replace our current software?', 'Often we can start with the tools you already use. We’ll look at how they fit together and flag any gaps before you commit to a project.'],
  ['Do I need to know how AI works?', 'No. Bring a task that takes too much time. I’ll ask how it works today and explain the options in plain English.'],
  ['Can my team approve important actions?', 'Yes. We can design approval steps for sensitive actions, such as sending customer replies or changing a business record.'],
]

function getBookingUrl() {
  try {
    const url = new URL(process.env.DISCOVERY_BOOKING_URL ?? '')
    if (url.protocol === 'https:' && !url.username && !url.password) return url.href
  } catch {
    // The request form remains available when no scheduling page is configured.
  }
  return null
}

export default function Home() {
  const bookingUrl = getBookingUrl()
  const callLabel = bookingUrl ? 'Book a free 20-minute call' : 'Request a free 20-minute call'
  return (
    <main id="main-content" className={styles.page}>
      <DiscoveryAttribution />
      <div className={styles.shell}>
        <section className={styles.hero} aria-labelledby="hero-title">
          <div className={styles.heroCopy}>
            <p className={styles.eyebrow}>AI consulting &amp; business automation</p>
            <h1 id="hero-title">Less busywork.<br /><em>More business.</em></h1>
            <p className={styles.lead}>I help businesses save time, reduce manual work and grow with practical AI and automation solutions.</p>
            <div className={styles.actions}>
              <DiscoveryLink>{callLabel}</DiscoveryLink>
              <a className={styles.textLink} href="#work">See what’s possible</a>
            </div>
            <p className={styles.reassurance}>No pressure. No obligation. Just a conversation about your business.</p>
          </div>
          <figure className={styles.portrait}>
            <Image src="/images/portrait.jpg" alt="Ashkan Faraa seated in his study" fill preload sizes="(max-width: 760px) calc(100vw - 36px), (max-width: 1250px) 44vw, 530px" />
            <figcaption><strong>Ashkan Faraa</strong><span>AI consultant · Melbourne, Australia</span></figcaption>
          </figure>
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
          <h2 id="opportunities-title">What could AI take off your plate?</h2>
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

        <section id="work" className={styles.section} aria-labelledby="work-title">
          <h2 id="work-title">Selected work and examples</h2>
          <div className={styles.projects}>
            {projects.map(project => (
              <article key={project.title}>
                <p className={styles.eyebrow}>{project.type}</p>
                <h3>{project.title}</h3>
                <dl>
                  <div><dt>Problem</dt><dd>{project.problem}</dd></div>
                  <div><dt>Solution</dt><dd>{project.solution}</dd></div>
                  <div><dt>Benefit</dt><dd>{project.benefit}</dd></div>
                </dl>
              </article>
            ))}
          </div>
        </section>

        <section id="approach" className={styles.section} aria-labelledby="approach-title">
          <h2 id="approach-title">Start with one task.</h2>
          <div className={styles.steps}>
            {steps.map(([title, description]) => <article key={title}><h3>{title}</h3><p>{description}</p></article>)}
          </div>
        </section>

        <section className={styles.about} aria-labelledby="about-title">
          <div className={styles.aboutPhoto}>
            <Image src="/images/card-consultation.png" alt="Ashkan Faraa reviewing notes at his desk" fill sizes="(max-width: 760px) calc(100vw - 36px), 510px" />
          </div>
          <div>
            <p className={styles.eyebrow}>Meet your consultant</p>
            <h2 id="about-title">I’m Ashkan Faraa.</h2>
            <p>I work directly with business owners and operations teams. My job is to understand what slows your team down and help you build a simpler way to do the work.</p>
            <p>I’m based in Melbourne and work with teams online.</p>
            <DiscoveryLink>{callLabel}</DiscoveryLink>
          </div>
        </section>

        <section className={styles.faq} aria-labelledby="faq-title">
          <h2 id="faq-title">Frequently asked questions</h2>
          <div>
            {faqs.map(([question, answer]) => <details key={question}><summary>{question}</summary><p>{answer}</p></details>)}
          </div>
        </section>

        <section id="discovery" className={styles.discovery} aria-labelledby="discovery-title">
          <div>
            <p className={styles.eyebrow}>Free 20-minute discovery call</p>
            <h2 id="discovery-title">Discover what AI could do for your business.</h2>
            <ul>
              <li>Talk about the tasks that take up too much of your time.</li>
              <li>Identify where AI and automation could help.</li>
              <li>Discuss practical next steps.</li>
            </ul>
            <p>No technical knowledge required. No obligation to proceed. You’ll leave with practical ideas tailored to your business.</p>
          </div>
          {bookingUrl ? (
            <div className={styles.formPanel}>
              <p>Choose an available time in the calendar and confirm with your name and email.</p>
              <DiscoveryLink bookingUrl={bookingUrl}>Book my free call</DiscoveryLink>
              <p className={styles.formNote}>Already booked? <a className={styles.textLink} href="/en/discovery/preparation">Share a few details before we meet</a> (optional).</p>
            </div>
          ) : <DiscoveryForm />}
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
