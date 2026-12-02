'use client'

import { useState } from 'react'
import styles from '@/app/consulting.module.css'

const stages = [
  { title: 'Enquiry arrives', detail: 'Capture the key details.' },
  { title: 'Reply is drafted', detail: 'Prepare a helpful response.' },
  { title: 'Your team approves', detail: 'Review before anything goes out.' },
]

export function ConsultingWorkflow() {
  const [paused, setPaused] = useState(false)

  return (
    <div className={styles.workflowExplorer} data-paused={paused}>
      <div className={styles.diagramHeader}>
        <p>Example · Customer enquiries</p>
        <button className={styles.motionToggle} type="button" onClick={() => setPaused(current => !current)}>
          {paused ? 'Play animation' : 'Pause animation'}
        </button>
      </div>
      <ol className={styles.stageJourney} aria-label="Customer enquiry workflow">
        {stages.map(stage => (
          <li key={stage.title}>
            <span className={styles.diagramNode} aria-hidden="true" />
            <strong>{stage.title}</strong>
            <span>{stage.detail}</span>
          </li>
        ))}
      </ol>
    </div>
  )
}
