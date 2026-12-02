'use client'

import { useEffect, useRef, useState } from 'react'
import styles from '@/app/consulting.module.css'

const handoffs = [
  ['Sales', 'Quote approved', 'The agreed scope and price become the starting point.'],
  ['Operations', 'Job ready to start', 'The team receives the scope, dates and owner in one place.'],
  ['Finance', 'Invoice ready to review', 'The agreed details carry through to a draft invoice.'],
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
        <p>Illustrative workflow</p>
        {allowMotion && <button className={styles.motionToggle} type="button" onClick={() => setPaused(current => !current)}>
          {paused ? 'Play motion' : 'Pause motion'}
        </button>}
      </div>
      <ol className={styles.handoff} aria-label="Quote-to-invoice workflow">
        {handoffs.map(([team, title, detail]) => (
          <li key={team}>
            <span className={styles.handoffNode} aria-hidden="true" />
            <span className={styles.eyebrow}>{team}</span>
            <strong>{title}</strong>
            <span className={styles.handoffDetail}>{detail}</span>
          </li>
        ))}
      </ol>
    </div>
  )
}
