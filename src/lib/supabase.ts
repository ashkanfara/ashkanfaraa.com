import { isMetaWindowError } from './dm-send-error'
/**
 * Supabase REST API helpers — server-side only.
 * Never import from client components.
 *
 * Required env vars:
 *   SUPABASE_URL             e.g. https://xxxx.supabase.co
 *   SUPABASE_SERVICE_ROLE_KEY
 */

function base(): string {
  const url = process.env.SUPABASE_URL
  if (!url) throw new Error('SUPABASE_URL is not set')
  return url.replace(/\/$/, '')
}

function serviceKey(): string {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!key) throw new Error('SUPABASE_SERVICE_ROLE_KEY is not set')
  return key
}

function headers(): Record<string, string> {
  const key = serviceKey()
  return {
    apikey:          key,
    Authorization:   `Bearer ${key}`,
    'Content-Type':  'application/json',
  }
}

export function normalizeHandle(raw: string): string {
  return raw.trim().replace(/^@/, '').toLowerCase()
}

export function supabaseConfigured(): boolean {
  return Boolean(process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY)
}

// ── Queries ───────────────────────────────────────────────────

export interface LeadData {
  dmMode:   string | null
  senderId: string | null
}

/**
 * Fetch dm_mode and sender_id for a list of instagram handles in one query.
 * Returns a Map<normalizedHandle, LeadData>.
 * Returns an empty Map if Supabase is not configured or query fails.
 */
export async function getLeadsData(handles: string[]): Promise<Map<string, LeadData>> {
  const map = new Map<string, LeadData>()
  if (!supabaseConfigured() || handles.length === 0) return map

  const list = handles.map(h => `"${h}"`).join(',')
  try {
    const res = await fetch(
      `${base()}/rest/v1/consultation_leads?instagram_handle=in.(${list})&select=instagram_handle,dm_mode,sender_id`,
      { headers: headers(), cache: 'no-store' }
    )
    if (!res.ok) {
      console.error('[supabase/getLeadsData] query failed:', res.status, await res.text())
      return map
    }
    const rows = await res.json() as { instagram_handle: string; dm_mode: string | null; sender_id: string | null }[]
    for (const row of rows) {
      map.set(row.instagram_handle, { dmMode: row.dm_mode, senderId: row.sender_id })
    }
  } catch (err) {
    console.error('[supabase/getLeadsData] fetch error:', err)
  }
  return map
}

// ── Mutations ──────────────────────────────────────────────────

export interface UpsertDmModeFields {
  instagramHandle:     string   // already normalized
  dmMode:              string   // AI | Hybrid | Human
  notionPageId?:       string
  name?:               string
  email?:              string
  phone?:              string
  location?:           string
  consultationStatus?: string
}

/**
 * Upsert a consultation_leads row by instagram_handle.
 * On conflict: updates dm_mode + updated_at only.
 * On insert:   writes all provided fields.
 */
export async function upsertDmMode(fields: UpsertDmModeFields): Promise<void> {
  const now = new Date().toISOString()

  const body: Record<string, string> = {
    instagram_handle: fields.instagramHandle,
    dm_mode:          fields.dmMode,
    updated_at:       now,
  }

  if (fields.notionPageId)       body.notion_page_id        = fields.notionPageId
  if (fields.name)               body.name                  = fields.name
  if (fields.email)              body.email                 = fields.email
  if (fields.phone)              body.phone                 = fields.phone
  if (fields.location)           body.location              = fields.location
  if (fields.consultationStatus) body.consultation_status   = fields.consultationStatus

  const res = await fetch(`${base()}/rest/v1/consultation_leads?on_conflict=instagram_handle`, {
    method:  'POST',
    headers: {
      ...headers(),
      Prefer: 'resolution=merge-duplicates,return=minimal',
    },
    body: JSON.stringify(body),
  })

  if (!res.ok) {
    const text = await res.text()
    throw new Error(`Supabase upsert failed: ${res.status} ${text}`)
  }
}

// ── Blocklist ──────────────────────────────────────────────────

/**
 * Fetch blocked state for a list of sender_ids in one query.
 * Returns a Set<sender_id> of blocked IDs.
 * Returns empty Set if Supabase is not configured or query fails.
 */
export async function getBlockedSenderIds(senderIds: string[]): Promise<Set<string>> {
  const set = new Set<string>()
  if (!supabaseConfigured() || senderIds.length === 0) return set

  const list = senderIds.map(id => `"${id}"`).join(',')
  try {
    const res = await fetch(
      `${base()}/rest/v1/dm_blocklist?sender_id=in.(${list})&select=sender_id`,
      { headers: headers(), cache: 'no-store' }
    )
    if (!res.ok) {
      console.error('[supabase/getBlockedSenderIds] query failed:', res.status, await res.text())
      return set
    }
    const rows = await res.json() as { sender_id: string }[]
    for (const row of rows) set.add(row.sender_id)
  } catch (err) {
    console.error('[supabase/getBlockedSenderIds] fetch error:', err)
  }
  return set
}

/**
 * Add sender to dm_blocklist. Idempotent — ON CONFLICT DO NOTHING.
 * sender_id is the primary key so no duplicates are possible.
 */
export async function blockSender(senderId: string, name: string): Promise<void> {
  const res = await fetch(`${base()}/rest/v1/dm_blocklist?on_conflict=sender_id`, {
    method:  'POST',
    headers: {
      ...headers(),
      Prefer: 'resolution=ignore-duplicates,return=minimal',
    },
    body: JSON.stringify({ sender_id: senderId, name }),
  })
  if (!res.ok) {
    throw new Error(`blockSender failed: ${res.status} ${await res.text()}`)
  }
}

/**
 * Remove sender from dm_blocklist by sender_id.
 */
export async function unblockSender(senderId: string): Promise<void> {
  const res = await fetch(
    `${base()}/rest/v1/dm_blocklist?sender_id=eq.${encodeURIComponent(senderId)}`,
    { method: 'DELETE', headers: headers() }
  )
  if (!res.ok) {
    throw new Error(`unblockSender failed: ${res.status} ${await res.text()}`)
  }
}

export interface BlockedSender {
  senderId: string
  name:     string | null
}

/**
 * List all rows in dm_blocklist.
 * Only selects sender_id + name — other columns (e.g. created_at) are not
 * assumed to exist.
 * Returns an empty array if Supabase is not configured or the query fails.
 */
export async function listBlockedSenders(): Promise<BlockedSender[]> {
  if (!supabaseConfigured()) return []

  try {
    const res = await fetch(
      `${base()}/rest/v1/dm_blocklist?select=sender_id,name&order=sender_id.asc`,
      { headers: headers(), cache: 'no-store' }
    )
    if (!res.ok) {
      console.error('[supabase/listBlockedSenders] query failed:', res.status, await res.text())
      return []
    }
    const rows = await res.json() as { sender_id: string; name: string | null }[]
    return rows.map(row => ({ senderId: row.sender_id, name: row.name }))
  } catch (err) {
    console.error('[supabase/listBlockedSenders] fetch error:', err)
    return []
  }
}

// ── DM Access Rules ─────────────────────────────────────────────
// Unified rules table: one row per Instagram handle, covering people who
// have never DM'd yet (sender_id null — "Username rule") as well as known
// senders ("Known user"). Falls back safely to [] / no-op if the
// dm_access_rules table hasn't been created yet (migration pending).

export type AccessStatus = 'ai_allowed' | 'human_only' | 'blocked'

export interface AccessRule {
  handle:    string
  senderId:  string | null
  status:    AccessStatus
  source:    'username' | 'sender_id'
  notes:     string | null
  createdAt: string | null
  updatedAt: string | null
}

/**
 * List all dm_access_rules rows. Returns [] if the table doesn't exist yet
 * or Supabase is not configured — never throws.
 */
export async function listAccessRules(): Promise<AccessRule[]> {
  if (!supabaseConfigured()) return []

  try {
    const res = await fetch(
      `${base()}/rest/v1/dm_access_rules?select=instagram_handle,sender_id,status,source,notes,created_at,updated_at&order=updated_at.desc`,
      { headers: headers(), cache: 'no-store' }
    )
    if (!res.ok) {
      console.error('[supabase/listAccessRules] query failed (table may not exist yet):', res.status, await res.text())
      return []
    }
    const rows = await res.json() as {
      instagram_handle: string
      sender_id:         string | null
      status:            AccessStatus
      source:            'username' | 'sender_id'
      notes:             string | null
      created_at:        string | null
      updated_at:        string | null
    }[]
    return rows.map(row => ({
      handle:    row.instagram_handle,
      senderId:  row.sender_id,
      status:    row.status,
      source:    row.source,
      notes:     row.notes,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    }))
  } catch (err) {
    console.error('[supabase/listAccessRules] fetch error:', err)
    return []
  }
}

export interface UpsertAccessRuleFields {
  handle:    string   // already normalized
  senderId?: string | null
  status:    AccessStatus
  notes?:    string
}

/**
 * Upsert a dm_access_rules row by instagram_handle.
 * senderId is only included in the write when known, so an existing
 * sender_id already on record is never clobbered back to null.
 * Throws if the table doesn't exist — callers should surface that as a
 * clear "run the migration first" error rather than silently failing.
 */
export async function upsertAccessRule(fields: UpsertAccessRuleFields): Promise<void> {
  const body: Record<string, string> = {
    instagram_handle: fields.handle,
    status:           fields.status,
    source:           fields.senderId ? 'sender_id' : 'username',
    updated_at:       new Date().toISOString(),
  }
  if (fields.senderId)          body.sender_id = fields.senderId
  if (fields.notes !== undefined) body.notes   = fields.notes

  const res = await fetch(`${base()}/rest/v1/dm_access_rules?on_conflict=instagram_handle`, {
    method:  'POST',
    headers: {
      ...headers(),
      Prefer: 'resolution=merge-duplicates,return=minimal',
    },
    body: JSON.stringify(body),
  })
  if (!res.ok) {
    throw new Error(`upsertAccessRule failed: ${res.status} ${await res.text()}`)
  }
}

