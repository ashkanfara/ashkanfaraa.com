'use client'

import Image from 'next/image'
import { useState } from 'react'
import styles from '@/app/consulting.module.css'

const kitchen = '/images/work/kitchen-melbourne.webp'

export function RenovationDemo() {
  const [stage, setStage] = useState(0)
  const stages = ['Compare concepts', 'Contractor review', 'Client sign-off', 'Ready to schedule']
  const actions = ['Send for contractor review', 'Mark reviewed and share with client', 'Approve concept']

  return (
    <div className={styles.demoPanel}>
      <p className={styles.eyebrow}>Melbourne kitchen</p>
      <ol className={styles.demoStages}>
        {stages.map((name, index) => (
          <li key={name} aria-current={index === stage ? 'step' : undefined}>{name}</li>
        ))}
      </ol>
      <figure>
        <a href={kitchen} target="_blank" rel="noreferrer" aria-label="Open full-size kitchen comparison (new tab)">
          <Image src={kitchen} alt="The same Melbourne-style kitchen before renovation, with a bulky peninsula, and the new concept, with a freestanding island and brighter finishes." width={1536} height={1024} sizes="(max-width: 760px) 90vw, 1100px" />
        </a>
        <figcaption className={styles.demoComparison}><span>Before · 1970s kitchen</span><span>After · Proposed design</span></figcaption>
      </figure>
      <p aria-live="polite">{[
        'The brief: open up the walkway, add prep space and make the most of the daylight.',
        'The contractor checks the proposed layout and scope before sharing this version.',
        'The client reviews the same version and can approve the concept or request a revision.',
        'Concept approved. The team can now confirm scope and dates before scheduling.',
      ][stage]}</p>
      <div className={styles.showcaseSteps}>
        {stage < actions.length && <button type="button" onClick={() => setStage(stage + 1)}>{actions[stage]}</button>}
        {stage >= 2 && <a href="/images/work/melbourne-kitchen-proposal.pdf" download>Download sample proposal (PDF)</a>}
        {stage === 2 && <button type="button" onClick={() => setStage(0)}>Request a revision</button>}
        {stage === 3 && <button type="button" onClick={() => setStage(0)}>Restart walkthrough</button>}
      </div>
      <p className={styles.demoNote}>Illustrative visuals and approvals. The PDF is a sample proposal.</p>
    </div>
  )
}

const drivers = [
  { name: 'Driver 12', licence: 'Verified for this job', induction: 'Complete', result: 'Ready for dispatch review', reason: 'Licence class and site induction match the sample job.', ready: true },
  { name: 'Driver 24', licence: 'Class mismatch', induction: 'Complete', result: 'Licence class mismatch', reason: 'The sample job needs a different licence class.', ready: false },
  { name: 'Driver 37', licence: 'Verified for this job', induction: 'Pending', result: 'Induction needs review', reason: 'Dispatch must verify the site induction before assigning the job.', ready: false },
]

export function FreightDemo() {
  const [selected, setSelected] = useState(0)
  const [assigned, setAssigned] = useState(false)
  const driver = drivers[selected]

  return (
    <div className={styles.demoPanel}>
      <p className={styles.eyebrow}>Sample delivery · Melbourne to Geelong</p>
      <p><strong>Building materials delivery</strong> · Check the driver before offering the job.</p>
      <div className={styles.showcaseSteps} role="group" aria-label="Choose a driver">
        {drivers.map(({ name }, index) => (
          <button key={name} type="button" aria-pressed={index === selected} onClick={() => setSelected(index)}>{name}</button>
        ))}
      </div>
      <dl className={styles.demoChecks}>
        <div><dt>Licence</dt><dd>{driver.licence}</dd></div>
        <div><dt>Site induction</dt><dd>{driver.induction}</dd></div>
      </dl>
      <p role="status"><strong>{driver.ready && assigned ? 'Sample job assigned' : driver.result}</strong><br />{driver.reason}</p>
      <div className={styles.showcaseSteps}>
        {driver.ready && <button type="button" onClick={() => setAssigned(!assigned)}>{assigned ? 'Reset assignment' : 'Assign sample job'}</button>}
      </div>
      <p className={styles.demoNote}>Simulated checks. Dispatch reviews the evidence and makes the assignment.</p>
    </div>
  )
}

export function WorkflowExample({ steps, note }: { steps: [string, string][], note?: string }) {
  const [step, setStep] = useState(0)

  return (
    <div className={styles.demoPanel}>
      <div className={styles.showcaseSteps} role="group" aria-label="Explore the workflow">
        {steps.map(([title], index) => (
          <button key={title} type="button" aria-pressed={step === index} onClick={() => setStep(index)}>{title}</button>
        ))}
      </div>
      <p role="status">{steps[step][1]}</p>
      {note && <p className={styles.demoNote}>{note}</p>}
    </div>
  )
}
