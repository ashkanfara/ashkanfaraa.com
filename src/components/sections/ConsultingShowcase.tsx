'use client'

import Image from 'next/image'
import dynamic from 'next/dynamic'
import { useCallback, useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react'
import { FreightDemo, RenovationDemo, WorkflowExample } from './ShowcaseDemos'
import styles from '@/app/consulting.module.css'

const projects: {
  name: string
  mark: string
  brand: string
  brief: string
  solution: string
  benefit: string
  note?: string
  preview?: string
  cardImage?: string
  video?: { src: string; poster: string }
  screens?: string[][]
  demo?: typeof FreightDemo
  steps?: [string, string][]
}[] = [
  {
    name: 'Lead Desk',
    mark: 'LD',
    brand: 'Harbour Build',
    brief: 'New customer requests landed in the same inbox, and urgent ones were easy to miss.',
    solution: 'The app collects requests, highlights the ones that need attention first and writes a reply for the team to check.',
    benefit: 'The team can spot priority enquiries sooner and start from a draft instead of a blank reply.',
    note: 'Based on a CRM we built. Harbour Build and the information shown are sample data.',
    screens: [
      ['Prioritise leads', 'lead-desk-aud', 'Lead inbox showing priority reasons and an estimated project value of 2.2 million Australian dollars.'],
      ['Review an AI draft', 'lead-reply', 'Editable reply alongside the original application, with options to approve or assign it.'],
    ],
  },
  {
    name: 'Renovation Studio',
    mark: 'RS',
    brand: 'Lomana Renovation',
    brief: 'In this sample renovation, a homeowner wants to see what an older Melbourne kitchen could become before committing.',
    solution: 'The app shows the old kitchen beside a proposed design. The builder checks it first, then the homeowner can review the PDF and approve the design.',
    benefit: 'The homeowner can compare designs before committing, and the contractor has one approved version to work from.',
    preview: 'kitchen-melbourne',
    demo: RenovationDemo,
  },
  {
    name: 'Client Portal',
    mark: 'CP',
    brand: 'Paperbark Advisory',
    brief: 'In this sample advisory practice, staff spend time checking which clients still owe documents.',
    solution: 'The portal gives clients a checklist and shows staff what’s missing, so they can send reminders and move complete cases into review.',
    benefit: 'Staff can see which cases are ready for review and follow up only on outstanding documents.',
    note: 'Illustrative screens with sample data.',
    screens: [
      ['Collect documents', 'client-documents', 'Client checklist showing received and missing documents.'],
      ['Track client cases', 'client-overview', 'Team dashboard showing case status and outstanding items.'],
      ['Prepare reminders', 'document-workflow', 'Document workflow that checks requirements and prepares a reminder.'],
    ],
  },
  {
    name: 'Vet Gate',
    preview: 'vet-gate',
    mark: 'VG',
    brand: 'Southern Track Freight',
    brief: 'A small transport business needs to check whether a driver is suitable before offering them a job.',
    solution: 'The app shows whether the driver has the right licence and has finished the required site briefing. The person assigning the delivery can see what still needs checking.',
    benefit: 'Dispatch can catch an incomplete driver check before offering the job.',
    demo: FreightDemo,
  },
  {
    name: 'DM Inbox',
    preview: 'dm-inbox',
    mark: 'DM',
    brand: 'Ashkan Faraa',
    brief: 'People asked about consultations and courses on Instagram, often using the same phrases.',
    solution: 'Common questions get a ready-made answer. If the question is different, the app drafts a reply for a person to check.',
    benefit: 'Routine enquiries get an approved answer and the team can focus on messages that need judgment.',
    steps: [
      ['Read the message', 'A follower messages the business asking how to book a consultation.'],
      ['Match an approved reply', 'An approved keyword can trigger an existing reply with the booking information.'],
      ['Route for review', 'A question outside the approved replies goes into the review queue as a draft.'],
    ],
  },
  {
    name: 'Job Handover',
    preview: 'job-handover',
    mark: 'JH',
    brand: 'Wattle Works',
    brief: 'In this sample field-services team, details from approved jobs get passed around in messages.',
    solution: 'The app puts what the customer agreed to, the address and the access instructions in one place, then shows who is responsible for the job.',
    benefit: 'Field staff start with the scope and access details in one place, reducing the need to chase them.',
    steps: [
      ['Accept the job', 'The customer accepts a service estimate for a site visit.'],
      ['Build a brief', 'The address, access instructions and agreed work are carried into one job record.'],
      ['Hand over', 'The coordinator checks missing details and assigns the job to the field team.'],
    ],
  },
  {
    name: 'Weekly Operations',
    preview: 'weekly-operations',
    mark: 'WO',
    brand: 'Banksia Supply',
    brief: 'In this sample wholesale business, the team rebuilds the same spreadsheet every Monday.',
    solution: 'The app pulls orders and shipment updates into one report and points out which orders are late or missing a delivery date.',
    benefit: 'The team can start the week by checking exceptions instead of rebuilding the report.',
    steps: [
      ['Gather the data', 'Bring open orders and shipment updates into the weekly report.'],
      ['Flag exceptions', 'Mark orders without a delivery date and highlight items that slipped since last week.'],
      ['Review and share', 'The operations lead checks the report before sharing it with the team.'],
    ],
  },
  {
    name: 'Clinic Records',
    preview: 'clinic-records',
    mark: 'CR',
    brand: 'Psychology practice',
    brief: 'A psychology practice needed client documents, session notes and Medicare administration in one workflow.',
    solution: 'The app keeps each client’s paperwork and appointment notes together. Staff can also see whether Medicare has responded.',
    benefit: 'Staff can find the relevant documents, notes and submission status from the same workflow.',
    note: 'Recreated workflow with fictional records. This walkthrough uses sample data.',
    steps: [
      ['File documents', 'An intake form and referral are filed under the sample client record.'],
      ['Save a session note', 'A fictional session note is saved alongside the relevant appointment.'],
      ['Track Medicare status', 'The walkthrough shows a sample submission moving from sent to response received.'],
    ],
  },
  {
    name: 'Atlas',
    preview: 'atlas',
    mark: 'AT',
    brand: 'Personal Health & Content',
    brief: 'Personal health notes and meal logs can end up in different apps, while ideas for content get lost in separate notes.',
    solution: 'Atlas keeps meal logs and personal notes together. Pick a topic and it suggests what to film, where to film it and which shots to capture.',
    benefit: 'A content idea becomes a filming plan with a location, shot list and next steps.',
    note: 'Walkthrough with fictional entries. Content ideas can be reviewed before sharing.',
    steps: [
      ['Log a meal', 'Add a sample lunch to the daily log alongside your personal notes.'],
      ['Review the week', 'See meals and routines together and pick a topic, such as preparing lunches ahead.'],
      ['Create content ideas', 'Turn the selected topic into ideas for a short video, a checklist or a post. Only the chosen topic is used in this example.'],
      ['Plan the shoot', 'For a lunch-prep video, film on the kitchen bench near a window. Start with a wide shot of the ingredients, capture the prep from overhead, then finish with a close-up of the packed lunch.'],
      ['Prepare to publish', 'Record the clips, pick a cover frame and review the caption before choosing when to post.'],
    ],
  },
  {
    name: 'Restaurant Website',
    mark: 'RW',
    brand: 'Restaurant web concept',
    brief: 'A hospitality concept uses a visual story to introduce the food, atmosphere and craft behind the business.',
    solution: 'A short scroll-led walkthrough moves from the cooking scene to the finished meal and details of the experience.',
    benefit: 'The demo shows how motion and imagery can make a restaurant website feel more memorable.',
    note: 'Silent design concept demo; not a client case study.',
    cardImage: '/images/work/restaurant-web-concept-poster.jpg',
    video: { src: '/videos/restaurant-web-concept-silent.mp4', poster: '/images/work/restaurant-web-concept-poster.jpg' },
  },
  {
    name: 'Retail Storefront',
    mark: 'RS',
    brand: 'Retail web concept',
    brief: 'A retail storefront concept explores an editorial way to browse a product collection.',
    solution: 'The walkthrough moves through the collection and a product detail view, showing how browsing can feel more tactile.',
    benefit: 'The demo highlights product presentation and motion in a storefront experience.',
    note: 'Independent design concept; the brand shown in the video is not presented as a client or endorsement.',
    cardImage: '/images/work/retail-web-concept-poster.jpg',
    video: { src: '/videos/retail-web-concept-silent.mp4', poster: '/images/work/retail-web-concept-poster.jpg' },
  },
  {
    name: 'Barbershop Website',
    mark: 'BW',
    brand: 'Barbershop web concept',
    brief: 'A premium barbershop concept uses a dramatic transformation to introduce the service.',
    solution: 'The scroll-led demo moves from the old look to the finished cut, then shows the shop and its details.',
    benefit: 'A short visual story makes the service and brand easier to remember.',
    note: 'Silent design concept demo; not a client case study.',
    cardImage: '/images/work/barbershop-web-concept-poster.jpg',
    video: { src: '/videos/barbershop-web-concept-silent.mp4', poster: '/images/work/barbershop-web-concept-poster.jpg' },
  },
]

function projectId(name: string) {
  return `demo-${name.toLowerCase().replaceAll(' ', '-')}`
}

const PortfolioScene = dynamic(() => import('./PortfolioScene'), { ssr: false, loading: () => <PortfolioRail /> })
function projectCardImage(project: (typeof projects)[number]) {
  if (project.cardImage) return project.cardImage
  const image = project.preview ?? project.screens?.[0][1]
  return image ? `/images/work/${image}.webp` : null
}

const sceneCards = projects.flatMap(project => {
  const image = projectCardImage(project)
  return image ? [{ name: project.name, href: `#${projectId(project.name)}`, image }] : []
})

function subscribeToHash(onChange: () => void) {
  window.addEventListener('hashchange', onChange)
  return () => window.removeEventListener('hashchange', onChange)
}

export function ConsultingShowcase({ bookingAction }: { bookingAction: ReactNode }) {
  const gallery = useRef<HTMLDivElement>(null)
  const [showScene, setShowScene] = useState(false)
  const onUnavailable = useCallback(() => setShowScene(false), [])

  useEffect(() => {
    const element = gallery.current
    if (!element || !('IntersectionObserver' in window)) return
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return
      setShowScene(true)
      observer.disconnect()
    }, { rootMargin: '180px' })
    observer.observe(element)
    return () => observer.disconnect()
  }, [])
  const hash = useSyncExternalStore(subscribeToHash, () => window.location.hash, () => '')
  const project = projects.find(({ name }) => hash === `#${projectId(name)}`)

  useEffect(() => {
    if (!project) return
    const section = document.getElementById(projectId(project.name))
    section?.focus({ preventScroll: true })
    section?.scrollIntoView({ block: 'start' })
  }, [project])

  return (
    <section id="work" className={styles.showcase} aria-labelledby="showcase-title">
      <div className={styles.showcaseHeading}>
        <h2 id="showcase-title">Portfolio</h2>
        {bookingAction}
      </div>
      <div id="showcase" ref={gallery} className={styles.sceneSwitcher}>
        {showScene ? <PortfolioScene cards={sceneCards} onUnavailable={onUnavailable} /> : <PortfolioRail />}
      </div>
      {project && <ShowcaseProject key={project.name} project={project} />}
    </section>
  )
}