/**
 * Remove a dm_access_rules row by instagram_handle.
 * Returns the deleted row's sender_id (if any) so callers can also clean up
 * the dm_blocklist mirror, or null if no row existed.
 * Throws if the table doesn't exist.
 */
export async function removeAccessRule(handle: string): Promise<{ senderId: string | null } | null> {
  const res = await fetch(
    `${base()}/rest/v1/dm_access_rules?instagram_handle=eq.${encodeURIComponent(handle)}&select=sender_id`,
    {
      method:  'DELETE',
      headers: { ...headers(), Prefer: 'return=representation' },
    }
  )
  if (!res.ok) {
    throw new Error(`removeAccessRule failed: ${res.status} ${await res.text()}`)
  }
  const rows = await res.json() as { sender_id: string | null }[]
  return rows[0] ? { senderId: rows[0].sender_id } : null
}

// ── instagram_users lookup ─────────────────────────────────────

/**
 * Look up sender_id from instagram_users by username (normalized handle).
 * Returns null if not found or if Supabase is not configured.
 */
export async function lookupSenderIdByUsername(username: string): Promise<string | null> {
  const res = await fetch(
    `${base()}/rest/v1/instagram_users?username=eq.${encodeURIComponent(username)}&select=sender_id&limit=1`,
    { headers: headers(), cache: 'no-store' }
  )
  if (!res.ok) {
    console.error('[supabase/lookupSenderIdByUsername] query failed:', res.status, await res.text())
    return null
  }
  const rows = await res.json() as { sender_id: string }[]
  return rows[0]?.sender_id ?? null
}

// ── Consultation Admin Data ────────────────────────────────────

export interface ConsultationAdminData {
  leadQuality:            string | null
  bestOffer:              string | null
  assessmentReason:       string | null
  suggestedAction:        string | null
  responseType:           string | null
  pastedClaudeOutput:     string | null
  selectedFinalResponse:  string | null
  replyInput:             string | null
  replyIntent:            string | null
  pastedNextClaudeOutput: string | null
  nextResponse:           string | null
  internalNotes:          string | null
  paymentMessage:         string | null
}

/**
 * Fetch admin data for a consultation lead by Notion page ID.
 * Returns null if Supabase not configured, table missing, or row not found.
 */
export async function getAdminData(pageId: string): Promise<ConsultationAdminData | null> {
  if (!supabaseConfigured()) return null
  try {
    const res = await fetch(
      `${base()}/rest/v1/consultation_admin_data?notion_page_id=eq.${encodeURIComponent(pageId)}&select=*&limit=1`,
      { headers: headers(), cache: 'no-store' }
    )
    if (!res.ok) {
      console.error('[supabase/getAdminData] query failed:', res.status, await res.text())
      return null
    }
    const rows = await res.json() as Array<Record<string, string | null>>
    if (rows.length === 0) return null
    const r = rows[0]
    return {
      leadQuality:            r.lead_quality              ?? null,
      bestOffer:              r.best_offer                ?? null,
      assessmentReason:       r.assessment_reason         ?? null,
      suggestedAction:        r.suggested_action          ?? null,
      responseType:           r.response_type             ?? null,
      pastedClaudeOutput:     r.pasted_claude_output      ?? null,
      selectedFinalResponse:  r.selected_final_response   ?? null,
      replyInput:             r.reply_input               ?? null,
      replyIntent:            r.reply_intent              ?? null,
      pastedNextClaudeOutput: r.pasted_next_claude_output ?? null,
      nextResponse:           r.next_response             ?? null,
      internalNotes:          r.internal_notes            ?? null,
      paymentMessage:         r.payment_message           ?? null,
    }
  } catch (err) {
    console.error('[supabase/getAdminData] fetch error:', err)
    return null
  }
}

/**
 * Upsert admin data for a consultation lead. Only provided keys are written.
 * Throws on failure; callers should catch and surface the error.
 */
export async function saveAdminData(
  pageId: string,
  fields: Partial<ConsultationAdminData>
): Promise<void> {
  const body: Record<string, string | null> = {
    notion_page_id: pageId,
    updated_at:     new Date().toISOString(),
  }
  if ('leadQuality' in fields)            body.lead_quality             = fields.leadQuality            ?? null
  if ('bestOffer' in fields)              body.best_offer               = fields.bestOffer              ?? null
  if ('assessmentReason' in fields)       body.assessment_reason        = fields.assessmentReason       ?? null
  if ('suggestedAction' in fields)        body.suggested_action         = fields.suggestedAction        ?? null
  if ('responseType' in fields)           body.response_type            = fields.responseType           ?? null
  if ('pastedClaudeOutput' in fields)     body.pasted_claude_output     = fields.pastedClaudeOutput     ?? null
  if ('selectedFinalResponse' in fields)  body.selected_final_response  = fields.selectedFinalResponse  ?? null
  if ('replyInput' in fields)             body.reply_input              = fields.replyInput             ?? null
  if ('replyIntent' in fields)            body.reply_intent             = fields.replyIntent            ?? null
  if ('pastedNextClaudeOutput' in fields) body.pasted_next_claude_output = fields.pastedNextClaudeOutput ?? null
  if ('nextResponse' in fields)           body.next_response            = fields.nextResponse           ?? null
  if ('internalNotes' in fields)          body.internal_notes           = fields.internalNotes          ?? null
  if ('paymentMessage' in fields)         body.payment_message          = fields.paymentMessage         ?? null

  const res = await fetch(`${base()}/rest/v1/consultation_admin_data?on_conflict=notion_page_id`, {
    method:  'POST',
    headers: { ...headers(), Prefer: 'resolution=merge-duplicates,return=minimal' },
    body:    JSON.stringify(body),
  })
  if (!res.ok) {
    throw new Error(`saveAdminData failed: ${res.status} ${await res.text()}`)
  }
}

// ── DM Inbox (instagram_dm_buffer) ───────────────────────────

export interface ConvHistoryRow {
  id:             string
  createdAt:      string
  messageText:    string | null
  messageType:    string
  isStoryReply:   boolean
  storyId:        string | null
  // sentText is set only when the reply was actually sent (response_sent=true).
  // Derived server-side: final_response_text ?? response_text when response_sent=true.
  // Never populated for PENDING_REVIEW / REJECTED / IGNORED / SUPERSEDED rows.
  sentText:       string | null
  responseSent:   boolean
  responseSentAt: string | null
  failedReason:   string | null
}

export interface StoryContext {
  mediaType:     string | null   // 'IMAGE' | 'VIDEO' | null
  mediaUrl:      string | null   // from story_context table (may be a short-lived Meta CDN URL)
  caption:       string | null
  aiDescription: string | null
  ocrText:       string | null
}

export interface SenderIdentity {
  displayName:       string | null   // from IG API: "name" field
  username:          string | null   // from IG API or stored
  profilePictureUrl: string | null   // public CDN URL — safe to pass to browser
}

export interface DmBufferRow {
  id:              string
  senderId:        string
  messageText:     string | null
  messageType:     string
  createdAt:       string
  processingStartedAt: string | null  // set by requeueDm() on regeneration; overwritten by n8n on claim
  isStoryReply:    boolean
  isStoryMention:  boolean
  storyId:         string | null
  storyUrl:        string | null
  responseText:    string | null   // original AI draft — immutable
  failedReason:    string | null
  generationId:    string | null   // UUID stamped when Claude Routine is invoked; cleared on completion
  responseSent:    boolean
  responseSentAt:  string | null
  finalResponseText: string | null
  sendFailure?: 'ig_messaging_window' | 'ig_send_failed' | null
  // joined from instagram_users + optional IG API enrichment
  username:          string | null
  displayName:       string | null
  profilePictureUrl: string | null   // public profile pic URL; null if not yet enriched
  messageCount:      number | null
  notes:             string | null
  // joined from conversation_state
  conversationOwner:     string | null
  humanTakeoverReason:   string | null
  humanTakeoverUntil:    string | null
  // joined from story_context (only populated when isStoryReply=true and story_id matches a row)
  storyContext:    StoryContext | null
}

/**
 * DM send state machine
 * ─────────────────────
 * PENDING_REVIEW          — awaiting human review
 *   → (atomic claim)      → SENDING
 *
 * SENDING                 — claimed; Instagram call in progress
 *   → (IG 4xx window closed)→ SEND_FAILED_WINDOW_CLOSED (NOT retryable — await new inbound)
 *   → (IG 4xx other)       → SEND_FAILED              (admin can retry — IG never sent)
 *   → (IG success + DB ok) → SENT
 *   → (IG success+DB fail) → SEND_STATUS_UNKNOWN   (NON-RESENDABLE; manual reconciliation)
 *   → (timeout/unknown)    → SEND_STATUS_UNKNOWN   (NON-RESENDABLE)
 *   → (blocked)            → REJECTED
 *
 * SEND_FAILED_WINDOW_CLOSED — Meta definitively rejected: messaging window closed.
 *                             NOT retryable. Cleared automatically when sender messages again.
 * SEND_FAILED             — safe to retry (IG definitively rejected before sending)
 * SEND_STATUS_UNKNOWN     — NOT safe to retry; admin must check IG outbox manually
 * IG_SEND_ERROR           — legacy name for SEND_FAILED; treated identically
 *
 * SENT / REJECTED / EXPIRED / BLOCKED_SENDER — terminal, no further sends
 *
 * Schema: ig_message_id and sending_started_at columns exist (migration applied Sep 2026).
 */

const IG_GRAPH = 'https://graph.instagram.com/v25.0'

