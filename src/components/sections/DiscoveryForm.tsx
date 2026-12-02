'use client'

import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { clarityEvent, clarityTag } from '@/lib/clarity'
import styles from '@/app/consulting.module.css'

export function DiscoveryLink({ children }: { children: ReactNode }) {
  return <a className={styles.button} href="#discovery" onClick={() => clarityEvent('discovery_cta_clicked')}>{children}</a>
}

export function DiscoveryAttribution() {
  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const host = document.referrer ? new URL(document.referrer).hostname : ''
    if (params.get('utm_source')?.toLowerCase() !== 'linkedin' && host !== 'linkedin.com' && !host.endsWith('.linkedin.com')) return
    if (window.clarity) {
      clarityTag('discovery_traffic_source', 'linkedin')
      return
    }
    const timer = window.setInterval(() => {
      if (!window.clarity) return
      clarityTag('discovery_traffic_source', 'linkedin')
      window.clearInterval(timer)
    }, 250)
    const stop = window.setTimeout(() => window.clearInterval(timer), 5000)
    return () => {
      window.clearInterval(timer)
      window.clearTimeout(stop)
    }
  }, [])
  return null
}

export function DiscoveryForm({ preparation = false, bookingUrl }: { preparation?: boolean; bookingUrl?: string }) {
  const intake = Boolean(bookingUrl) && !preparation
  const pending = useRef(false)
  const started = useRef(false)
  const [status, setStatus] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle')
  const [error, setError] = useState('')

  function recordStart() {
    if (started.current) return
    started.current = true
    if (!preparation) clarityEvent('discovery_request_started')
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (pending.current) return
    const data = Object.fromEntries(new FormData(event.currentTarget))
    if (preparation) data.kind = 'preparation'
    if (intake) data.kind = 'workflow-review'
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
      clarityEvent(preparation ? 'discovery_preparation_received' : 'discovery_request_received')
      if (intake && bookingUrl) {
        clarityEvent('discovery_booking_started')
        window.location.assign(bookingUrl)
      }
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
        {status === 'sent' && (preparation ? 'Thanks. I’ll read your notes before our call.' : intake ? 'Details saved. Opening the calendar…' : 'Request received. I’ll email you to confirm a time for your free 20-minute call.')}
      </p>
      {status === 'sent' && intake && <a className={styles.button} href={bookingUrl}>Open booking calendar</a>}
      {status !== 'sent' && (
        <form onSubmit={submit} onChange={recordStart} className={styles.form} data-clarity-mask="true">
          <p>{preparation ? 'Use the email address from your booking.' : intake ? 'Tell me about one process or project. Then choose a time.' : 'Suggest a time that suits you. I’ll confirm by email.'}</p>
          <div className={styles.formRow}>
            <label>Name<input name="name" autoComplete="name" maxLength={100} required /></label>
            <label>Email<input name="email" type="email" autoComplete="email" maxLength={254} required /></label>
          </div>
          {preparation ? (
            <>
              <div className={styles.formRow}>
                <label>Business<input name="business" autoComplete="organization" maxLength={120} /></label>
                <label>Your role<input name="role" autoComplete="organization-title" maxLength={100} /></label>
              </div>
              <label>What repeats, and how often?
                <textarea name="workflow" rows={4} maxLength={1300} required />
              </label>
              <label>When would you like to start?
                <select name="timing" defaultValue="">
                  <option value="">Select a timeframe (optional)</option>
                  <option>Within a month</option>
                  <option>In one to three months</option>
                  <option>Just exploring</option>
                </select>
              </label>
            </>
          ) : intake ? (
            <>
              <label>What does your business do?
                <input name="business" maxLength={180} placeholder="e.g. We run a commercial cleaning business." required />
              </label>
              <label>What would you like to improve or build?
                <textarea name="workflow" rows={3} maxLength={1300} placeholder="e.g. We need a client portal so we can stop chasing paperwork." required />
              </label>
              <label>How does it work today, or what should the new tool do?
                <textarea name="process" rows={3} maxLength={900} placeholder="Tell me what happens now, or who would use the new tool and what they need it to do." required />
              </label>
              <label>What would a good result look like? (optional)
                <input name="goal" maxLength={250} placeholder="e.g. Get orders to the team faster." />
              </label>
            </>
          ) : (
            <>
              <label>Preferred meeting time, including time zone
                <input name="preferredTime" maxLength={150} required placeholder="e.g. Thursday morning, Melbourne time" />
              </label>
              <label>What would you like help with? (optional)
                <textarea name="workflow" rows={3} maxLength={1300} />
              </label>
            </>
          )}
          <div className={styles.trap} aria-hidden="true">
            <label>Leave this field empty<input name="website" tabIndex={-1} autoComplete="off" /></label>
          </div>
          <p className={styles.formNote}>I’ll use these details to respond. Please leave out confidential information.</p>
          {status === 'error' && <p role="alert" className={styles.error}>{error}</p>}
          <button className={styles.button} type="submit" disabled={status === 'sending'}>
            {status === 'sending' ? 'Sending…' : preparation ? 'Send my notes' : intake ? 'Continue to calendar' : 'Request my free call'}
          </button>
        </form>
      )}
    </div>
  )
}