function PortfolioRail() {
  const rail = useRef<HTMLDivElement>(null)
  const [active, setActive] = useState(0)

  function move(index: number) {
    const track = rail.current
    const card = track?.children[index]
    if (track && card instanceof HTMLElement) {
      track.scrollTo({ left: card.offsetLeft + (card.offsetWidth - track.clientWidth) / 2 })
    }
  }

  function updateActive() {
    const track = rail.current
    if (!track) return
    const centre = track.scrollLeft + track.clientWidth / 2
    let nearest = 0
    let distance = Infinity
    Array.from(track.children).forEach((card, index) => {
      if (!(card instanceof HTMLElement)) return
      const gap = Math.abs(card.offsetLeft + card.offsetWidth / 2 - centre)
      if (gap < distance) {
        nearest = index
        distance = gap
      }
    })
    setActive(nearest)
  }

  return (
    <nav className={styles.portfolioRail} aria-label="Browse portfolio demos">
      <div className={styles.railControls}>
        <button type="button" onClick={() => move(active - 1)} disabled={active === 0} aria-label="Previous project">←</button>
        <button type="button" onClick={() => move(active + 1)} disabled={active === projects.length - 1} aria-label="Next project">→</button>
      </div>
      <div ref={rail} className={styles.railTrack} onScroll={updateActive}>
        {projects.map((project, index) => {
          const preview = projectCardImage(project)
          return (
            <a key={project.name} href={`#${projectId(project.name)}`} className={styles.railCard}
              data-active={index === active} onFocus={() => move(index)}>
              <div className={styles.railVisual} aria-hidden="true">
                {preview ? <Image src={preview} alt="" fill sizes="(max-width: 480px) 72vw, 320px" />
                  : <div className={styles.railGraphic}><span>{project.mark}</span><span>{project.steps?.[0][0] ?? 'Driver checks'}</span></div>}
              </div>
              <div className={styles.railCaption}><strong>{project.name}</strong><span>View demo <span aria-hidden="true">↗</span></span></div>
            </a>
          )
        })}
      </div>
    </nav>
  )
}