/**
 * Best-effort: fetch name + profile_pic from the Instagram Graph API for a batch of sender IDs
 * that have no display_name stored yet. Stores display_name + username back to instagram_users.
 * Also stores profile_picture_url if that column exists (requires ALTER TABLE — see docs).
 *
 * Silently no-ops when INSTAGRAM_ACCESS_TOKEN is absent (local / staging environments).
 * Never throws — enrichment failure must not break the inbox.
 */
async function enrichSenderIdentities(
  senderIds: string[]
): Promise<Record<string, SenderIdentity>> {
  const token = process.env.INSTAGRAM_ACCESS_TOKEN
  if (!token || senderIds.length === 0) return {}

  const result: Record<string, SenderIdentity> = {}
  const BATCH = 5  // stay well under IG rate limits

  for (let i = 0; i < senderIds.length; i += BATCH) {
    const batch = senderIds.slice(i, i + BATCH)
    await Promise.all(batch.map(async (sid) => {
      try {
        const res = await fetch(
          `${IG_GRAPH}/${encodeURIComponent(sid)}?fields=name,username,profile_pic` +
          `&access_token=${encodeURIComponent(token)}`,
          { signal: AbortSignal.timeout(6000), cache: 'no-store' }
        )
        if (!res.ok) {
          console.warn(`[supabase/enrich] IG API ${res.status} for sender ${sid}`)
          return
        }
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const data = await res.json() as Record<string, any>

        // Log field names (not values) on first successful response for field-name verification
        if (Object.keys(result).length === 0) {
          console.log('[supabase/enrich] IG API response fields:', Object.keys(data))
        }

        const displayName:       string | null = data.name ?? null
        const username:          string | null = data.username ?? null
        // IG Messaging API uses profile_pic; some scopes return profile_picture_url — try both
        const profilePictureUrl: string | null = data.profile_pic ?? data.profile_picture_url ?? null

        result[sid] = { displayName, username, profilePictureUrl }

        // Persist what we can — try with profile_picture_url first; if column absent, retry without
        const patch: Record<string, string | null> = {}
        if (displayName) patch.display_name = displayName
        if (username)    patch.username      = username
        if (profilePictureUrl) patch.profile_picture_url = profilePictureUrl

        if (Object.keys(patch).length === 0) return

        const patchRes = await fetch(
          `${base()}/rest/v1/instagram_users?sender_id=eq.${encodeURIComponent(sid)}`,
          {
            method:  'PATCH',
            headers: { ...headers(), Prefer: 'return=minimal' },
            body:    JSON.stringify(patch),
          }
        )

        // 400 may mean profile_picture_url column doesn't exist yet — retry without it
        if (!patchRes.ok && profilePictureUrl) {
          const patchWithout = { ...patch }
          delete patchWithout.profile_picture_url
          if (Object.keys(patchWithout).length > 0) {
            await fetch(
              `${base()}/rest/v1/instagram_users?sender_id=eq.${encodeURIComponent(sid)}`,
              {
                method:  'PATCH',
                headers: { ...headers(), Prefer: 'return=minimal' },
                body:    JSON.stringify(patchWithout),
              }
            ).catch(() => { /* ignore */ })
          }
        }
      } catch (err) {
        // Best-effort only — never propagate
        console.warn(`[supabase/enrich] failed for sender ${sid}:`, err)
      }
    }))
  }

  return result
}

/**
 * Fetch rows needing admin attention: PENDING_REVIEW, SEND_FAILED, IG_SEND_ERROR,
 * SEND_STATUS_UNKNOWN, and SENDING (for visibility — no action buttons shown for SENDING).
 * Also returns recent conversation history for each sender (last ≤30 rows per sender,
 * oldest-first) in a single batch query — no N+1.
 * Returns { items: [], history: {} } on error — never throws.
 */
export async function getDmInbox(): Promise<{
  items:   DmBufferRow[]
  history: Record<string, ConvHistoryRow[]>
}> {
  if (!supabaseConfigured()) return { items: [], history: {} }
  try {
    // Step 1: fetch inbox rows — all actionable items within the last 7 days.
    // The 24-hour Instagram messaging window is enforced at the SEND endpoint (not here).
    // Historical PENDING_REVIEW / SEND_FAILED items older than 24h remain visible so
    // the admin can reject, retry, or dismiss them — the UI countdown shows "Expired"
    // when the messaging window has passed, and the send route enforces the block server-side.
    // 7-day cutoff prevents the inbox from growing unbounded with very old noise.
    const windowCutoff = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString()
    const SELECT =
      `id,sender_id,message_text,message_type,created_at,processing_started_at,is_story_reply,is_story_mention,` +
      `story_id,story_url,response_text,failed_reason,response_sent,response_sent_at,final_response_text,generation_id,ig_response_body`
    // Main query: rows with explicit actionable failed_reason values
    const mainRes = await fetch(
      `${base()}/rest/v1/instagram_dm_buffer` +
      `?failed_reason=in.(PENDING_REVIEW,DRAFT_FAILED,DRAFT_GENERATING,SEND_FAILED,IG_SEND_ERROR,SEND_STATUS_UNKNOWN,SENDING,AI_RECOMMENDED_IGNORE,HUMAN_TEMP_SKIP,STORY_MENTION_HUMAN_HOLD,EXPIRED,INSTAGRAM_24H_WINDOW_EXPIRED,SEND_FAILED_WINDOW_CLOSED,SUPERSEDED_BY_NEW_INBOUND)` +
      `&created_at=gt.${encodeURIComponent(windowCutoff)}` +
      `&select=${SELECT}` +
      `&order=created_at.asc`,
      { headers: headers(), cache: 'no-store' }
    )
    if (!mainRes.ok) {
      console.error('[supabase/getDmInbox] main query failed:', mainRes.status, await mainRes.text())
      return { items: [], history: {} }
    }
    // Secondary query: failed_reason=null AND processed=false — rows requeued for AI re-drafting.
    // These are shown as 'regenerating' cards so the admin never sees the card disappear mid-regeneration.
    // processed=true null rows are n8n "no reply needed" completions — excluded.
    const requeueRes = await fetch(
      `${base()}/rest/v1/instagram_dm_buffer` +
      `?failed_reason=is.null&processed=eq.false&response_sent=eq.false` +
      `&created_at=gt.${encodeURIComponent(windowCutoff)}` +
      `&select=${SELECT}` +
      `&order=created_at.asc`,
      { headers: headers(), cache: 'no-store' }
    )
    // Merge both result sets — requeue failures are non-fatal (log and continue with main only)
    const requeueRows: unknown[] = requeueRes.ok ? await requeueRes.json() : []
    if (!requeueRes.ok) {
      console.warn('[supabase/getDmInbox] requeue query failed:', requeueRes.status)
    }
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const mainRows = await mainRes.json() as any[]
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const rows: any[] = [
      ...mainRows,
      // Deduplicate: exclude requeue rows whose id already appears in main results
      ...(requeueRows as { id: string }[]).filter(r => !mainRows.some((m: { id: string }) => m.id === r.id)),
    ].sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime())
    if (rows.length === 0) return { items: [], history: {} }

    // Step 2: enrich with instagram_users + conversation_state for the collected sender_ids
    const senderIds = [...new Set(rows.map((r: { sender_id: string }) => r.sender_id))]
    const idList    = `(${senderIds.map(id => encodeURIComponent(id)).join(',')})`

    // Collect story_ids for story-reply rows (never use instagram_dm_buffer.story_url for display)
    const storyIds = [...new Set(
      rows
        .filter((r: { is_story_reply: boolean; story_id: string | null }) => r.is_story_reply && r.story_id)
        .map((r: { story_id: string }) => r.story_id)
    )]
    const storyIdList = storyIds.length > 0
      ? `(${storyIds.map(id => encodeURIComponent(id)).join(',')})`
      : null

    const [usersRes, stateRes, storyRes, histRes, contactNotesRes] = await Promise.all([
      fetch(
        `${base()}/rest/v1/instagram_users` +
        `?sender_id=in.${idList}` +
        `&select=sender_id,username,display_name,profile_picture_url,message_count,notes`,
        { headers: headers(), cache: 'no-store' }
      ),
      fetch(
        `${base()}/rest/v1/conversation_state` +
        `?sender_id=in.${idList}` +
        `&select=sender_id,conversation_owner,human_takeover_reason,human_takeover_until`,
        { headers: headers(), cache: 'no-store' }
      ),
      storyIdList
        ? fetch(
            `${base()}/rest/v1/story_context` +
            `?story_id=in.${storyIdList}` +
            `&select=story_id,media_type,media_url,caption,ai_description,ocr_text`,
            { headers: headers(), cache: 'no-store' }
          )
        : Promise.resolve(null),
      // Conversation history — single batch for all senders; no N+1
      fetch(
        `${base()}/rest/v1/instagram_dm_buffer` +
        `?sender_id=in.${idList}` +
        `&select=id,sender_id,created_at,message_text,message_type,is_story_reply,story_id,` +
        `response_text,final_response_text,response_sent,response_sent_at,failed_reason` +
        `&order=created_at.desc&limit=150`,
        { headers: headers(), cache: 'no-store' }
      ),
      // Per-contact private notes (dm_contact_notes) — admin-only, service role.
      // Scoped to ig_account_id='default' (single-account production setup).
      // The in-memory contactNotesMap is keyed by sender_id only within this
      // account's result set, so it cannot leak notes across accounts even if
      // multiple accounts are added later — the query already filters them out.
      fetch(
        `${base()}/rest/v1/dm_contact_notes` +
        `?sender_id=in.${idList}&ig_account_id=eq.default` +
        `&select=sender_id,notes`,
        { headers: headers(), cache: 'no-store' }
      ),
    ])

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const usersMap: Record<string, any> = {}
    if (usersRes.ok) {
      const users = await usersRes.json() as { sender_id: string }[]
      for (const u of users) usersMap[u.sender_id] = u
    }

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const stateMap: Record<string, any> = {}
    if (stateRes.ok) {
      const states = await stateRes.json() as { sender_id: string }[]
      for (const s of states) stateMap[s.sender_id] = s
    }

    const storyMap: Record<string, StoryContext> = {}
    if (storyRes && storyRes.ok) {
      const stories = await storyRes.json() as {
        story_id: string; media_type: string | null; media_url: string | null
        caption: string | null; ai_description: string | null; ocr_text: string | null
      }[]
      for (const s of stories) {
        storyMap[s.story_id] = {
          mediaType:     s.media_type     ?? null,
          mediaUrl:      s.media_url      ?? null,
          caption:       s.caption        ?? null,
          aiDescription: s.ai_description ?? null,
          ocrText:       s.ocr_text       ?? null,
        }
      }
    }

    // Build conversation history map: sender_id → ConvHistoryRow[] oldest-first, ≤30 per sender
    const historyMap: Record<string, ConvHistoryRow[]> = {}
    if (histRes.ok) {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const histRows = await histRes.json() as any[]
      // histRows is desc-ordered (newest first). Group and take ≤30 per sender, then reverse.
      for (const r of histRows) {
        const sid: string = r.sender_id
        if (!historyMap[sid]) historyMap[sid] = []
        if (historyMap[sid].length < 30) {
          // Only show sentText when the reply was actually delivered.
          // Use || not ?? so that legacy empty-string final_response_text falls through to response_text.
          const sentText = r.response_sent
            ? (r.final_response_text || r.response_text || null)
            : null
          historyMap[sid].push({
            id:             r.id,
            createdAt:      r.created_at,
            messageText:    r.message_text   ?? null,
            messageType:    r.message_type,
            isStoryReply:   r.is_story_reply ?? false,
            storyId:        r.story_id       ?? null,
            sentText,
            responseSent:   r.response_sent  ?? false,
            responseSentAt: r.response_sent_at ?? null,
            failedReason:   r.failed_reason  ?? null,
          })
        }
      }
      // Reverse each group to oldest-first
      for (const sid of Object.keys(historyMap)) {
        historyMap[sid] = historyMap[sid].reverse()
      }
    }

    // Per-contact notes from dm_contact_notes (overrides instagram_users.notes for the workspace)
    // Map value null = explicitly cleared (empty row). Key presence alone suppresses instagram_users fallback.
    const contactNotesMap: Record<string, string | null> = {}
    if (contactNotesRes.ok) {
      const cnRows = await contactNotesRes.json() as { sender_id: string; notes: string }[]
      for (const r of cnRows) contactNotesMap[r.sender_id] = r.notes || null
    }

    // Enrich identity if any field is still missing.
    // Staleness policy: skip if all three (display_name, username, profile_picture_url) are populated.
    // username is rarely returned by the IG Messaging API so we only require display_name + profile_picture_url
    // to consider a sender fully resolved.
    const needsEnrich = senderIds.filter(sid => {
      const u = usersMap[sid]
      const fullyResolved = u?.display_name && u?.profile_picture_url
      return !fullyResolved
    })
    const enriched = await enrichSenderIdentities(needsEnrich)

    const items: DmBufferRow[] = rows.map(r => ({
      id:              r.id,
      senderId:        r.sender_id,
      messageText:     r.message_text,
      messageType:     r.message_type,
      createdAt:           r.created_at,
      processingStartedAt: r.processing_started_at ?? null,
      isStoryReply:        r.is_story_reply   ?? false,
      isStoryMention:  r.is_story_mention ?? false,
      storyId:         r.story_id         ?? null,
      storyUrl:        r.story_url        ?? null,
      responseText:    r.response_text    ?? null,
      failedReason:    r.failed_reason    ?? null,
      generationId:    r.generation_id    ?? null,
      responseSent:    r.response_sent    ?? false,
      responseSentAt:  r.response_sent_at ?? null,
      finalResponseText: r.final_response_text ?? null,
      sendFailure: ['SEND_FAILED', 'IG_SEND_ERROR'].includes(r.failed_reason)
        ? (isMetaWindowError(r.ig_response_body) ? 'ig_messaging_window' : 'ig_send_failed') : null,
      messageCount:    usersMap[r.sender_id]?.message_count ?? null,
      // dm_contact_notes takes precedence; only fall back to instagram_users.notes if no
      // dm_contact_notes row exists for this sender (key absence = never saved/cleared there).
      notes:           Object.hasOwn(contactNotesMap, r.sender_id)
                         ? contactNotesMap[r.sender_id]
                         : (usersMap[r.sender_id]?.notes ?? null),
      conversationOwner:   stateMap[r.sender_id]?.conversation_owner    ?? null,
      humanTakeoverReason: stateMap[r.sender_id]?.human_takeover_reason ?? null,
      humanTakeoverUntil:  stateMap[r.sender_id]?.human_takeover_until  ?? null,
      storyContext:        (r.is_story_reply && r.story_id && storyMap[r.story_id])
                             ? storyMap[r.story_id]
                             : null,
      // Identity: DB row takes precedence; fall back to fresh IG API enrichment for this request
      username:          usersMap[r.sender_id]?.username      ?? enriched[r.sender_id]?.username          ?? null,
      displayName:       usersMap[r.sender_id]?.display_name  ?? enriched[r.sender_id]?.displayName       ?? null,
      profilePictureUrl: usersMap[r.sender_id]?.profile_picture_url
                           ?? enriched[r.sender_id]?.profilePictureUrl
                           ?? null,
    }))
    return { items, history: historyMap }
  } catch (err) {
    console.error('[supabase/getDmInbox] fetch error:', err)
    return { items: [], history: {} }
  }
}

