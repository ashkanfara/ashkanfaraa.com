import { DM_ROUTINE_PROMPT_VERSION } from '@/lib/dm-routine-contract'
/**
 * POST /api/dm-draft-callback
 *
 * Receives a completed draft from the Claude Routine, validates it server-side,
 * then transitions the authoritative instagram_dm_buffer row from
 * DRAFT_GENERATING → PENDING_REVIEW.
 *
 * Saves the complete draft for review. Eligible enrolled conversations can send
 * automatically only through the shared atomic conversation claim. Regeneration
 * and drafts beyond the automatic length limit remain for human review.
 *
 * Auth:
 *   Authorization: Bearer <DM_WORKER_CALLBACK_SECRET or legacy DM_CALLBACK_SECRET>
 *   — constant-time comparison
 *   — not admin-session: caller is the Claude Routine, not a browser
 *   — callback secrets are never logged or returned
 *
 * Expected JSON body:
 *   { buffer_id, sender_id, generation_id, draft_text, prompt_version, draft_source }
 *
 * Returns:
 *   200 { ok: true }                      — accepted + written
 *   200 { ok: true, noop: true }          — idempotent duplicate, no write
 *   400 { ok: false, error: string }      — bad JSON / missing fields
 *   401 { ok: false, error: 'Unauthorized' }
 *   409 { ok: false, error: string }      — stale / superseded / blocked / window closed
 *   422 { ok: false, error: string }      — validation failure
 *   502 { ok: false, error: string }      — DB error
 *   503 { ok: false, error: string }      — env not configured
 */

import { NextRequest, NextResponse } from 'next/server'
import { timingSafeEqual } from 'crypto'
import {
  supabaseConfigured,
  archiveWindowClosedSiblingsForSender,
  isAutoModeActive,
  getAutoModeRecord,
  upsertAutoModeEnrollment,
  claimDmForSend,
  saveDmFeedback,
} from '@/lib/supabase'
import { sendViaEngine } from '@/lib/dm-send-engine'
import { writeConversationMemoryDurable } from '@/lib/dm-conversation-context'

const SUPABASE_BASE = () => (process.env.SUPABASE_URL ?? '').replace(/\/$/, '')
const SUPABASE_HEADERS = () => ({
  apikey:         process.env.SUPABASE_SERVICE_ROLE_KEY ?? '',
  Authorization: `Bearer ${process.env.SUPABASE_SERVICE_ROLE_KEY ?? ''}`,
  'Content-Type': 'application/json',
})

const EXPECTED_PROMPT_VERSION = DM_ROUTINE_PROMPT_VERSION
const EXPECTED_DRAFT_SOURCE   = 'CLAUDE_ROUTINE_v1'
const MAX_DRAFT_LENGTH        = 1000
// Preserve the complete draft for review when it exceeds the automatic-send limit.
const MAX_AUTO_SEND_LENGTH    = 400
const MAX_COVERED_BUFFER_IDS  = 1000
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/
// ── Auth ─────────────────────────────────────────────────────────────────────

function verifyBearer(req: NextRequest): boolean {
  // The dedicated worker key takes precedence; the shared key is a legacy fallback only.
  const secret = process.env.DM_WORKER_CALLBACK_SECRET || process.env.DM_CALLBACK_SECRET
  if (!secret) return false

  const authHeader = req.headers.get('authorization') ?? ''
  if (!authHeader.startsWith('Bearer ')) return false
  const provided = authHeader.slice('Bearer '.length)

  // Constant-time comparison — pad both to same length to prevent length-leak
  const buf1 = Buffer.alloc(512, 0)
  const buf2 = Buffer.alloc(512, 0)
  buf1.write(secret,   0, 'utf8')
  buf2.write(provided, 0, 'utf8')
  try {
    return timingSafeEqual(buf1, buf2) && secret === provided
  } catch {
    return false
  }
}

// ── DB row types ──────────────────────────────────────────────────────────────

interface DmRow {
  id:                    string
  sender_id:             string
  created_at:            string
  failed_reason:         string | null
  processed:             boolean
  response_sent:         boolean
  response_text:         string | null
  draft_source:          string | null
  generation_id:         string | null
  admin_regen:           boolean
  message_text:          string | null
}

