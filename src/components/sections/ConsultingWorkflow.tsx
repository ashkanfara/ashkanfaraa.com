'use client'

import { useEffect, useRef, useState } from 'react'
import styles from '@/app/consulting.module.css'

const stages = [
  { title: 'Capture', heading: 'A message arrives', detail: 'Can you send me an updated quote?', status: 'New enquiry' },
  { title: 'Draft', heading: 'A reply takes shape', detail: 'Pull the quote details together and prepare a reply.', status: 'Draft ready' },
  { title: 'Review', heading: 'Your team decides', detail: 'Check the draft before it goes to the customer.', status: 'Ready for review' },
]

export function ConsultingWorkflow() {
  const runway = useRef<HTMLDivElement>(null)
  const scene = useRef<HTMLDivElement>(null)
  const video = useRef<HTMLVideoElement>(null)
  const [paused, setPaused] = useState(false)
  const [inView, setInView] = useState(false)
  const [allowMotion, setAllowMotion] = useState(false)
  const [active, setActive] = useState(0)

  useEffect(() => {
    const preference = window.matchMedia('(prefers-reduced-motion: reduce)')
    const update = () => setAllowMotion(!preference.matches)
    update()
    preference.addEventListener('change', update)
    return () => preference.removeEventListener('change', update)
  }, [])

  useEffect(() => {
    const panel = scene.current
    if (!panel) return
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

  useEffect(() => {
    const track = runway.current
    const panel = scene.current
    if (!track || !panel || !allowMotion || paused || !inView) return
    let frame = 0

    function draw() {
      frame = 0
      if (!track || !panel) return
      const style = getComputedStyle(panel)
      const top = Number.parseFloat(style.top) || 0
      const distance = track.clientHeight - panel.clientHeight
      const progress = style.position === 'sticky' && distance > 0
        ? Math.min(1, Math.max(0, (top - track.getBoundingClientRect().top) / distance))
        : 1
      panel.style.setProperty('--assembly', String(progress))
    }

    function schedule() {
      if (!frame) frame = window.requestAnimationFrame(draw)
    }

    schedule()
    window.addEventListener('scroll', schedule, { passive: true })
    window.addEventListener('resize', schedule, { passive: true })
    return () => {
      window.removeEventListener('scroll', schedule)
      window.removeEventListener('resize', schedule)
      window.cancelAnimationFrame(frame)
    }
  }, [allowMotion, paused, inView])

  return (
    <div className={styles.workflowRunway} ref={runway} data-motion={allowMotion} data-paused={paused}>
      <div className={styles.workflowExplorer} ref={scene}>
        {allowMotion && inView && (
          <video ref={video} className={styles.workflowVideo} src="/video/workflow-light.mp4" muted loop playsInline preload="none" aria-hidden="true" />
        )}
        <div className={styles.diagramHeader}>
          <p>Interactive demo · Customer enquiries</p>
          {allowMotion && <button className={styles.motionToggle} type="button" onClick={() => setPaused(current => !current)}>
            {paused ? 'Play motion' : 'Pause motion'}
          </button>}
        </div>
        <ol className={styles.assemblyLayers} aria-label="Customer enquiry workflow">
          {stages.map((stage, index) => (
            <li key={stage.title} className={styles.assemblyLayer}>
              <button type="button" className={styles.layerButton} aria-pressed={active === index} onClick={() => setActive(index)}>
                <span className={styles.layerStep}>{stage.title}</span>
                <strong>{stage.heading}</strong>
                <span className={styles.layerStatus}>{stage.status}</span>
              </button>
            </li>
          ))}
        </ol>
        <p className={styles.assemblyDetail} role="status">{stages[active].detail}</p>
        <div className={styles.assemblyResults}>
          <p className={styles.eyebrow}>Potential results</p>
          <ul>
            <li>Less time drafting replies</li>
            <li>Fewer missed follow-ups</li>
            <li>More chances to win the work</li>
          </ul>
        </div>
      </div>
    </div>
  )
}