/**
 * Atomically claim the latest conversation turn through the send-claim RPC.
 *
 * The claim also persists final_response_text immediately so that
 * if the server dies between claim and markDmSent, the intended text is
 * recorded and the item transitions to SEND_STATUS_UNKNOWN (not silently lost).
 *
 * Returns { senderId, createdAt, responseText } or null if already handled.
 * The database serializes competing claims for this legacy single-account sender,
 * checks the expected generation, and reserves this attempt. Covered siblings
 * are retired only after the finalize RPC records a confirmed provider receipt.
 * AI_RECOMMENDED_IGNORE items can be sent via "Write Reply" in the admin UI.
 *
 */
export async function claimDmForSend(
  id: string,
  finalText: string,
  expectedGenerationId: string | null,
  sendMode: 'manual' | 'auto' | 'keyword' = 'manual',
): Promise<{
  senderId: string; createdAt: string; responseText: string | null
  messageText: string | null; draftSource: string | null; sendingStartedAt: string
  generationId: string | null
} | null> {
  const res = await fetch(
    `${base()}/rest/v1/rpc/claim_dm_conversation_send`,
    {
      method: 'POST',
      headers: headers(),
      body: JSON.stringify({
        p_buffer_id: id,
        p_final_text: finalText,
        p_expected_generation_id: expectedGenerationId,
        p_ig_account_id: 'default',
        p_send_mode: sendMode,
      }),
    }
  )
  if (!res.ok) {
    throw new Error(`Send claim failed (${res.status})`)
  }
  const row = await res.json() as {
    sender_id: string; created_at: string; response_text: string | null
    message_text: string | null; draft_source: string | null; sending_started_at: string; generation_id: string | null
  } | null
  if (row === null) return null
  if (!row || typeof row.sender_id !== 'string' || typeof row.created_at !== 'string' ||
      typeof row.sending_started_at !== 'string') throw new Error('Invalid send claim receipt')
  return {
    senderId:         row.sender_id,
    createdAt:        row.created_at,
    responseText:     row.response_text,
    messageText:      row.message_text ?? null,
    draftSource:      row.draft_source ?? null,
    sendingStartedAt: row.sending_started_at,
    generationId:     row.generation_id ?? null,
  }
}

export interface DmFeedbackRecord {
  bufferId:          string
  senderId:          string
  inboundContext:    string | null
  originalDraft:     string | null
  finalSentResponse: string
  draftSource:       string | null
  wasEdited:         boolean
  feedbackRating:    string | null
  feedbackCategory:  string | null
  feedbackNote:      string | null
  // Outbound history / forensic fields (populated at send time)
  igMessageId:       string | null
  igHttpStatus:      number | null
  approvalTs:        string           // = sending_started_at from claimDmForSend
  sendAttemptTs:     string           // = timestamp just before the IG API call
  sendState:         string           // SENT | SEND_FAILED | SEND_STATUS_UNKNOWN
  isFirstReply:      boolean          // true = Message Request conversation
}

export async function saveDmFeedback(data: DmFeedbackRecord): Promise<void> {
  // POST only pre-existing columns so this is safe before DM_OUTBOUND_HISTORY_MIGRATION.sql
  const res = await fetch(`${base()}/rest/v1/dm_response_feedback`, {
    method:  'POST',
    headers: { ...headers(), Prefer: 'return=representation' },
    body: JSON.stringify({
      buffer_id:           data.bufferId,
      sender_id:           data.senderId,
      inbound_context:     data.inboundContext,
      original_draft:      data.originalDraft,
      final_sent_response: data.finalSentResponse,
      draft_source:        data.draftSource,
      was_edited:          data.wasEdited,
      feedback_rating:     data.feedbackRating,
      feedback_category:   data.feedbackCategory,
      feedback_note:       data.feedbackNote,
    }),
  })
  if (!res.ok) {
    console.error('[supabase/saveDmFeedback] POST failed:', res.status, await res.text())
    throw new Error(`saveDmFeedback failed: ${res.status}`)
  }
  // Fire-and-forget forensic columns on the just-inserted row (safe before migration)
  try {
    const rows = await res.json() as { id: string }[]
    const feedbackId = rows[0]?.id
    if (feedbackId) {
      void writeForensicFeedbackMeta(feedbackId, data)
    }
  } catch { /* non-fatal */ }
}

