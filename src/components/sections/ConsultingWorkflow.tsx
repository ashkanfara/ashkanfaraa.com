'use client'

import { useEffect, useRef, useState } from 'react'
import styles from '@/app/consulting.module.css'

const handoffs = [
  ['Intake', 'Start work sooner', 'New work goes into one place with the details your team needs.'],
  ['Delivery', 'Keep handoffs clear', 'The next person gets the task, due date and context together.'],
  ['Oversight', 'Catch delays early', 'See what’s on track and flag exceptions for a person to review.'],
]

const hoursFormat = new Intl.NumberFormat('en-AU', { maximumFractionDigits: 1 })
const moneyFormat = new Intl.NumberFormat('en-AU', { style: 'currency', currency: 'AUD', maximumFractionDigits: 0 })

function WorkflowEstimate() {
  const [frequency, setFrequency] = useState(12)
  const [minutes, setMinutes] = useState(10)
  const [hourlyCost, setHourlyCost] = useState('')
  const hours = frequency * minutes / 60
  const cost = Number(hourlyCost)

  return (
    <div className={styles.workflowEstimate}>
      <div>
        <p className={styles.eyebrow}>Illustrative estimate</p>
        <h3>What could your team get back?</h3>
        <p>Change the numbers to match one task.</p>
      </div>
      <div className={styles.estimateControls}>
        <label>Times per week <strong>{frequency}</strong>
          <input type="range" min="1" max="100" value={frequency} onChange={event => setFrequency(event.currentTarget.valueAsNumber)} />
        </label>
        <label>Minutes you could remove each time <strong>{minutes}</strong>
          <input type="range" min="1" max="60" value={minutes} onChange={event => setMinutes(event.currentTarget.valueAsNumber)} />
        </label>
        <label className={styles.hourlyCost}>
          Staff cost per hour (AUD, optional)
          <input type="number" min="0" step="any" inputMode="decimal" placeholder="e.g. 50" value={hourlyCost} onChange={event => setHourlyCost(event.currentTarget.value)} />
        </label>
      </div>
      <output className={styles.estimateTotal}>
        <strong>{hoursFormat.format(hours)} hours</strong> of staff time per week
        {cost > 0 && Number.isFinite(cost * hours) && <span>{moneyFormat.format(cost * hours)} in staff time per week</span>}
      </output>
      <p className={styles.estimateNote}>Based on your inputs. Staff time value represents capacity your team could use elsewhere.</p>
    </div>
  )
}

export function ConsultingWorkflow() {
  const scene = useRef<HTMLDivElement>(null)
  const video = useRef<HTMLVideoElement>(null)
  const [inView, setInView] = useState(false)
  const [allowMotion, setAllowMotion] = useState(false)
  const [paused, setPaused] = useState(false)

  useEffect(() => {
    const preference = window.matchMedia('(prefers-reduced-motion: reduce)')
    const update = () => setAllowMotion(!preference.matches)
    update()
    preference.addEventListener('change', update)
    return () => preference.removeEventListener('change', update)
  }, [])

  useEffect(() => {
    const panel = scene.current
    if (!panel || !('IntersectionObserver' in window)) return
    const observer = new IntersectionObserver(([entry]) => setInView(entry.isIntersecting))
    observer.observe(panel)
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    const player = video.current
    if (!player) return
    if (allowMotion && inView && !paused) void player.play().catch(() => {})
    else player.pause()
  }, [allowMotion, inView, paused])

  return (
    <div className={styles.workflowExplorer} ref={scene} data-playing={allowMotion && inView && !paused}>
      {allowMotion && inView && (
        <video ref={video} className={styles.workflowVideo} src="/video/workflow-light.mp4" muted loop playsInline preload="none" aria-hidden="true" />
      )}
      <div className={styles.diagramHeader}>
        <p>Example · From new work to delivery</p>
        {allowMotion && <button className={styles.motionToggle} type="button" onClick={() => setPaused(current => !current)}>
          {paused ? 'Play motion' : 'Pause motion'}
        </button>}
      </div>
      <ol className={styles.handoff} aria-label="New work to delivery workflow">
        {handoffs.map(([team, title, detail]) => (
          <li key={team}>
            <span className={styles.handoffNode} aria-hidden="true" />
            <span className={styles.eyebrow}>{team}</span>
            <strong>{title}</strong>
            <span className={styles.handoffDetail}>{detail}</span>
          </li>
        ))}
      </ol>
      <WorkflowEstimate />
    </div>
  )
}
