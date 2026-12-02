'use client'

import Image from 'next/image'
import { useState } from 'react'
import { FreightDemo, RenovationDemo } from './ShowcaseDemos'
import styles from '@/app/consulting.module.css'

const projects = [
  {
    name: 'Lead Desk',
    mark: 'LD',
    brand: 'Harbour Build',
    brief: 'New applications were competing for attention in one inbox.',
    solution: 'The CRM captures applications, flags priority leads and prepares a reply so the team can review it and respond sooner.',
    note: 'Based on a CRM we built. Harbour Build and the information shown are sample data.',
    screens: [
      ['Prioritise leads', 'lead-desk', 'Lead inbox showing application details and reasons for prioritising a lead.'],
      ['Review an AI draft', 'lead-reply', 'Editable reply alongside the original application, with options to approve or assign it.'],
    ],
  },
  {
    name: 'Renovation Studio',
    mark: 'RS',
    brand: 'Lomana Renovation',
    brief: 'In this sample renovation, a homeowner wants to see what an older Melbourne kitchen could become before committing.',
    solution: 'The studio pairs the existing photo with a new design, keeps contractor review and client sign-off in order, and gives the client a visual PDF proposal.',
    demo: RenovationDemo,
  },
  {
    name: 'Client Portal',
    mark: 'CP',
    brand: 'Paperbark Advisory',
    brief: 'In this sample advisory practice, staff spend time checking which clients still owe documents.',
    solution: 'The portal gives clients a checklist and shows staff what’s missing, so they can send reminders and move complete cases into review.',
    note: 'Illustrative screens with sample data.',
    screens: [
      ['Collect documents', 'client-documents', 'Client checklist showing received and missing documents.'],
      ['Track client cases', 'client-overview', 'Team dashboard showing case status and outstanding items.'],
      ['Prepare reminders', 'document-workflow', 'Document workflow that checks requirements and prepares a reminder.'],
    ],
  },
  {
    name: 'Freight Desk',
    mark: 'FD',
    brand: 'Southern Track Freight',
    brief: 'In this sample freight operation, dispatch needs to match a load to a truck with enough capacity and the right paperwork.',
    solution: 'Freight Desk flags capacity and paperwork issues before dispatch assigns the load.',
    demo: FreightDemo,
  },
]

export function ConsultingShowcase() {
  const [selection, setSelection] = useState({ project: 0, screen: 0 })
  const project = projects[selection.project]
  const Demo = project.demo

  return (
    <section id="showcase" className={styles.showcase} aria-labelledby="showcase-title">
      <h2 id="showcase-title">See what we can build.</h2>
      <div className={styles.showcasePicker} role="group" aria-label="Choose a project">
        {projects.map(({ name, mark }, index) => (
          <button key={name} type="button" aria-pressed={index === selection.project}
            onClick={() => setSelection({ project: index, screen: 0 })}>
            <span aria-hidden="true">{mark}</span>{name}
          </button>
        ))}
      </div>
      <div className={styles.showcaseProject}>
        <div aria-live="polite">
          <p className={styles.eyebrow}>{project.brand}</p>
          <h3>{project.name}</h3>
        </div>
        {Demo ? <Demo /> : project.screens && (
          <ShowcaseScreens screens={project.screens} note={project.note} screen={selection.screen}
            onSelect={screen => setSelection({ project: selection.project, screen })} />
        )}
        <dl className={styles.showcaseSummary}>
          <div><dt>The brief</dt><dd>{project.brief}</dd></div>
          <div><dt>What it does</dt><dd>{project.solution}</dd></div>
        </dl>
      </div>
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