async function writeForensicFeedbackMeta(feedbackId: string, data: DmFeedbackRecord): Promise<void> {
  try {
    const res = await fetch(
      `${base()}/rest/v1/dm_response_feedback?id=eq.${encodeURIComponent(feedbackId)}`,
      {
        method:  'PATCH',
        headers: headers(),
        body: JSON.stringify({
          ig_message_id:  data.igMessageId,
          ig_http_status: data.igHttpStatus,
          approval_ts:    data.approvalTs,
          send_attempt_ts: data.sendAttemptTs,
          send_state:     data.sendState,
          is_first_reply: data.isFirstReply,
        }),
      }
    )
    if (!res.ok) {
      const text = await res.text()
      if (!text.includes('PGRST204')) {
        console.warn('[supabase/writeForensicFeedbackMeta] unexpected error:', res.status, text)
      }
    }
  } catch (e) {
    console.warn('[supabase/writeForensicFeedbackMeta] suppressed:', e)
  }
}

/**
 * Read a single dm_buffer row for the send route's pre-claim staleness check.
 * Returns { senderId, createdAt } or null if not found.
 */
export async function fetchDmRowMeta(id: string): Promise<{ senderId: string; createdAt: string; generationId: string | null } | null> {
  const res = await fetch(
    `${base()}/rest/v1/instagram_dm_buffer` +
    `?id=eq.${encodeURIComponent(id)}&select=sender_id,created_at,generation_id&limit=1`,
    { headers: headers() }
  )
  if (!res.ok) throw new Error(`Message lookup failed (${res.status})`)
  const rows = await res.json() as { sender_id: string; created_at: string; generation_id: string | null }[]
  if (rows.length === 0) return null
  return { senderId: rows[0].sender_id, createdAt: rows[0].created_at, generationId: rows[0].generation_id ?? null }
}

/**
 * Count fresh inbound messages (never processed) for a sender that arrived AFTER
 * the given ISO timestamp. Used to detect bundle staleness before approving a send.
 * A non-zero result means new messages arrived after the draft was generated.
 */
export async function countFreshInboundAfter(senderId: string, afterIso: string): Promise<number> {
  const res = await fetch(
    `${base()}/rest/v1/instagram_dm_buffer` +
    `?sender_id=eq.${encodeURIComponent(senderId)}` +
    `&response_sent=eq.false` +
    `&failed_reason=is.null` +
    `&processed=eq.false` +
    `&created_at=gt.${encodeURIComponent(afterIso)}` +
    `&select=id`,
    { headers: headers() }
  )
  if (!res.ok) throw new Error(`Fresh-message lookup failed (${res.status})`)
  const rows = await res.json() as { id: string }[]
  return rows.length
}

/**
 * After a successful send, mark all OTHER pending sibling rows for the same sender
 * at or before the approved primary message as SUPERSEDED.
 * Newer arrivals must remain pending, even if they arrive during the send.
 *
 * Two PATCHes needed because PostgREST cannot express
 * (failed_reason IN (...) OR (failed_reason IS NULL AND processed = false)) in one URL.
 *
 * Never touches: SENT, SENDING, SEND_STATUS_UNKNOWN, EXPIRED, REJECTED,
 * IGNORED_BY_HUMAN, SUPERSEDED (all terminal or in-flight).
 *
 * Returns total count of rows transitioned.
 */
export async function supersedeBundleSiblings(senderId: string, primaryId: string, throughIso: string): Promise<number> {
  if (!Number.isFinite(Date.parse(throughIso))) throw new Error('Invalid bundle boundary')
  const patch = JSON.stringify({ failed_reason: 'SUPERSEDED', processed: true, processing: false })
  const common = `sender_id=eq.${encodeURIComponent(senderId)}&id=neq.${encodeURIComponent(primaryId)}&response_sent=eq.false&created_at=lte.${encodeURIComponent(throughIso)}`

  const [r1, r2] = await Promise.all([
    // Named actionable states
    fetch(
      `${base()}/rest/v1/instagram_dm_buffer?${common}` +
      `&failed_reason=in.(PENDING_REVIEW,DRAFT_FAILED,DRAFT_GENERATING,AI_RECOMMENDED_IGNORE)&select=id`,
      { method: 'PATCH', headers: { ...headers(), Prefer: 'return=representation' }, body: patch }
    ),
    // Fresh inbound (never reached any failed_reason)
    fetch(
      `${base()}/rest/v1/instagram_dm_buffer?${common}` +
      `&failed_reason=is.null&processed=eq.false&select=id`,
      { method: 'PATCH', headers: { ...headers(), Prefer: 'return=representation' }, body: patch }
    ),
  ])

  const c1 = r1.ok ? (await r1.json() as { id: string }[]).length : 0
  const c2 = r2.ok ? (await r2.json() as { id: string }[]).length : 0
  return c1 + c2
}

export async function getDmFeedback(limit = 100, offsetN = 0): Promise<Record<string, unknown>[]> {
  const res = await fetch(
    `${base()}/rest/v1/dm_response_feedback` +
    `?order=created_at.desc&limit=${limit}&offset=${offsetN}`,
    { headers: headers() }
  )
  if (!res.ok) {
    console.error('[supabase/getDmFeedback] fetch failed:', res.status)
    return []
  }
  return res.json()
}

/**
 * Write forensic Meta API response columns to instagram_dm_buffer.
 * Fire-and-forget — called after the critical state transition succeeds.
 * Silently suppresses PostgREST HTTP 400 (PGRST204 unknown column) so this is
 * safe to call before DM_OUTBOUND_HISTORY_MIGRATION.sql has been applied.
 */
async function writeForensicBufferMeta(
  id: string,
  data: { igHttpStatus?: number | null; igResponseBody?: string | null; isFirstReply?: boolean | null },
): Promise<void> {
  try {
    const body: Record<string, unknown> = {}
    if (data.igHttpStatus  !== undefined) body.ig_http_status  = data.igHttpStatus
    if (data.igResponseBody !== undefined) body.ig_response_body = data.igResponseBody
    if (data.isFirstReply  !== undefined) body.is_first_reply  = data.isFirstReply
    if (Object.keys(body).length === 0) return
    const res = await fetch(
      `${base()}/rest/v1/instagram_dm_buffer?id=eq.${encodeURIComponent(id)}`,
      { method: 'PATCH', headers: headers(), body: JSON.stringify(body) },
    )
    if (!res.ok) {
      const text = await res.text()
      // PGRST204 = column not found — migration not applied yet; non-fatal
      if (!text.includes('PGRST204')) {
        console.warn('[supabase/writeForensicBufferMeta] unexpected error:', res.status, text)
      }
    }
  } catch (e) {
    console.warn('[supabase/writeForensicBufferMeta] suppressed:', e)
  }
}

/**
 * Finalize a matching reserved attempt after confirmed Instagram success.
 * The RPC records SENT and retires only the stored draft coverage atomically.
 * Preserves response_text (original AI draft) — only writes final_response_text.
 *
 * Returns true on DB success, false on failure.
 * If this returns false after Instagram already sent the message, the caller
 * must transition to SEND_STATUS_UNKNOWN — NOT resend.
 */
export async function markDmSent(
  id: string,
  finalText: string,
  messageId: string | null,
  expectedGenerationId: string | null,
  sendingStartedAt: string,
  igHttpStatus: number | null = null,
  igResponseBody: string | null = null,
  isFirstReply: boolean | null = null,
): Promise<boolean> {
  const res = await fetch(
    `${base()}/rest/v1/rpc/finalize_dm_conversation_send`,
    {
      method:  'POST',
      headers: headers(),
      body:    JSON.stringify({
        p_buffer_id: id,
        p_final_text: finalText,
        p_message_id: messageId,
        p_expected_generation_id: expectedGenerationId,
        p_sending_started_at: sendingStartedAt,
        p_ig_account_id: 'default',
      }),
    }
  )
  if (!res.ok) {
    console.error('[supabase/markDmSent] finalization failed:', res.status)
    return false
  }
  if (await res.json() !== true) return false
  // Forensic columns written separately — safe before migration is applied
  void writeForensicBufferMeta(id, { igHttpStatus, igResponseBody, isFirstReply })
  return true
}

/**
 * Mark a row SEND_FAILED: Instagram definitively rejected the request (4xx error
 * returned before acceptance). The message was NOT sent. The admin can retry safely.
 */
export async function markDmSendFailed(
  id: string,
  igHttpStatus: number | null = null,
  igResponseBody: string | null = null,
): Promise<void> {
  await fetch(
    `${base()}/rest/v1/instagram_dm_buffer?id=eq.${encodeURIComponent(id)}`,
    {
      method: 'PATCH',
      headers: headers(),
      body: JSON.stringify({
        failed_reason: 'SEND_FAILED',
        processing:    false,
      }),
    }
  )
  await writeForensicBufferMeta(id, { igHttpStatus, igResponseBody })
}

/**
 * Mark a row SEND_FAILED_WINDOW_CLOSED: Meta definitively rejected because the
 * 24h messaging window has closed. This is NOT retryable — retrying the identical
 * request will produce the same 403. The state clears automatically when the sender
 * messages again (dm-draft-callback archives it via archiveWindowClosedSiblingsForSender).
 */
export async function markDmWindowClosed(
  id: string,
  igHttpStatus: number | null = null,
  igResponseBody: string | null = null,
): Promise<void> {
  await fetch(
    `${base()}/rest/v1/instagram_dm_buffer?id=eq.${encodeURIComponent(id)}`,
    {
      method: 'PATCH',
      headers: headers(),
      body: JSON.stringify({
        failed_reason: 'SEND_FAILED_WINDOW_CLOSED',
        processing:    false,
      }),
    }
  )
  void writeForensicBufferMeta(id, { igHttpStatus, igResponseBody })
}