function ShowcaseProject({ project }: { project: (typeof projects)[number] }) {
  const [screen, setScreen] = useState(0)
  const Demo = project.demo
  const id = projectId(project.name)

  return (
    <section id={id} className={styles.showcaseProject} tabIndex={-1} aria-labelledby={`${id}-title`}>
      <p className={styles.eyebrow}>{project.brand}</p>
      <h3 id={`${id}-title`}>{project.name}</h3>
      <dl className={styles.showcaseSummary}>
        <div><dt>The problem</dt><dd>{project.brief}</dd></div>
        <div><dt>How it helps</dt><dd>{project.solution}</dd></div>
        <div><dt>What gets easier</dt><dd>{project.benefit}</dd></div>
      </dl>
      {project.preview && project.preview !== 'kitchen-melbourne' && (
        <figure className={styles.projectPreview}>
          <Image src={`/images/work/${project.preview}.webp`} alt={`${project.name} interface mockup`}
            width={512} height={512} sizes="(max-width: 600px) 88vw, 512px" />
          <figcaption>Illustrative interface with sample data.</figcaption>
        </figure>
      )}
      {project.video ? (
        <figure className={styles.projectVideo}>
          <video controls playsInline muted preload="none" poster={project.video.poster}
            aria-label={`Silent website demo: ${project.name}`}>
            <source src={project.video.src} type="video/mp4" />
            Your browser does not support embedded video.
          </video>
          <figcaption>{project.note ?? 'Silent design concept demo.'}</figcaption>
        </figure>
      ) : Demo ? <Demo /> : project.steps ? (
        <WorkflowExample steps={project.steps} note={project.note} />
      ) : project.screens && (
        <ShowcaseScreens screens={project.screens} note={project.note ?? ''} screen={screen} onSelect={setScreen} />
      )}
      <a className={styles.demoBack} href="#showcase">↑ Back to all demos</a>
    </section>
  )
}

function ShowcaseScreens({ screens, note, screen, onSelect }: {
  screens: string[][]
  note: string
  screen: number
  onSelect: (screen: number) => void
}) {
  const [screenName, file, alt] = screens[screen]
  const src = `/images/work/${file}.webp`

  return (
    <>
      <div className={styles.showcaseSteps} role="group" aria-label="Choose a screen">
        {screens.map(([name], index) => (
          <button key={name} type="button" aria-pressed={index === screen} onClick={() => onSelect(index)}>
            {name}
          </button>
        ))}
      </div>
      <figure>
        <a href={src} target="_blank" rel="noreferrer" aria-label={`Open full-size image: ${screenName} (new tab)`}>
          <Image src={src} alt={alt} width={1536} height={1024}
            sizes="(max-width: 760px) calc(100vw - 60px), 1100px" />
        </a>
        <figcaption>{note}</figcaption>
      </figure>
    </>
  )
}