interface ConvState {
  conversation_owner: string | null
}

// ── DB helpers ────────────────────────────────────────────────────────────────

async function fetchRow(bufferId: string): Promise<DmRow | null> {
  const res = await fetch(
    `${SUPABASE_BASE()}/rest/v1/instagram_dm_buffer` +
    `?id=eq.${encodeURIComponent(bufferId)}` +
    `&select=id,sender_id,created_at,failed_reason,processed,response_sent,response_text,draft_source,generation_id,admin_regen,message_text` +
    `&limit=1`,
    { headers: SUPABASE_HEADERS() }
  )
  if (!res.ok) return null
  const rows = await res.json() as DmRow[]
  return rows[0] ?? null
}

async function isBlocked(senderId: string): Promise<boolean> {
  const res = await fetch(
    `${SUPABASE_BASE()}/rest/v1/dm_blocklist` +
    `?sender_id=eq.${encodeURIComponent(senderId)}` +
    `&select=sender_id&limit=1`,
    { headers: SUPABASE_HEADERS() }
  )
  if (!res.ok) throw new Error('Blocklist check unavailable')
  const rows = await res.json() as { sender_id: string }[]
  if (!Array.isArray(rows) || rows.length > 1 || rows.some(r => typeof r.sender_id !== 'string'))
    throw new Error('Invalid blocklist check receipt')
  return rows.length > 0
}

async function fetchConvState(senderId: string): Promise<ConvState | null> {
  const res = await fetch(
    `${SUPABASE_BASE()}/rest/v1/conversation_state` +
    `?sender_id=eq.${encodeURIComponent(senderId)}` +
    `&select=conversation_owner&limit=1`,
    { headers: SUPABASE_HEADERS() }
  )
  if (!res.ok) throw new Error('Conversation ownership check unavailable')
  const rows = await res.json() as ConvState[]
  if (!Array.isArray(rows) || rows.length > 1 || rows.some(r =>
    r.conversation_owner !== null && typeof r.conversation_owner !== 'string'))
    throw new Error('Invalid conversation ownership check receipt')
  return rows[0] ?? null
}

// ── Handler ───────────────────────────────────────────────────────────────────

