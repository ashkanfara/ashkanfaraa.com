'use client'

import { useEffect, useRef, useState } from 'react'
import styles from '@/app/consulting.module.css'

const handoffs = [
  ['Intake', 'Start work sooner', 'New work goes into one place with the details your team needs.'],
  ['Delivery', 'Keep handoffs clear', 'The next person gets the task, due date and context together.'],
  ['Oversight', 'Catch delays early', 'See what’s on track and flag exceptions for a person to review.'],
]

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
      <div className={styles.workflowOutcome}>
        <div>
          <p className={styles.eyebrow}>Built to handle more</p>
          <h3>Take on more work. Keep it under control.</h3>
          <p>New work follows a repeatable process, and your team can see what needs their attention.</p>
        </div>
        <a className={styles.textLink} href="#discovery">Find your first workflow to scale</a>
      </div>
    </div>
  )
}
