'use client'

import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { clarityEvent, clarityTag } from '@/lib/clarity'
import { detectDiscoverySource, isDiscoverySource } from '@/lib/discovery-source'
import styles from '@/app/consulting.module.css'

export function DiscoveryLink({ children, bookingUrl }: { children: ReactNode; bookingUrl?: string }) {
  return <a className={styles.button} href={bookingUrl ? '/en/discovery/intake' : '#discovery'} onClick={() => {
    clarityTag('discovery_traffic_source', discoverySource())
    clarityEvent('discovery_cta_clicked')
    if (bookingUrl) clarityEvent('discovery_intake_started')
  }}>{children}</a>
}

const sourceKey = 'discovery-traffic-source'

function discoverySource() {
  const detected = detectDiscoverySource(new URLSearchParams(window.location.search), document.referrer)
  try {
    if (detected) sessionStorage.setItem(sourceKey, detected)
    const saved = sessionStorage.getItem(sourceKey)
    return detected ?? (isDiscoverySource(saved) ? saved : 'direct_or_unknown')
  } catch {
    return detected ?? 'direct_or_unknown'
  }
}

export function DiscoveryAttribution() {
  useEffect(() => {
    const source = discoverySource()
    if (window.clarity) {
      clarityTag('discovery_traffic_source', source)
      return
    }
    const timer = window.setInterval(() => {
      if (!window.clarity) return
      clarityTag('discovery_traffic_source', source)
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

export function DiscoveryForm({ preparation = false, intake = false, bookingUrl }: { preparation?: boolean; intake?: boolean; bookingUrl?: string }) {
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
    if (intake) data.kind = 'intake'
    if (!preparation) data.trafficSource = discoverySource()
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
      if (intake && bookingUrl) {
        clarityEvent('discovery_intake_received')
        clarityEvent('discovery_calendar_opened')
        window.location.assign(bookingUrl)
        return
      }
      setStatus('sent')
      clarityEvent(preparation ? 'discovery_preparation_received' : intake ? 'discovery_intake_received' : 'discovery_request_received')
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
        {status === 'sent' && (preparation ? 'Thanks. I’ll read your notes before our call.' : intake ? 'Your answers were received. Please email info@ashkanfaraa.com to choose a time.' : 'Request received. I’ll email you to confirm a time for your free 20-minute call.')}
      </p>
      {status !== 'sent' && (
        <form onSubmit={submit} onChange={recordStart} className={styles.form} data-clarity-mask="true">
          <p>{preparation ? 'Use the email address from your booking.' : intake ? 'Answer a few questions first. The booking calendar opens after you submit.' : 'Suggest a time that suits you. I’ll confirm by email.'}</p>
          <div className={styles.formRow}>
            <label>Name<input name="name" autoComplete="name" maxLength={100} required /></label>
            <label>Email<input name="email" type="email" autoComplete="email" maxLength={254} required /></label>
          </div>
          {preparation || intake ? (
            <>
              <div className={styles.formRow}>
                <label>Business<input name="business" autoComplete="organization" maxLength={120} required={intake} /></label>
                <label>Your role<input name="role" autoComplete="organization-title" maxLength={100} required={intake} /></label>
              </div>
              <label>{intake ? 'What would you like to build or improve?' : 'What repeats, and how often?'}
                <textarea name="workflow" rows={4} maxLength={1300} required
                  placeholder={intake ? 'For example, a website that brings in enquiries, a client portal, or a task your team repeats every week.' : undefined} />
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
            {status === 'sending' ? 'Sending…' : intake ? 'Continue to calendar' : preparation ? 'Send my notes' : 'Request my free call'}
          </button>
        </form>
      )}
    </div>
  )
}
