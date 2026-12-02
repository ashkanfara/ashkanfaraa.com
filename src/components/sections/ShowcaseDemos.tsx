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
      <p className={styles.eyebrow}>Melbourne kitchen · Interactive concept</p>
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

const vehicles = [
  { name: 'Truck 12', type: 'Curtainsider', capacity: '12 t', documents: 'On file', result: 'Ready for dispatch review', reason: 'The vehicle type, capacity and documents match this sample load.', ready: true },
  { name: 'Truck 24', type: 'Curtainsider', capacity: '6 t', documents: 'On file', result: 'Capacity mismatch', reason: 'This sample load weighs 8 t. Choose a vehicle with enough payload capacity.', ready: false },
  { name: 'Truck 37', type: 'Curtainsider', capacity: '10 t', documents: 'Pending', result: 'Documents need review', reason: 'The vehicle has enough capacity. Dispatch needs to review its outstanding documents first.', ready: false },
]

export function FreightDemo() {
  const [selected, setSelected] = useState(0)
  const [assigned, setAssigned] = useState(false)
  const truck = vehicles[selected]

  return (
    <div className={styles.demoPanel}>
      <p className={styles.eyebrow}>Sample load · Melbourne to Geelong</p>
      <p><strong>8 t of palletised building materials</strong> · Curtainsider required</p>
      <div className={styles.showcaseSteps} role="group" aria-label="Choose a truck">
        {vehicles.map(({ name }, index) => (
          <button key={name} type="button" aria-pressed={index === selected} onClick={() => setSelected(index)}>{name}</button>
        ))}
      </div>
      <dl className={styles.demoChecks}>
        <div><dt>Vehicle</dt><dd>{truck.type}</dd></div>
        <div><dt>Payload capacity</dt><dd>{truck.capacity}</dd></div>
        <div><dt>Documents</dt><dd>{truck.documents}</dd></div>
      </dl>
      <p role="status"><strong>{truck.ready && assigned ? 'Sample load assigned' : truck.result}</strong><br />{truck.reason}</p>
      <div className={styles.showcaseSteps}>
        {truck.ready && <button type="button" onClick={() => setAssigned(!assigned)}>{assigned ? 'Reset assignment' : 'Assign sample load'}</button>}
      </div>
      <p className={styles.demoNote}>Simulated workflow with sample vehicles. Dispatch is responsible for real-world checks.</p>
    </div>
  )
}
