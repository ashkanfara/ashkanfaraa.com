'use client'

import { useEffect, useState } from 'react'
import styles from '@/app/consulting.module.css'

const tours = [
  {
    title: 'Documents & approvals',
    example: 'Clinic contract',
    stages: [
      ['Received', 'A contract arrives', 'The request and its attachments go into one record.'],
      ['Prepared', 'A signature request is ready', 'The team checks the details before sending.'],
      ['Tracked', 'Missing signatures are visible', 'Staff can see who to follow up with.'],
    ],
    outcome: 'Less time chasing paperwork.',
  },
  {
    title: 'Dispatch & delivery',
    example: 'Delivery assignment',
    stages: [
      ['Logged', 'A new delivery comes in', 'The dispatcher sees the address and requested window.'],
      ['Assigned', 'A driver takes the job', 'The assignment and instructions stay with the job.'],
      ['Updated', 'Delivery status is recorded', 'The next person can see what happened without searching messages.'],
    ],
    outcome: 'Fewer handoff gaps.',
  },
  {
    title: 'Quotes & follow-ups',
    example: 'Renovation quote',
    stages: [
      ['Captured', 'A customer asks for a quote', 'The request goes into a shared pipeline.'],
      ['Queued', 'A follow-up is prepared', 'The team reviews the message before it goes out.'],
      ['Visible', 'The next action is clear', 'The team can see which quotes still need attention.'],
    ],
    outcome: 'More opportunities get a follow-up.',
  },
]

export function ConsultingTours() {
  const [selected, setSelected] = useState(0)
  const [step, setStep] = useState(0)
  const [playing, setPlaying] = useState(false)
  const tour = tours[selected]
  const last = tour.stages.length - 1
  const [status, heading, detail] = tour.stages[step]

  useEffect(() => {
    if (!playing) return
    const timer = window.setTimeout(() => {
      setStep(step + 1)
      if (step + 1 === last) setPlaying(false)
    }, 2200)
    return () => window.clearTimeout(timer)
  }, [playing, step, last])

  return (
    <div className={styles.tour}>
      <div className={styles.tourChoices} role="group" aria-label="Choose a sample workflow">
        {tours.map(({ title }, index) => (
          <button key={title} type="button" aria-pressed={selected === index} onClick={() => {
            setPlaying(false)
            setStep(0)
            setSelected(index)
          }}>{title}</button>
        ))}
      </div>
      <div className={styles.tourPanel}>
        <div className={styles.tourToolbar}>
          <p>{tour.example} · Illustrative demo</p>
          <button type="button" className={styles.motionToggle} onClick={() => {
            if (playing) setPlaying(false)
            else {
              if (step === last) setStep(0)
              setPlaying(true)
            }
          }}>{playing ? 'Pause walkthrough' : step === last ? 'Replay walkthrough' : 'Play walkthrough'}</button>
        </div>
        <ol className={styles.tourTrack} aria-label="Walkthrough steps">
          {tour.stages.map(([label], index) => (
            <li key={label}>
              <button type="button" aria-current={step === index ? 'step' : undefined} onClick={() => {
                setPlaying(false)
                setStep(index)
              }}>{label}</button>
            </li>
          ))}
        </ol>
        <div className={styles.tourView} key={`${selected}-${step}`} aria-live={playing ? 'off' : 'polite'}>
          <p className={styles.eyebrow}>{status}</p>
          <h3>{heading}</h3>
          <p>{detail}</p>
        </div>
        <p className={styles.tourOutcome}><strong>Potential result</strong> {tour.outcome}</p>
      </div>
    </div>
  )
}
