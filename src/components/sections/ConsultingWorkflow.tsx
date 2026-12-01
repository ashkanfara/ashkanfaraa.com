'use client'

import { useId, useRef, useState, type KeyboardEvent } from 'react'
import styles from '@/app/consulting.module.css'

const stages = [
  {
    title: 'Discover',
    heading: 'Find where the work gets stuck.',
    description: 'We pick a recurring task, trace what happens today and agree what a better process would look like.',
    example: ['New enquiries arrive', 'The team copies the details', 'Follow-ups depend on memory'],
  },
  {
    title: 'Build',
    heading: 'Give every enquiry a next step.',
    description: 'I connect your existing tools and test the workflow with your team. You decide where a person needs to approve an action.',
    example: ['Capture the enquiry', 'Prepare the follow-up', 'Ask the team to approve'],
  },
  {
    title: 'Improve',
    heading: 'Keep the workflow useful.',
    description: 'We review exceptions, adjust what’s slowing the team down and decide together whether to expand.',
    example: ['Review missed follow-ups', 'Adjust timing and handoffs', 'Apply what works to the next task'],
  },
]

export function ConsultingWorkflow() {
  const id = useId()
  const [active, setActive] = useState(0)
  const tabs = useRef<Array<HTMLButtonElement | null>>([])
  const stage = stages[active]

  function move(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const last = stages.length - 1
    const destinations: Record<string, number> = {
      ArrowDown: (index + 1) % stages.length,
      ArrowUp: (index + last) % stages.length,
      Home: 0,
      End: last,
    }
    const next = destinations[event.key]
    if (next === undefined) return
    event.preventDefault()
    setActive(next)
    tabs.current[next]?.focus()
  }

  return (
    <div className={styles.workflowExplorer}>
      <div role="tablist" aria-label="How we work" aria-orientation="vertical" className={styles.workflowTabs}>
        {stages.map(({ title }, index) => (
          <button
            type="button"
            role="tab"
            key={title}
            id={`${id}-tab-${index}`}
            aria-controls={`${id}-panel`}
            aria-selected={active === index}
            tabIndex={active === index ? 0 : -1}
            ref={node => { tabs.current[index] = node }}
            onKeyDown={event => move(event, index)}
            onClick={() => setActive(index)}
          >
            <span className={styles.stepMarker} aria-hidden="true" />
            {title}
          </button>
        ))}
      </div>
      <div role="tabpanel" id={`${id}-panel`} aria-labelledby={`${id}-tab-${active}`} tabIndex={0} className={styles.workflowStage}>
        <div className={styles.stageContent} key={stage.title}>
          <h3>{stage.heading}</h3>
          <p>{stage.description}</p>
          <p className={styles.exampleLabel}>Example · Customer enquiries</p>
          <ol className={styles.stageJourney}>
            {stage.example.map(step => <li key={step}>{step}</li>)}
          </ol>
        </div>
      </div>
    </div>
  )
}