/**
 * When a new draft is saved for a sender (meaning they sent a new inbound message,
 * implying the messaging window has reopened), mark any SEND_FAILED_WINDOW_CLOSED
 * sibling rows as SUPERSEDED_BY_NEW_INBOUND.
 *
 * This preserves the truthful audit trail:
 *   "Draft existed → send attempted → Meta rejected (window closed) → superseded by new inbound"
 *
 * The original failed_reason is NOT overwritten to AI_RECOMMENDED_IGNORE because that would
 * misrepresent the send outcome and corrupt training/audit data.
 *
 * Fire-and-forget — non-fatal if it fails.
 */
export async function archiveWindowClosedSiblingsForSender(
  senderId: string,
  excludeBufferId: string,
): Promise<number> {
  const res = await fetch(
    `${base()}/rest/v1/instagram_dm_buffer` +
    `?sender_id=eq.${encodeURIComponent(senderId)}` +
    `&id=neq.${encodeURIComponent(excludeBufferId)}` +
    `&failed_reason=eq.SEND_FAILED_WINDOW_CLOSED` +
    `&response_sent=eq.false` +
    `&select=id`,
    {
      method:  'PATCH',
      headers: { ...headers(), Prefer: 'return=representation' },
      body:    JSON.stringify({ failed_reason: 'SUPERSEDED_BY_NEW_INBOUND' }),
    }
  )
  if (!res.ok) {
    console.error('[supabase/archiveWindowClosedSiblingsForSender] failed:', res.status, await res.text())
    return 0
  }
  const patched = await res.json() as { id: string }[]
  if (patched.length > 0)
    console.log(`[supabase] Marked ${patched.length} window-closed sibling(s) SUPERSEDED_BY_NEW_INBOUND for sender=${senderId}`)
  return patched.length
}

/**
 * Mark a row SEND_STATUS_UNKNOWN: Instagram call outcome is uncertain.
 *
 * This state means "we don't know if the message was sent."
 * Causes: IG succeeded but markDmSent DB write failed; network timeout; unexpected error.
 *
 * This state is NON-RESENDABLE. The admin must manually check their Instagram outbox
 * and resolve via Supabase before any further action. There is no automated recovery.
 */
export async function markDmStatusUnknown(
  id: string,
  igHttpStatus: number | null = null,
  igResponseBody: string | null = null,
): Promise<void> {
  await fetch(
    `${base()}/rest/v1/instagram_dm_buffer?id=eq.${encodeURIComponent(id)}&failed_reason=eq.SENDING&response_sent=eq.false`,
    {
      method: 'PATCH',
      headers: headers(),
      body: JSON.stringify({
        failed_reason: 'SEND_STATUS_UNKNOWN',
        processing:    false,
      }),
    }
  )
  await writeForensicBufferMeta(id, { igHttpStatus, igResponseBody })
}

// States that are safe to ignore: definitively unsent, not in-flight, not already terminal.
const IGNORABLE_STATES = 'PENDING_REVIEW,SEND_FAILED,IG_SEND_ERROR,AI_RECOMMENDED_IGNORE,DRAFT_FAILED,SEND_FAILED_WINDOW_CLOSED,SUPERSEDED_BY_NEW_INBOUND'

/**
 * Ignore a single unsent review item — human decided no response is needed.
 * Allowed from: PENDING_REVIEW, SEND_FAILED, IG_SEND_ERROR, AI_RECOMMENDED_IGNORE, DRAFT_FAILED.
 * Blocked for: SENDING (in-flight), SEND_STATUS_UNKNOWN (outcome uncertain), SENT, REJECTED.
 * Does NOT block the sender; future inbound messages remain eligible for AI drafting.
 */
export async function ignoreDm(id: string): Promise<{ ignored: boolean; reason?: string }> {
  const res = await fetch(
    `${base()}/rest/v1/instagram_dm_buffer` +
    `?id=eq.${encodeURIComponent(id)}` +
    `&failed_reason=in.(${IGNORABLE_STATES})` +
    `&select=id`,
    {
      method:  'PATCH',
      headers: { ...headers(), Prefer: 'return=representation' },
      body:    JSON.stringify({ failed_reason: 'IGNORED_BY_HUMAN', processed: true, processing: false }),
    }
  )
  if (!res.ok) return { ignored: false, reason: 'supabase_error' }
  const rows = await res.json() as { id: string }[]
  if (rows.length === 0) return { ignored: false, reason: 'not_eligible' }
  return { ignored: true }
}

/**
 * Ignore all actionable pending items for a single sender (conversation-level ignore).
 * Transitions PENDING_REVIEW, SEND_FAILED, IG_SEND_ERROR, AI_RECOMMENDED_IGNORE, DRAFT_FAILED → IGNORED_BY_HUMAN.
 * Never touches SENDING, SEND_STATUS_UNKNOWN, SENT, or other terminal states.
 * Returns count of rows transitioned.
 */
export async function ignoreConversation(senderId: string): Promise<{ count: number; reason?: string }> {
  const res = await fetch(
    `${base()}/rest/v1/instagram_dm_buffer` +
    `?sender_id=eq.${encodeURIComponent(senderId)}` +
    `&failed_reason=in.(${IGNORABLE_STATES})` +
    `&select=id`,
    {
      method:  'PATCH',
      headers: { ...headers(), Prefer: 'return=representation' },
      body:    JSON.stringify({ failed_reason: 'IGNORED_BY_HUMAN', processed: true, processing: false }),
    }
  )
  if (!res.ok) return { count: 0, reason: 'supabase_error' }
  const rows = await res.json() as { id: string }[]
  return { count: rows.length }
}

/**
 * Bulk conversation-level ignore across multiple senders.
 * Processes each sender sequentially; partial failures are collected and returned.
 * Returns { totalIgnored, failed: senderIds[] }.
 */
export async function bulkIgnoreConversations(senderIds: string[]): Promise<{ totalIgnored: number; failed: string[] }> {
  let totalIgnored = 0
  const failed: string[] = []
  for (const senderId of senderIds) {
    const result = await ignoreConversation(senderId)
    if (result.reason) failed.push(senderId)
    else totalIgnored += result.count
  }
  return { totalIgnored, failed }
}

/** Reject a PENDING_REVIEW draft. Idempotent. Used by n8n for blocked-sender flows. */
export async function rejectDm(id: string): Promise<boolean> {
  const res = await fetch(
    `${base()}/rest/v1/instagram_dm_buffer` +
    `?id=eq.${encodeURIComponent(id)}&failed_reason=eq.PENDING_REVIEW` +
    `&select=id`,
    {
      method:  'PATCH',
      headers: { ...headers(), Prefer: 'return=representation' },
      body:    JSON.stringify({ failed_reason: 'REJECTED' }),
    }
  )
  if (!res.ok) return false
  const rows = await res.json() as { id: string }[]
  return rows.length > 0
}

/**
 * Reset a SEND_FAILED item back to PENDING_REVIEW so the admin can retry.
 *
 * ONLY allowed from: SEND_FAILED, IG_SEND_ERROR (legacy name for SEND_FAILED).
 * These states mean Instagram definitively rejected — the message was NOT sent.
 *
 * NEVER allowed from: SENDING, SEND_STATUS_UNKNOWN.
 * Those states have uncertain send outcomes. Resetting them could cause duplicate sends.
 * Items in those states require manual reconciliation against the Instagram outbox.
 *
 * original response_text (AI draft) is preserved; final_response_text is cleared so the
 * admin sees the draft again and must re-approve — no automatic resend.
 */
export async function retryDmSendFailed(id: string): Promise<boolean> {
  const res = await fetch(
    `${base()}/rest/v1/instagram_dm_buffer` +
    `?id=eq.${encodeURIComponent(id)}&failed_reason=in.(SEND_FAILED,IG_SEND_ERROR,EXPIRED,INSTAGRAM_24H_WINDOW_EXPIRED)` +
    `&select=id`,
    {
      method:  'PATCH',
      headers: { ...headers(), Prefer: 'return=representation' },
      body:    JSON.stringify({
        failed_reason:       'PENDING_REVIEW',
        processing:          false,
        final_response_text: null,
      }),
    }
  )
  if (!res.ok) return false
  const rows = await res.json() as { id: string }[]
  return rows.length > 0
}

/**
 * Re-queue a PENDING_REVIEW row for AI re-drafting.
 *
 * Sets failed_reason=null + processed=false so n8n's polling workflow picks it up.
 * Does NOT clear response_text — the existing draft is preserved until n8n overwrites
 * it with a fresh one. This means if n8n fails or times out, the old draft is still
 * available; the admin sees the old draft in the 'regenerating' card and can cancel.
 *
 * Only matches rows that are currently PENDING_REVIEW (atomic guard: prevents
 * double-requeue and guards against requeuing an already-sent or in-flight row).
 */
export async function requeueDm(id: string): Promise<boolean> {
  const res = await fetch(
    `${base()}/rest/v1/instagram_dm_buffer` +
    `?id=eq.${encodeURIComponent(id)}&failed_reason=eq.PENDING_REVIEW` +
    `&select=id`,
    {
      method:  'PATCH',
      headers: { ...headers(), Prefer: 'return=representation' },
      // response_text intentionally NOT cleared: old draft preserved until n8n overwrites it.
      // If n8n never picks this up (timeout), admin can cancel and the old draft is still there.
      // processing_started_at is stamped to now() so the UI timer counts from this moment,
      // not from the original created_at. n8n will overwrite it when it claims the row (~30s later),
      // which is acceptable — the timer resets to ~0 at that point and the card resolves shortly after.
      body:    JSON.stringify({
        processed: false,
        processing: false,
        failed_reason: null,
        processing_started_at: new Date().toISOString(),
      }),
    }
  )
  if (!res.ok) return false
  const rows = await res.json() as { id: string }[]
  return rows.length > 0
}

