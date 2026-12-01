'use client'

import { useRef, useState, type FormEvent } from 'react'
import styles from '@/app/consulting.module.css'

export function DiscoveryForm() {
  const pending = useRef(false)
  const [status, setStatus] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle')
  const [error, setError] = useState('')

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
        {status === 'sent' && 'Request received. I’ll email you to arrange your free 20-minute discovery call.'}
      </p>
      {status !== 'sent' && (
        <form onSubmit={submit} className={styles.form}>
          <div className={styles.formRow}>
            <label>Name<input name="name" autoComplete="name" maxLength={100} required /></label>
            <label>Work email<input name="email" type="email" autoComplete="email" maxLength={254} required /></label>
          </div>
          <div className={styles.formRow}>
            <label>Business<input name="business" autoComplete="organization" maxLength={120} required /></label>
            <label>Your role<input name="role" autoComplete="organization-title" maxLength={100} required /></label>
          </div>
          <label>What repeats, and how often?
            <textarea name="workflow" rows={4} maxLength={1300} required placeholder="We copy new enquiries into our CRM every morning…" />
          </label>
          <label>When would you like to start?
            <select name="timing" defaultValue="" required>
              <option value="" disabled>Select a timeframe</option>
              <option>Within a month</option>
              <option>In one to three months</option>
              <option>Just exploring</option>
            </select>
          </label>
          <div className={styles.trap} aria-hidden="true">
            <label>Leave this field empty<input name="website" tabIndex={-1} autoComplete="off" /></label>
          </div>
          <p className={styles.formNote}>I’ll use these details to respond to your enquiry. Please leave out confidential customer information.</p>
          {status === 'error' && <p role="alert" className={styles.error}>{error}</p>}
          <button className={styles.button} type="submit" disabled={status === 'sending'}>
            {status === 'sending' ? 'Sending…' : 'Request my discovery call'}
          </button>
        </form>
      )}
    </div>
  )
}
