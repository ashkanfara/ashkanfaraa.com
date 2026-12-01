import { createConsultationApp } from '@/lib/notion-en'

const limits = { name: 100, email: 254, business: 120, role: 100, workflow: 1300, timing: 40 } as const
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

  const fields = {} as Record<keyof typeof limits, string>
  for (const field of Object.keys(limits) as (keyof typeof limits)[]) {
    const value = input[field]
    if (typeof value !== 'string' || !value.trim() || value.trim().length > limits[field]) {
      return Response.json({ error: 'Check that all fields are complete and within the character limits.' }, { status: 422 })
    }
    fields[field] = value.trim()
  }

  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(fields.email) || !timeframes.includes(fields.timing)) {
    return Response.json({ error: 'Check your email address and timeframe.' }, { status: 422 })
  }

  if (!process.env.NOTION_TOKEN || !process.env.NOTION_CONSULTATION_DB_ID) {
    console.error('[discovery] Notion integration is not configured.')
    return Response.json({ error: unavailable }, { status: 503 })
  }

  try {
    const reason = [
      'AI consulting · Free 20-minute discovery call',
      `Business: ${fields.business}`,
      `Role: ${fields.role}`,
      `Timeframe: ${fields.timing}`,
      '',
      fields.workflow,
    ].join('\n')
    await createConsultationApp({ name: fields.name, email: fields.email, instagram: '', reason }, 'discovery')
    return Response.json({ ok: true }, { status: 201 })
  } catch {
    console.error('[discovery] Notion submission failed.')
    return Response.json({ error: unavailable }, { status: 502 })
  }
}
