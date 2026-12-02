import { createConsultationApp } from '@/lib/notion-en'

const contactLimits = { name: 100, email: 254 }
const legacyLimits = { business: 120, role: 100, workflow: 1300, timing: 40 }
const timeframes = ['Within a month', 'In one to three months', 'Just exploring']
const unavailable = 'Could not submit your request. Please try again or email info@ashkanfaraa.com.'

export async function POST(request: Request) {
  if (!request.headers.get('content-type')?.startsWith('application/json')) {
    return Response.json({ error: 'Send the form as JSON.' }, { status: 415 })
  }

  const origin = request.headers.get('origin')
  if (origin && origin !== new URL(request.url).origin) {
    return Response.json({ error: 'Submit the form from this website.' }, { status: 403 })
  }

  let body: unknown
  try {
    const raw = await request.text()
    if (raw.length > 16000) return Response.json({ error: 'Request is too long.' }, { status: 413 })
    body = JSON.parse(raw)
  } catch {
    return Response.json({ error: 'Invalid form submission.' }, { status: 400 })
  }

  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return Response.json({ error: 'Invalid form submission.' }, { status: 400 })
  }

  const input = body as Record<string, unknown>
  if (input.website) return Response.json({ error: 'Invalid form submission.' }, { status: 422 })

  // An already-open page from the previous build can still submit its original form.
  const preparation = input.kind === 'preparation'
  const workflowReview = input.kind === 'workflow-review'
  const intake = workflowReview || input.kind === 'booking-intake'
  const legacy = !preparation && !intake && input.preferredTime === undefined
  const limits = legacy
    ? { ...contactLimits, ...legacyLimits }
    : workflowReview ? { ...contactLimits, business: 180, workflow: 1300, process: 900 }
    : preparation || intake ? { ...contactLimits, workflow: 1300 } : { ...contactLimits, preferredTime: 150 }
  const fields: Record<string, string> = {}
  for (const [field, limit] of Object.entries(limits)) {
    const value = input[field]
    if (typeof value !== 'string' || !value.trim() || value.trim().length > limit) {
      return Response.json({ error: 'Check that all required fields are complete and within the character limits.' }, { status: 422 })
    }
    fields[field] = value.trim()
  }

  const notes = input.workflow ?? ''
  if (typeof notes !== 'string' || notes.trim().length > 1300) {
    return Response.json({ error: 'Keep your notes within 1,300 characters.' }, { status: 422 })
  }
  if (preparation || intake) {
    // Older versions of the booking form can still submit without the new fields.
    const optionalDetails = preparation ? { business: 120, role: 100, timing: 40 }
      : workflowReview ? { goal: 250 } : { business: 180, goal: 250 }
    for (const [field, limit] of Object.entries(optionalDetails)) {
      const value = input[field]
      if (value === undefined || value === '') continue
      if (typeof value !== 'string' || value.trim().length > limit || (field === 'timing' && !timeframes.includes(value))) {
        return Response.json({ error: 'Check the optional business details.' }, { status: 422 })
      }
      fields[field] = value.trim()
    }
  }
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(fields.email) || (legacy && !timeframes.includes(fields.timing))) {
    return Response.json({ error: 'Check your email address and requested time.' }, { status: 422 })
  }

  if (!process.env.NOTION_TOKEN || !process.env.NOTION_CONSULTATION_DB_ID) {
    console.error('[discovery] Notion integration is not configured.')
    return Response.json({ error: unavailable }, { status: 503 })
  }

  try {
    const details = legacy || preparation
      ? [fields.business && `Business: ${fields.business}`, fields.role && `Role: ${fields.role}`, fields.timing && `Timeframe: ${fields.timing}`]
      : intake
        ? [fields.business && `Business: ${fields.business}`, fields.goal && `Desired outcome: ${fields.goal}`]
        : [`Preferred meeting time: ${fields.preferredTime}`]
    const title = preparation ? 'AI consulting · Discovery call preparation' : intake ? 'AI consulting · Pre-booking enquiry' : 'AI consulting · Free 20-minute discovery call'
    const reason = [title, ...details, workflowReview ? `Work or project: ${fields.workflow}` : notes.trim(), fields.process && `Current process or requirements: ${fields.process}`]
      .filter(Boolean).join('\n')
    await createConsultationApp({ name: fields.name, email: fields.email, instagram: '', reason }, 'discovery')
    return Response.json({ ok: true }, { status: 201 })
  } catch {
    console.error('[discovery] Notion submission failed.')
    return Response.json({ error: unavailable }, { status: 502 })
  }
}