export async function POST(req: NextRequest): Promise<NextResponse> {
  // ── 1. Auth ───────────────────────────────────────────────────
  if (!verifyBearer(req))
    return NextResponse.json({ ok: false, error: 'Unauthorized' }, { status: 401 })

  // ── 2. Parse body ─────────────────────────────────────────────
  let body: Record<string, unknown>
  try { body = await req.json() }
  catch { return NextResponse.json({ ok: false, error: 'Invalid JSON' }, { status: 400 }) }

  // ── 3. Field validation ───────────────────────────────────────
  const buffer_id      = typeof body.buffer_id      === 'string' ? body.buffer_id.trim()      : ''
  const sender_id      = typeof body.sender_id      === 'string' ? body.sender_id.trim()      : ''
  const generation_id  = typeof body.generation_id  === 'string' ? body.generation_id.trim()  : ''
  const draft_text     = typeof body.draft_text     === 'string' ? body.draft_text.trim()     : ''
  const prompt_version = typeof body.prompt_version === 'string' ? body.prompt_version.trim() : ''
  const draft_source   = typeof body.draft_source   === 'string' ? body.draft_source.trim()   : ''
  // Optional: Routine signals that this sender qualifies for auto-mode.
  // auto_approved: the Routine's LLM classification verdict
  // enrolled_reason: MIGRATION_LEAD | COURSE_LEAD | CONSULTATION_LEAD (only present when auto_approved=true)
  // We verify and record enrollment independently via DB — never trust these fields alone.
  const routine_auto_approved  = body.auto_approved === true
  const routine_enrolled_reason = typeof body.enrolled_reason === 'string' ? body.enrolled_reason.trim() : ''

  if (!buffer_id)
    return NextResponse.json({ ok: false, error: 'buffer_id is required' }, { status: 422 })
  if (!sender_id)
    return NextResponse.json({ ok: false, error: 'sender_id is required' }, { status: 422 })
  if (!generation_id)
    return NextResponse.json({ ok: false, error: 'generation_id is required' }, { status: 422 })
  if (!draft_text)
    return NextResponse.json({ ok: false, error: 'draft_text is required' }, { status: 422 })
  // Metadata is copied by the trusted worker from its input, never model-authored.
  // Legacy callbacks cover only their primary row. Invalid coverage is rejected.
  const coveredIds = body.covered_buffer_ids === undefined ? [buffer_id] : body.covered_buffer_ids
  if (!Array.isArray(coveredIds) || coveredIds.length === 0 || coveredIds.length > MAX_COVERED_BUFFER_IDS ||
      coveredIds.some(id => typeof id !== 'string' || !UUID_PATTERN.test(id)) ||
      new Set(coveredIds).size !== coveredIds.length || !coveredIds.includes(buffer_id))
    return NextResponse.json({ ok: false, error: 'Invalid covered_buffer_ids' }, { status: 422 })
  if (draft_text.length > MAX_DRAFT_LENGTH)
    return NextResponse.json({ ok: false, error: `draft_text too long (max ${MAX_DRAFT_LENGTH} chars)` }, { status: 422 })
  if (prompt_version !== EXPECTED_PROMPT_VERSION)
    return NextResponse.json({ ok: false, error: `Unexpected prompt_version: ${prompt_version}` }, { status: 422 })
  if (draft_source !== EXPECTED_DRAFT_SOURCE)
    return NextResponse.json({ ok: false, error: `Unexpected draft_source: ${draft_source}` }, { status: 422 })

  // ── 4. Env check ──────────────────────────────────────────────
  if (!supabaseConfigured())
    return NextResponse.json({ ok: false, error: 'Supabase not configured' }, { status: 503 })

  // ── 5. Load authoritative row ─────────────────────────────────
  const row = await fetchRow(buffer_id)
  if (!row)
    return NextResponse.json({ ok: false, error: 'Row not found' }, { status: 409 })

  // ── 6. sender_id must match authoritative row (do NOT trust callback) ──
  if (row.sender_id !== sender_id)
    return NextResponse.json({ ok: false, error: 'sender_id mismatch' }, { status: 409 })

  // ── 7. generation_id must match (stale result if not) ─────────
  if (row.generation_id !== generation_id)
    return NextResponse.json({ ok: false, error: 'Stale callback — generation_id mismatch' }, { status: 409 })

  // ── 8. Duplicate detection ────────────────────────────────────
  // If the row is already PENDING_REVIEW with the same generation_id, this is an
  // idempotent re-delivery. Return success without writing again.
  if (
    row.failed_reason === 'PENDING_REVIEW' &&
    row.generation_id === generation_id &&
    row.draft_source  === EXPECTED_DRAFT_SOURCE
  ) {
    console.log(`[dm-draft-callback] Duplicate callback — already PENDING_REVIEW | buffer_id=${buffer_id}`)
    return NextResponse.json({ ok: true, noop: true })
  }

  // ── 9. response_sent guard ────────────────────────────────────
  if (row.response_sent)
    return NextResponse.json({ ok: false, error: 'Message already sent — cannot overwrite' }, { status: 409 })

  // ── 10. State must still be DRAFT_GENERATING ──────────────────
  // Any other state means something superseded this generation:
  // a human wrote a draft, a retry was triggered, or a newer inbound arrived.
  if (row.failed_reason !== 'DRAFT_GENERATING')
    return NextResponse.json({
      ok:    false,
      error: `Row is no longer in DRAFT_GENERATING state (current: ${row.failed_reason})`,
    }, { status: 409 })

  // ── 11. Blocklist check ───────────────────────────────────────
  let blocked: boolean
  let convState: ConvState | null
  try {
    blocked = await isBlocked(row.sender_id)
    convState = await fetchConvState(row.sender_id)
  } catch {
    return NextResponse.json({ ok: false, error: 'Send safety checks unavailable' }, { status: 503 })
  }
  if (blocked)
    return NextResponse.json({ ok: false, error: 'Sender is blocked' }, { status: 409 })

  // ── 13. human_temp takeover check ────────────────────────────
  if (convState?.conversation_owner === 'human_temp')
    return NextResponse.json({ ok: false, error: 'Conversation is under human takeover' }, { status: 409 })

  // ── 14. Conditional PATCH (optimistic concurrency) ───────────
  // WHERE includes generation_id + failed_reason to guard against concurrent writes.
  // If 0 rows are patched, state changed between our read and this write → reject.
  const patchRes = await fetch(
    `${SUPABASE_BASE()}/rest/v1/instagram_dm_buffer` +
    `?id=eq.${encodeURIComponent(buffer_id)}` +
    `&generation_id=eq.${encodeURIComponent(generation_id)}` +
    `&failed_reason=eq.DRAFT_GENERATING` +
    `&response_sent=eq.false`,
    {
      method:  'PATCH',
      headers: { ...SUPABASE_HEADERS(), Prefer: 'return=representation' },
      body:    JSON.stringify({
        response_text:         draft_text,
        draft_source:          EXPECTED_DRAFT_SOURCE,
        failed_reason:         'PENDING_REVIEW',
        processed:             true,
        processing:            false,
        processing_started_at: null,
        response_sent:         false,
        draft_context_ids:     coveredIds,
        // generation_id is intentionally NOT cleared — preserved for idempotency detection
      }),
    }
  )

  if (!patchRes.ok) {
    console.error('[dm-draft-callback] PATCH failed:', patchRes.status, await patchRes.text())
    return NextResponse.json({ ok: false, error: 'Failed to save draft' }, { status: 502 })
  }

  const patched = await patchRes.json() as { id: string }[]
  if (patched.length === 0) {
    console.warn(`[dm-draft-callback] Optimistic concurrency: 0 rows patched | buffer_id=${buffer_id}`)
    return NextResponse.json({
      ok:    false,
      error: 'Row state changed before draft could be written — stale callback',
    }, { status: 409 })
  }

  console.log(
    `[dm-draft-callback] ✓ Draft accepted | buffer_id=${buffer_id} ` +
    `generation_id=${generation_id} source=${EXPECTED_DRAFT_SOURCE}`
  )

  // Archive any window-closed siblings. Fire-and-forget; non-fatal.
  archiveWindowClosedSiblingsForSender(row.sender_id, buffer_id).catch(e =>
    console.error('[dm-draft-callback] archive window-closed siblings failed (non-fatal):', e)
  )

  // ── Enrollment renewal for already-enrolled senders ───────────────────────
  // Per spec: every authentic inbound message from an enrolled sender renews the
  // 48h window, regardless of what the Routine classifies this conversation as.
  // This uses row.created_at (the DB row's creation time) as the inbound timestamp
  // and buffer_id as the dedup key — the same values used for initial enrollment.
  // Non-fatal: if renewal fails, the existing enrollment continues to its current expiry.
  try {
    const existingRecord = await getAutoModeRecord(row.sender_id, 'default')
    if (existingRecord) {
      await upsertAutoModeEnrollment({
        senderId:          row.sender_id,
        igAccountId:       'default',
        enrolledReason:    existingRecord.enrolledReason,
        inboundMessageId:  buffer_id,
        inboundTs:         row.created_at,
        conversationScore: existingRecord.conversationScore,
      })
      console.log(
        `[dm-draft-callback] Enrollment renewed | sender=${row.sender_id}` +
        ` reason=${existingRecord.enrolledReason}`
      )
    }
  } catch (e) {
    console.error('[dm-draft-callback] Enrollment renewal failed (non-fatal):', e)
  }

  // ── Auto-mode send ────────────────────────────────────────────────────────
  // Conditions (ALL must hold):
  //   1. Routine signalled auto_approved=true in the callback payload
  //   2. DB independently confirms sender is enrolled and enrollment has not expired
  //   3. Sender is not blocked and not under human_temp takeover (already checked above)
  //
  // Awaited — not fire-and-forget — so the HTTP response is not returned before the
  // outcome write completes. This prevents the serverless function from being torn down
  // before markDmSent / markDmWindowClosed / markDmStatusUnknown finishes.
  // Admin-initiated regeneration: admin_regen=true was set by retry-draft.
  // Never auto-send regardless of Routine classification — leave in PENDING_REVIEW for review.
  if (row.admin_regen)
    return NextResponse.json({ ok: true })

  if (draft_text.length > MAX_AUTO_SEND_LENGTH)
    return NextResponse.json({ ok: true, review_required: true, reason: 'auto_reply_too_long' })

  if (routine_auto_approved) {
    // If Routine provided a classification reason, enroll (or renew) this sender.
    // This is the ONLY enrollment path for new senders: the Routine's LLM output is
    // the approved classifier. Intake renewals happen at intake time; initial enrollment
    // happens here, using the DB row's created_at as the inbound timestamp (authoritative
    // inbound event time, not the callback clock). buffer_id is the dedup key.
    if (routine_enrolled_reason) {
      await upsertAutoModeEnrollment({
        senderId:          row.sender_id,
        igAccountId:       'default',
        enrolledReason:    routine_enrolled_reason,
        inboundMessageId:  buffer_id,
        inboundTs:         row.created_at,
        conversationScore: 0,
      }).catch(e =>
        console.error('[dm-draft-callback] enrollment upsert failed (non-fatal, will not auto-send):', e)
      )
    }

    const enrolled = await isAutoModeActive(row.sender_id, 'default').catch(() => false)
    if (enrolled) {
      console.log(
        `[dm-draft-callback] Auto-mode send | buffer_id=${buffer_id} sender=${row.sender_id}`
      )
      // Claim: PENDING_REVIEW → SENDING (atomic)
      const claimed = await claimDmForSend(buffer_id, draft_text, generation_id, 'auto').catch(() => null)
      if (claimed) {
        // Awaited: IG send + outcome DB write must complete before we return.
        // The Routine receives ok:true only after we know the outcome is persisted.
        const sendAttemptTs = new Date().toISOString()
        const result = await sendViaEngine({
          dmId:             buffer_id,
          senderId:         row.sender_id,
          finalText:        draft_text,
          isFirstReply:     false,
          sendingStartedAt: claimed.sendingStartedAt,
          generationId:     claimed.generationId,
        }).catch(e => {
          console.error('[dm-draft-callback] sendViaEngine threw:', e)
          return null
        })
        console.log(
          `[dm-draft-callback] Auto-send result | buffer_id=${buffer_id}` +
          ` outcome=${result?.outcome ?? 'error'} http=${result?.igHttpStatus ?? 'n/a'}`
        )
        // Record confirmed automatic replies in the same canonical history used
        // by human-approved sends. markDmSent updates the buffer only.
        if (result?.outcome === 'sent') {
          await saveDmFeedback({
            bufferId: buffer_id, senderId: row.sender_id, inboundContext: row.message_text,
            originalDraft: draft_text, finalSentResponse: draft_text,
            draftSource: EXPECTED_DRAFT_SOURCE, wasEdited: false,
            feedbackRating: null, feedbackCategory: null, feedbackNote: null,
            igMessageId: result.igMessageId ?? null, igHttpStatus: result.igHttpStatus ?? null,
            approvalTs: claimed.sendingStartedAt, sendAttemptTs, sendState: 'SENT', isFirstReply: false,
          }).catch(() => console.error('[dm-draft-callback] confirmed reply feedback write failed'))
        }
        // Durable: also write this auto-mode turn to instagram_dm_memory.
        if (result?.outcome === 'sent' && row.message_text) {
          await writeConversationMemoryDurable(
            row.sender_id,
            row.message_text,
            draft_text,
            buffer_id,
          ).catch(e => console.error('[dm-draft-callback] instagram_dm_memory write failed (non-fatal):', e))
        }
        // Return the send outcome to the Routine for observability (non-essential)
        return NextResponse.json({
          ok:          true,
          auto_sent:   result?.outcome === 'sent',
          send_outcome: result?.outcome ?? 'error',
        })
      } else {
        console.warn(
          `[dm-draft-callback] Auto-mode claim failed — row already handled | buffer_id=${buffer_id}`
        )
      }
    } else {
      console.log(
        `[dm-draft-callback] Auto-mode: routine said auto_approved but DB enrollment inactive | ` +
        `sender=${row.sender_id} — leaving in PENDING_REVIEW for human review`
      )
    }
  }

  return NextResponse.json({ ok: true })
}