/**
 * Cancel a regeneration request — restore a regenerating row (failed_reason=null, processed=false)
 * back to PENDING_REVIEW without touching response_text.
 * Old draft is preserved; admin can review it and decide whether to send, edit, or ignore.
 */
export async function cancelRegenDm(id: string): Promise<boolean> {
  const res = await fetch(
    `${base()}/rest/v1/instagram_dm_buffer` +
    `?id=eq.${encodeURIComponent(id)}&failed_reason=is.null&processed=eq.false` +
    `&select=id`,
    {
      method:  'PATCH',
      headers: { ...headers(), Prefer: 'return=representation' },
      body:    JSON.stringify({ failed_reason: 'PENDING_REVIEW', processed: true, processing: false, processing_started_at: null }),
    }
  )
  if (!res.ok) return false
  const rows = await res.json() as { id: string }[]
  return rows.length > 0
}

/** Set conversation_state.conversation_owner = 'human_temp' for a sender. */
export async function takeoverConversation(senderId: string, reason?: string): Promise<void> {
  await fetch(`${base()}/rest/v1/conversation_state?on_conflict=sender_id`, {
    method:  'POST',
    headers: { ...headers(), Prefer: 'resolution=merge-duplicates,return=minimal' },
    body:    JSON.stringify({
      sender_id:             senderId,
      conversation_owner:    'human_temp',
      human_takeover_reason: reason || 'manual',
      human_takeover_until:  null,
      updated_at:            new Date().toISOString(),
    }),
  })
}

/** Set conversation_state.conversation_owner = 'ai' for a sender. */
export async function releaseToAi(senderId: string): Promise<void> {
  await fetch(`${base()}/rest/v1/conversation_state?on_conflict=sender_id`, {
    method:  'POST',
    headers: { ...headers(), Prefer: 'resolution=merge-duplicates,return=minimal' },
    body:    JSON.stringify({
      sender_id:             senderId,
      conversation_owner:    'ai',
      human_takeover_reason: null,
      human_takeover_until:  null,
      updated_at:            new Date().toISOString(),
    }),
  })
}

/**
 * Block a sender: add to dm_blocklist + invalidate any pending draft.
 */
export async function blockDmSender(senderId: string, displayName: string, notes?: string): Promise<void> {
  // 1. Add to blocklist
  await fetch(`${base()}/rest/v1/dm_blocklist?on_conflict=sender_id`, {
    method:  'POST',
    headers: { ...headers(), Prefer: 'resolution=ignore-duplicates,return=minimal' },
    body:    JSON.stringify({ sender_id: senderId, name: displayName, notes: notes || null, created_at: new Date().toISOString() }),
  })
  // 2. Invalidate pending draft
  await fetch(
    `${base()}/rest/v1/instagram_dm_buffer?sender_id=eq.${encodeURIComponent(senderId)}&failed_reason=eq.PENDING_REVIEW`,
    { method: 'PATCH', headers: headers(), body: JSON.stringify({ failed_reason: 'REJECTED' }) }
  )
  // 3. Mark unprocessed queued messages
  await fetch(
    `${base()}/rest/v1/instagram_dm_buffer?sender_id=eq.${encodeURIComponent(senderId)}&processed=eq.false`,
    { method: 'PATCH', headers: headers(), body: JSON.stringify({ failed_reason: 'BLOCKED_SENDER', processed: true }) }
  )
}

/**
 * Upsert consultation_leads row for manual DM control.
 * Sets dm_mode; also sets sender_id if known.
 */
export async function upsertLeadDmMode(
  instagramHandle: string,
  dmMode:          string,
  senderId?:       string | null
): Promise<void> {
  const body: Record<string, string> = {
    instagram_handle: instagramHandle,
    dm_mode:          dmMode,
    updated_at:       new Date().toISOString(),
  }
  if (senderId) body.sender_id = senderId

  const res = await fetch(`${base()}/rest/v1/consultation_leads?on_conflict=instagram_handle`, {
    method:  'POST',
    headers: {
      ...headers(),
      Prefer: 'resolution=merge-duplicates,return=minimal',
    },
    body: JSON.stringify(body),
  })
  if (!res.ok) {
    throw new Error(`upsertLeadDmMode failed: ${res.status} ${await res.text()}`)
  }
}

// ── DM Outbound History ───────────────────────────────────────────────────────

export interface SentRecord {
  feedbackId:        string
  bufferId:          string
  senderId:          string
  finalSentResponse: string
  originalDraft:     string | null
  wasEdited:         boolean
  draftSource:       string | null
  igMessageId:       string | null
  igHttpStatus:      number | null
  sendAttemptTs:     string | null
  sendState:         string | null
  isFirstReply:      boolean | null
  username:          string | null
  displayName:       string | null
  // join from buffer for pre-migration fallback
  responseSentAt:    string | null
  messageText:       string | null
}

export interface FailedRecord {
  id:           string
  senderId:     string
  failedReason: string
  createdAt:    string
  responseText: string | null
  messageText:  string | null
  username:     string | null
  displayName:  string | null
  igHttpStatus: number | null
  igSubcode:    number | null
}

/**
 * Sent tab: confirmed outbound messages (Meta returned a message_id).
 * Joins dm_response_feedback → instagram_dm_buffer → instagram_users.
 * Falls back to buffer.response_sent_at when send_attempt_ts is not populated.
 */
export async function getOutboundSent(limit = 50, offset = 0): Promise<SentRecord[]> {
  if (!supabaseConfigured()) return []
  // dm_response_feedback joined with instagram_dm_buffer (for message_text fallback + response_sent_at)
  const res = await fetch(
    `${base()}/rest/v1/dm_response_feedback` +
    `?select=id,buffer_id,sender_id,final_sent_response,original_draft,was_edited,draft_source,` +
    `ig_message_id,ig_http_status,send_attempt_ts,send_state,is_first_reply,` +
    `instagram_dm_buffer!buffer_id(message_text,response_sent_at),` +
    `instagram_users!sender_id(username,display_name)` +
    `&send_state=eq.SENT` +
    `&order=send_attempt_ts.desc.nullslast,created_at.desc` +
    `&limit=${limit}&offset=${offset}`,
    { headers: headers(), cache: 'no-store' }
  )
  if (!res.ok) {
    console.error('[supabase/getOutboundSent] failed:', res.status, await res.text())
    return []
  }
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const rows = await res.json() as any[]
  return rows.map(r => ({
    feedbackId:        r.id,
    bufferId:          r.buffer_id,
    senderId:          r.sender_id,
    finalSentResponse: r.final_sent_response,
    originalDraft:     r.original_draft,
    wasEdited:         r.was_edited,
    draftSource:       r.draft_source,
    igMessageId:       r.ig_message_id,
    igHttpStatus:      r.ig_http_status,
    sendAttemptTs:     r.send_attempt_ts,
    sendState:         r.send_state,
    isFirstReply:      r.is_first_reply,
    responseSentAt:    r.instagram_dm_buffer?.response_sent_at ?? null,
    messageText:       r.instagram_dm_buffer?.message_text ?? null,
    username:          r.instagram_users?.username ?? null,
    displayName:       r.instagram_users?.display_name ?? null,
  }))
}

/**
 * Generated / Failed tab: drafts that were generated but not sent.
 * Includes: IGNORED_BY_HUMAN, AI_RECOMMENDED_IGNORE, DRAFT_FAILED,
 *           SEND_FAILED, SEND_STATUS_UNKNOWN, SUPERSEDED, REJECTED,
 *           SEND_FAILED_WINDOW_CLOSED, SUPERSEDED_BY_NEW_INBOUND.
 */
export async function getOutboundFailed(limit = 50, offset = 0): Promise<FailedRecord[]> {
  if (!supabaseConfigured()) return []
  const FAILED_STATES = [
    'IGNORED_BY_HUMAN','AI_RECOMMENDED_IGNORE','DRAFT_FAILED',
    'SEND_FAILED','IG_SEND_ERROR','SEND_STATUS_UNKNOWN','SUPERSEDED','REJECTED',
    'SEND_FAILED_WINDOW_CLOSED','SUPERSEDED_BY_NEW_INBOUND',
  ].join(',')
  const res = await fetch(
    `${base()}/rest/v1/instagram_dm_buffer` +
    `?failed_reason=in.(${FAILED_STATES})` +
    `&response_sent=eq.false` +
    `&select=id,sender_id,failed_reason,created_at,response_text,message_text,ig_http_status,ig_response_body,` +
    `instagram_users!sender_id(username,display_name)` +
    `&order=created_at.desc` +
    `&limit=${limit}&offset=${offset}`,
    { headers: headers(), cache: 'no-store' }
  )
  if (!res.ok) {
    console.error('[supabase/getOutboundFailed] failed:', res.status, await res.text())
    return []
  }
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const rows = await res.json() as any[]
  return rows.map(r => {
    let subcode: number | null = null
    try { subcode = JSON.parse(r.ig_response_body)?.error?.error_subcode ?? null } catch { /* */ }
    return {
      id:           r.id,
      senderId:     r.sender_id,
      failedReason: r.failed_reason,
      createdAt:    r.created_at,
      responseText: r.response_text,
      messageText:  r.message_text,
      igHttpStatus: r.ig_http_status,
      igSubcode:    subcode,
      username:     r.instagram_users?.username ?? null,
      displayName:  r.instagram_users?.display_name ?? null,
    }
  })
}


// ── DM Auto-Mode Enrollment ───────────────────────────────────────────────────
//
// Tracks conversation-level automatic-response enrollment per sender.
// Table: dm_auto_mode  (see DM_AUTO_MODE_MIGRATION.sql)
//
// Enrollment lasts 48h from the latest AUTHENTIC inbound message timestamp.
// Out-of-order events cannot move expires_at backward.
// Scoped to (sender_id, ig_account_id) for multi-account isolation.

