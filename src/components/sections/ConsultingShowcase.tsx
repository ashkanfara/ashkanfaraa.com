'use client'

import Image from 'next/image'
import { useState } from 'react'
import styles from '@/app/consulting.module.css'

const projects = [
  {
    name: 'Lead Desk',
    mark: 'LD',
    label: 'Based on a CRM we built',
    description: 'Capture applications, flag priority leads and draft tailored replies for review.',
    note: 'Screens recreated with sample data.',
    screens: [
      ['Prioritise leads', 'lead-desk', 'Lead inbox showing application details and reasons for prioritising a lead.'],
      ['Review an AI draft', 'lead-reply', 'Editable reply alongside the original application, with options to approve or assign it.'],
    ],
  },
  {
    name: 'Renovation Studio',
    mark: 'RS',
    label: 'Product concept',
    description: 'Turn a kitchen photo and client brief into design revisions, a visual PDF proposal and sign-off before scheduling.',
    note: 'Illustrative screens and design renders.',
    screens: [
      ['Compare designs', 'renovation-studio', 'Existing kitchen and revised concept side by side, with the design brief.'],
      ['Review and approve', 'renovation-approval', 'Client sign-off screen showing contractor review, revision history and the PDF proposal.'],
    ],
  },
  {
    name: 'Client Portal',
    mark: 'CP',
    label: 'Product concept',
    description: 'Give clients a document checklist and let the team see what’s missing, with reminders ready to send.',
    note: 'Illustrative screens with sample data.',
    screens: [
      ['Collect documents', 'client-documents', 'Client checklist showing received and missing documents.'],
      ['Track client cases', 'client-overview', 'Team dashboard showing case status and outstanding items.'],
      ['Prepare reminders', 'document-workflow', 'Document workflow that checks requirements and prepares a reminder.'],
    ],
  },
]

export function ConsultingShowcase() {
  const [selection, setSelection] = useState({ project: 0, screen: 0 })
  const project = projects[selection.project]
  const [screenName, file, alt] = project.screens[selection.screen]
  const src = `/images/work/${file}.webp`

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
          <p className={styles.eyebrow}>{project.label}</p>
          <h3>{project.name}</h3>
          <p>{project.description}</p>
        </div>
        <div className={styles.showcaseSteps} role="group" aria-label="Choose a screen">
          {project.screens.map(([name], index) => (
            <button key={name} type="button" aria-pressed={index === selection.screen}
              onClick={() => setSelection({ project: selection.project, screen: index })}>
              {name}
            </button>
          ))}
        </div>
        <figure>
          <a href={src} target="_blank" rel="noreferrer" aria-label={`Open full-size image: ${screenName} (new tab)`}>
            <Image src={src} alt={alt} width={1536} height={1024}
              sizes="(max-width: 760px) calc(100vw - 60px), 1100px" />
          </a>
          <figcaption>{project.note}</figcaption>
        </figure>
      </div>
    </section>
  )
}
