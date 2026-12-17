-- Review/apply separately before deploying the RPC caller. No customer sends.
-- Current instagram_dm_buffer has no account column: this function supports ONLY
-- the existing legacy 'default' account. It does not claim multi-account isolation.
-- All website manual and automatic sends must use this boundary.
BEGIN;

ALTER TABLE public.instagram_dm_buffer ADD COLUMN draft_context_ids uuid[];

CREATE FUNCTION public.claim_dm_conversation_send(
  p_buffer_id uuid,
  p_final_text text,
  p_expected_generation_id text,
  p_ig_account_id text,
  p_send_mode text
) RETURNS jsonb
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = pg_catalog, public
AS $function$
DECLARE
  v_row public.instagram_dm_buffer%ROWTYPE;
  v_sender_id text;
  v_utf16_units bigint;
  v_started_at timestamptz;
BEGIN
  IF p_ig_account_id IS DISTINCT FROM 'default'
     OR p_send_mode IS NULL OR p_send_mode NOT IN ('manual', 'auto', 'keyword')
     OR p_final_text IS NULL OR btrim(p_final_text) = '' THEN
    RETURN NULL;
  END IF;

  -- JavaScript String.length counts UTF-16 code units; PostgreSQL length counts
  -- Unicode code points. Supplementary characters therefore count twice here.
  SELECT COALESCE(sum(CASE WHEN ascii(c) > 65535 THEN 2 ELSE 1 END), 0)
    INTO v_utf16_units
    FROM regexp_split_to_table(p_final_text, '') AS chars(c);
  IF v_utf16_units > (CASE WHEN p_send_mode = 'auto' THEN 400 ELSE 1000 END) THEN
    RETURN NULL;
  END IF;

  SELECT b.sender_id INTO v_sender_id
    FROM public.instagram_dm_buffer AS b WHERE b.id = p_buffer_id;
  IF NOT FOUND OR v_sender_id IS NULL OR v_sender_id = '' THEN RETURN NULL; END IF;

  -- Transaction-scoped serialization survives multiple serverless instances.
  -- Hash collisions can only serialize unrelated senders, never allow a send.
  PERFORM pg_advisory_xact_lock(hashtextextended('dm-send/default/' || v_sender_id, 0));
  SELECT b.* INTO v_row FROM public.instagram_dm_buffer AS b
    WHERE b.id = p_buffer_id FOR UPDATE;
  IF NOT FOUND OR v_row.sender_id IS DISTINCT FROM v_sender_id
     OR v_row.response_sent IS DISTINCT FROM false
     OR v_row.created_at IS NULL
     OR v_row.generation_id::text IS DISTINCT FROM p_expected_generation_id THEN
    RETURN NULL;
  END IF;

  IF p_send_mode = 'keyword' THEN
    -- The deterministic keyword reservation already selected one winning caller.
    -- Validate its existing reservation; retain the original finalization token.
    IF p_expected_generation_id IS NOT NULL OR v_row.generation_id IS NOT NULL
       OR v_row.failed_reason IS DISTINCT FROM 'SENDING'
       OR v_row.draft_source IS DISTINCT FROM 'KEYWORD_FASTPATH_v1'
       OR v_row.response_text IS DISTINCT FROM p_final_text
       OR v_row.final_response_text IS DISTINCT FROM p_final_text
       OR v_row.sending_started_at IS NULL THEN RETURN NULL; END IF;
  ELSIF v_row.failed_reason IS NULL
        OR v_row.failed_reason NOT IN ('PENDING_REVIEW', 'AI_RECOMMENDED_IGNORE') THEN
    RETURN NULL;
  END IF;

  -- Consider every retained inbound state, including already-generated drafts.
  -- A null timestamp or later (timestamp, UUID) is not safe to approve over.
  IF EXISTS (
    SELECT 1 FROM public.instagram_dm_buffer AS b
    WHERE b.sender_id = v_sender_id AND b.id <> v_row.id
      AND (b.created_at IS NULL
           OR (p_send_mode = 'keyword' AND b.created_at > v_row.created_at)
           OR (p_send_mode <> 'keyword' AND (b.created_at, b.id) > (v_row.created_at, v_row.id)))
  ) THEN RETURN NULL; END IF;

  -- An uncertain prior attempt must be reconciled, never bypassed via a sibling.
  IF EXISTS (
    SELECT 1 FROM public.instagram_dm_buffer AS b
    WHERE b.sender_id = v_sender_id AND b.id <> v_row.id
      AND b.failed_reason IN ('SENDING', 'SEND_STATUS_UNKNOWN')
  ) THEN RETURN NULL; END IF;

  IF EXISTS (SELECT 1 FROM public.dm_blocklist AS bl WHERE bl.sender_id = v_sender_id)
  THEN RETURN NULL; END IF;

  IF p_send_mode IN ('auto', 'keyword') AND EXISTS (
    SELECT 1 FROM public.conversation_state AS cs
    WHERE cs.sender_id = v_sender_id AND cs.conversation_owner = 'human_temp'
  ) THEN RETURN NULL; END IF;

  IF p_send_mode = 'auto' THEN
    IF v_row.admin_regen IS TRUE
       OR v_row.failed_reason IS DISTINCT FROM 'PENDING_REVIEW'
       OR v_row.draft_source IS DISTINCT FROM 'CLAUDE_ROUTINE_v1'
       OR v_row.response_text IS DISTINCT FROM p_final_text
       OR NOT EXISTS (
         SELECT 1 FROM public.dm_auto_mode AS am
         WHERE am.sender_id = v_sender_id AND am.ig_account_id = 'default'
           AND am.expires_at > clock_timestamp()
       ) THEN RETURN NULL; END IF;
  END IF;

  IF p_send_mode = 'keyword' THEN
    v_started_at := v_row.sending_started_at;
  ELSE
    v_started_at := clock_timestamp();
    UPDATE public.instagram_dm_buffer AS b
      SET failed_reason = 'SENDING', final_response_text = p_final_text,
          sending_started_at = v_started_at
      WHERE b.id = v_row.id;
  END IF;

  RETURN jsonb_build_object(
    'sender_id', v_row.sender_id, 'created_at', v_row.created_at,
    'response_text', v_row.response_text, 'message_text', v_row.message_text,
    'draft_source', v_row.draft_source, 'sending_started_at', v_started_at,
    'generation_id', v_row.generation_id
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.claim_dm_conversation_send(uuid, text, text, text, text)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_dm_conversation_send(uuid, text, text, text, text)
  TO service_role;

CREATE FUNCTION public.finalize_dm_conversation_send(
  p_buffer_id uuid,
  p_final_text text,
  p_message_id text,
  p_expected_generation_id text,
  p_sending_started_at timestamptz,
  p_ig_account_id text
) RETURNS boolean
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = pg_catalog, public
AS $function$
DECLARE
  v_row public.instagram_dm_buffer%ROWTYPE;
  v_sender_id text;
BEGIN
  IF p_ig_account_id IS DISTINCT FROM 'default'
     OR p_message_id IS NULL OR btrim(p_message_id) = ''
     OR p_final_text IS NULL OR btrim(p_final_text) = ''
     OR p_sending_started_at IS NULL THEN RETURN false; END IF;
  SELECT b.sender_id INTO v_sender_id
    FROM public.instagram_dm_buffer AS b WHERE b.id = p_buffer_id;
  IF NOT FOUND OR v_sender_id IS NULL OR v_sender_id = '' THEN RETURN false; END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended('dm-send/default/' || v_sender_id, 0));
  SELECT b.* INTO v_row FROM public.instagram_dm_buffer AS b
    WHERE b.id = p_buffer_id FOR UPDATE;
  IF NOT FOUND OR v_row.sender_id IS DISTINCT FROM v_sender_id
     OR v_row.generation_id::text IS DISTINCT FROM p_expected_generation_id
     OR v_row.sending_started_at IS DISTINCT FROM p_sending_started_at
     OR v_row.final_response_text IS DISTINCT FROM p_final_text THEN RETURN false; END IF;

  -- Same immutable provider receipt is an idempotent finalization, never a send.
  IF v_row.failed_reason = 'SENT' AND v_row.response_sent = true
     AND v_row.ig_message_id IS NOT DISTINCT FROM p_message_id THEN RETURN true; END IF;
  IF v_row.failed_reason IS DISTINCT FROM 'SENDING'
     OR v_row.response_sent IS DISTINCT FROM false THEN RETURN false; END IF;

  UPDATE public.instagram_dm_buffer AS b
    SET failed_reason = 'SENT', response_sent = true,
        response_sent_at = clock_timestamp(), ig_message_id = p_message_id
    WHERE b.id = v_row.id;

  -- Only rows actually represented in the trusted draft input may be retired.
  -- Unknown/failed sends never reach this transaction. Late arrivals, other
  -- senders and SENDING/UNKNOWN rows are preserved even if their timestamps tie.
  UPDATE public.instagram_dm_buffer AS b
    SET failed_reason = 'SUPERSEDED', processed = true, processing = false
    WHERE b.sender_id = v_sender_id AND b.id <> v_row.id
      AND b.id = ANY(COALESCE(v_row.draft_context_ids, ARRAY[v_row.id]))
      AND b.response_sent = false AND (b.created_at, b.id) < (v_row.created_at, v_row.id)
      AND (b.failed_reason IN ('PENDING_REVIEW', 'DRAFT_FAILED', 'DRAFT_GENERATING', 'AI_RECOMMENDED_IGNORE')
           OR (b.failed_reason IS NULL AND b.processed = false));
  RETURN true;
END;
$function$;

REVOKE ALL ON FUNCTION public.finalize_dm_conversation_send(uuid, text, text, text, timestamptz, text)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.finalize_dm_conversation_send(uuid, text, text, text, timestamptz, text)
  TO service_role;
COMMIT;