export interface AutoModeRecord {
  senderId:          string
  igAccountId:       string
  enrolledReason:    string        // MIGRATION_INTEREST | COURSE_INQUIRY | CONSULTATION_INQUIRY
  enrolledAt:        string
  expiresAt:         string
  lastInboundId:     string
  lastInboundTs:     string
  conversationScore: number
}

/** Returns null if table does not exist yet (migration not applied). */
export async function getAutoModeRecord(senderId: string, igAccountId: string): Promise<AutoModeRecord | null> {
  if (!supabaseConfigured()) return null
  try {
    const res = await fetch(
      `${base()}/rest/v1/dm_auto_mode` +
      `?sender_id=eq.${encodeURIComponent(senderId)}` +
      `&ig_account_id=eq.${encodeURIComponent(igAccountId)}` +
      `&select=sender_id,ig_account_id,enrolled_reason,enrolled_at,expires_at,last_inbound_id,last_inbound_ts,conversation_score` +
      `&limit=1`,
      { headers: headers() }
    )
    if (!res.ok) return null
    const rows = await res.json() as {
      sender_id: string; ig_account_id: string; enrolled_reason: string
      enrolled_at: string; expires_at: string; last_inbound_id: string
      last_inbound_ts: string; conversation_score: number
    }[]
    if (rows.length === 0) return null
    const r = rows[0]
    return {
      senderId:          r.sender_id,
      igAccountId:       r.ig_account_id,
      enrolledReason:    r.enrolled_reason,
      enrolledAt:        r.enrolled_at,
      expiresAt:         r.expires_at,
      lastInboundId:     r.last_inbound_id,
      lastInboundTs:     r.last_inbound_ts,
      conversationScore: r.conversation_score,
    }
  } catch { return null }
}

/** True if sender is currently enrolled and enrollment has not expired. */
export async function isAutoModeActive(senderId: string, igAccountId: string): Promise<boolean> {
  const record = await getAutoModeRecord(senderId, igAccountId)
  if (!record) return false
  return new Date(record.expiresAt) > new Date()
}

export interface EnrollmentUpdate {
  senderId:          string
  igAccountId:       string
  enrolledReason:    string
  inboundMessageId:  string
  inboundTs:         string        // ISO timestamp of the INBOUND message (not server clock)
  conversationScore: number
}

/**
 * Upsert enrollment state for a sender.
 *
 * Safety:
 *   - expires_at = max(existing_expires_at, inbound_ts + 48h)  — never moved backward
 *   - last_inbound_ts updated only if inbound_ts >= existing (out-of-order guard)
 *   - Skips silently if this inbound_message_id was already processed (dedup)
 */
export async function upsertAutoModeEnrollment(update: EnrollmentUpdate): Promise<boolean> {
  if (!supabaseConfigured()) return false
  try {
    const inboundDate = new Date(update.inboundTs)
    const newExpiry   = new Date(inboundDate.getTime() + 48 * 3600 * 1000).toISOString()

    // Fetch current record to apply out-of-order and backward-movement guards
    const current = await getAutoModeRecord(update.senderId, update.igAccountId)

    // Deduplicate: if this inbound_id was already processed, skip
    if (current?.lastInboundId === update.inboundMessageId) return true

    // Out-of-order guard: if this event is older than last processed, do not update timestamps
    const isOutOfOrder = current?.lastInboundTs
      ? new Date(update.inboundTs) < new Date(current.lastInboundTs)
      : false

    const finalExpiry = isOutOfOrder
      ? (current?.expiresAt ?? newExpiry)
      : newExpiry > (current?.expiresAt ?? '')
        ? newExpiry
        : (current?.expiresAt ?? newExpiry)

    const finalInboundTs = isOutOfOrder ? (current?.lastInboundTs ?? update.inboundTs) : update.inboundTs

    const body: Record<string, unknown> = {
      sender_id:          update.senderId,
      ig_account_id:      update.igAccountId,
      enrolled_reason:    update.enrolledReason,
      expires_at:         finalExpiry,
      last_inbound_id:    update.inboundMessageId,
      last_inbound_ts:    finalInboundTs,
      conversation_score: update.conversationScore,
      updated_at:         new Date().toISOString(),
    }
    if (!current) {
      body.enrolled_at = new Date().toISOString()
    }

    const res = await fetch(
      `${base()}/rest/v1/dm_auto_mode`,
      {
        method:  'POST',
        headers: { ...headers(), Prefer: 'resolution=merge-duplicates,return=minimal' },
        body:    JSON.stringify(body),
      }
    )
    return res.ok || res.status === 201
  } catch { return false }
}

/** Remove enrollment immediately (manual takeover or block override). */
export async function clearAutoModeEnrollment(senderId: string, igAccountId: string): Promise<void> {
  if (!supabaseConfigured()) return
  try {
    await fetch(
      `${base()}/rest/v1/dm_auto_mode` +
      `?sender_id=eq.${encodeURIComponent(senderId)}` +
      `&ig_account_id=eq.${encodeURIComponent(igAccountId)}`,
      { method: 'DELETE', headers: headers() }
    )
  } catch { /* non-fatal */ }
}

// ── Conversation scoring for enrollment eligibility ───────────────────────────
//
// Looks at the last N messages (inbound + outbound) from the buffer to detect
// conversation-level topic signals. Returns a score 0-100 and the dominant reason.
// Threshold: score >= 35 -> eligible for enrollment.
//
// Conservative by design: false positives route to PENDING_REVIEW.

/** The enrollment score threshold to qualify for automatic mode. */
export const AUTO_MODE_ENROLL_THRESHOLD = 35

export async function scoreConversationForEnrollment(
  senderId: string,
  limit = 15,
): Promise<{ score: number; reason: string | null }> {
  if (!supabaseConfigured()) return { score: 0, reason: null }
  try {
    const res = await fetch(
      `${base()}/rest/v1/instagram_dm_buffer` +
      `?sender_id=eq.${encodeURIComponent(senderId)}` +
      `&select=message_text,response_sent,final_response_text` +
      `&order=created_at.desc&limit=${limit}`,
      { headers: headers() }
    )
    if (!res.ok) return { score: 0, reason: null }
    const rows = await res.json() as {
      message_text: string | null
      response_sent: boolean
      final_response_text: string | null
    }[]

    const inbound  = rows.filter(r => !r.response_sent).map(r => r.message_text ?? '')
    const outbound = rows.filter(r =>  r.response_sent).map(r => r.final_response_text ?? '')

    let migrationScore = 0
    let courseScore    = 0
    let consultScore   = 0

    const MIGRATION_KW = [
      /مهاجرت|migration|migrate|migrating/i,
      /استرالیا|australia/i,
      /ویزا|visa/i,
      /skilled|ماهر|متخصص/i,
      /\b(welder|carpenter|plumber|electrician|mechanic|nurse|engineer|chef|builder|painter|tiler|glazier|bricklayer|concreter|fitter|fabricator|rigger)\b/i,
      /جوشکار|نجار|لوله‌?کش|برقکار|مکانیک|پرستار|مهندس|آشپز/i,
      /امتیاز|points test|ielts/i,
    ]
    for (const p of MIGRATION_KW) {
      migrationScore += inbound.filter(t  => p.test(t)).length * 12
      migrationScore += outbound.filter(t => p.test(t)).length * 5
    }

    const COURSE_KW = [
      /دوره|course|آموزش|training/i,
      /ثبت‌?نام|enroll|register/i,
      /تله‌?های\s*پنهان/i,
    ]
    for (const p of COURSE_KW) {
      courseScore += inbound.filter(t  => p.test(t)).length * 15
      courseScore += outbound.filter(t => p.test(t)).length * 5
    }

    const CONSULT_KW = [
      /مشاوره|consultation|consult/i,
      /یک‌?به‌?یک|one.on.one/i,
    ]
    for (const p of CONSULT_KW) {
      consultScore += inbound.filter(t  => p.test(t)).length * 15
      consultScore += outbound.filter(t => p.test(t)).length * 5
    }

    migrationScore = Math.min(migrationScore, 100)
    courseScore    = Math.min(courseScore, 100)
    consultScore   = Math.min(consultScore, 100)

    const maxScore = Math.max(migrationScore, courseScore, consultScore)
    if (maxScore === 0) return { score: 0, reason: null }

    let reason: string
    if (migrationScore >= courseScore && migrationScore >= consultScore) reason = 'MIGRATION_INTEREST'
    else if (courseScore >= consultScore)                                 reason = 'COURSE_INQUIRY'
    else                                                                  reason = 'CONSULTATION_INQUIRY'

    return { score: maxScore, reason }
  } catch { return { score: 0, reason: null } }
}

/**
 * Link-sent flag update — call after every confirmed auto-send.
 * Updates migration_assistance_link_sent, course_link_sent, consultation_link_sent
 * in instagram_users based on which links appear in the sent text.
 */
export async function updateLinkSentFlags(senderId: string, sentText: string): Promise<void> {
  if (!supabaseConfigured()) return
  try {
    const updates: Record<string, boolean> = {}
    if (sentText.includes('ashkanfaraa.com/migration-assistance')) updates.migration_assistance_link_sent = true
    if (sentText.includes('ashkanfaraa.com/course'))              updates.course_link_sent               = true
    if (sentText.includes('ashkanfaraa.com/consultation'))        updates.consultation_link_sent          = true
    if (Object.keys(updates).length === 0) return
    await fetch(
      `${base()}/rest/v1/instagram_users?sender_id=eq.${encodeURIComponent(senderId)}`,
      { method: 'PATCH', headers: headers(), body: JSON.stringify(updates) }
    )
  } catch { /* non-fatal */ }
}

