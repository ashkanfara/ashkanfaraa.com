'use client'

import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { clarityEvent, clarityTag } from '@/lib/clarity'
import styles from '@/app/consulting.module.css'

export function DiscoveryLink({ children }: { children: ReactNode }) {
  return <a className={styles.button} href="#discovery" onClick={() => clarityEvent('discovery_cta_clicked')}>{children}</a>
}

export function DiscoveryForm() {
  const pending = useRef(false)
  const started = useRef(false)
  const [status, setStatus] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle')
  const [error, setError] = useState('')

  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    let linkedinReferrer = false
    if (document.referrer) {
      const host = new URL(document.referrer).hostname
      linkedinReferrer = host === 'linkedin.com' || host.endsWith('.linkedin.com')
    }
    if (params.get('utm_source')?.toLowerCase() === 'linkedin' || linkedinReferrer) {
      clarityTag('discovery_traffic_source', 'linkedin')
    }
  }, [])

  function recordStart() {
    if (started.current) return
    started.current = true
    clarityEvent('discovery_request_started')
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (pending.current) return
    const data = Object.fromEntries(new FormData(event.currentTarget))
    pending.current = true
    setStatus('sending')
    try {
      const response = await fetch('/api/en/discovery', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      })
      const result = await response.json()
      if (!response.ok || result.ok !== true) {
        setError(result.error || 'Please try again or email info@ashkanfaraa.com.')
        setStatus('error')
        return
      }
      setStatus('sent')
      clarityEvent('discovery_request_received')
    } catch {
      setError('Please try again or email info@ashkanfaraa.com.')
      setStatus('error')
    } finally {
      pending.current = false
    }
  }

  return (
    <div className={styles.formPanel}>
      <p role="status" className={status === 'sent' ? styles.confirmation : undefined}>
        {status === 'sent' && 'Request received. I’ll email you to confirm a time for your free 20-minute call.'}
      </p>
      {status !== 'sent' && (
        <form onSubmit={submit} onChange={recordStart} className={styles.form} data-clarity-mask="true">
          <p>Suggest a time that suits you. I’ll confirm by email.</p>
          <div className={styles.formRow}>
            <label>Name<input name="name" autoComplete="name" maxLength={100} required /></label>
            <label>Email<input name="email" type="email" autoComplete="email" maxLength={254} required /></label>
          </div>
          <label>Preferred meeting time, including time zone
            <input name="preferredTime" maxLength={150} required placeholder="e.g. Thursday morning, Melbourne time" />
          </label>
          <label>What would you like help with? (optional)
            <textarea name="workflow" rows={3} maxLength={1300} />
          </label>
          <div className={styles.trap} aria-hidden="true">
            <label>Leave this field empty<input name="website" tabIndex={-1} autoComplete="off" /></label>
          </div>
          <p className={styles.formNote}>I’ll use these details to respond. Please leave out confidential information.</p>
          {status === 'error' && <p role="alert" className={styles.error}>{error}</p>}
          <button className={styles.button} type="submit" disabled={status === 'sending'}>
            {status === 'sending' ? 'Sending…' : 'Book my free call'}
          </button>
        </form>
      )}
    </div>
  )
}
