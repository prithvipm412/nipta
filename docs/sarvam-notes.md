# Sarvam API notes

Written 25 December 2026 from `https://docs.sarvam.ai/llms.txt` and the API reference pages it links to. Re-check before the demo if anything here seems off — Sarvam can change endpoints.

Base URL for every call: `https://api.sarvam.ai`
Auth header for every call: `api-subscription-key: <key>`

---

## 1. Read the letter — Document AI (Parse)

Parse is Sarvam's OCR product (runs on Sarvam Vision under the hood).

- **Submit:** `POST /doc-ai/v1/job/parse` — `multipart/form-data`
  - `file` (required, repeatable for multiple files)
  - `language` (optional, e.g. `hi-IN`, `en-IN`) — omit for auto Indic OCR
  - `output_format` (optional): `html` (default), `md`, `json`
  - `content_type` (optional): `printed` (default), `handwritten`, `mixed`
  - Response: `{ "job_id": "...", "status": "pending" }`
- **Poll:** `GET /doc-ai/v1/job/<job_id>/status` until status is `completed`, `partially_completed`, `failed`, or `rejected`
- **Download:** `GET /doc-ai/v1/job/<job_id>/download-url` → `{ "method": "GET", "url": "https://..." }` (result is a ZIP)

**Auth error code is `401`** here (every other Sarvam API uses `403`).

**Limits:** PDF/JPEG/PNG/TIFF/.docx/ZIP, 20 pages/request, 10 files/request, 100 MiB/file. Status/result/download calls capped at 6,000/min org-wide; job rate 200–400/min depending on plan. Over limit → `429` with `Retry-After`.

**Price:** ~₹0.50/page (₹0.375/page on the Business plan), excluding GST.

This is async (job → poll → download), not a single request — the server route needs to poll with a timeout and a plain-language "still reading, try again" message if it's slow.

---

## 2. Extract fields, explain, draft, role-play — Chat (sarvam-105b)

- **Endpoint:** `POST /v2/chat/completions` (`application/json`), OpenAI-style shape
- **Model:** `sarvam-105b` for the main model. (`sarvam-105b-conversations` exists for lower-latency real-time dialogue, 32K context, if role-play needs it — try `sarvam-105b` first.)
- **Do not use** `sarvam-m` or `sarvam-30b` — Sarvam's docs mark them deprecated.
- **Request:** `messages` (role `system`/`developer`/`user`/`assistant`/`tool`; content is a string or `text`/`image_url` parts — images must be base64 **data URLs**, not remote HTTP links), `model`, `temperature` (0–2, default 1), `max_tokens` (default 2048, includes reasoning tokens), `reasoning_effort` (`none|low|medium|high|max`, `medium` applies to sarvam-105b), `response_format` for structured output.
- **Structured JSON output** (for field extraction): `response_format: { "type": "json_schema", "json_schema": { "name": "...", "schema": {...}, "strict": true } }`. Plain JSON mode without schema enforcement: `{ "type": "json_object" }`.
- **Request size cap:** 10 MB serialized (includes inline image data) → `413` if exceeded.
- **Errors:** `400` bad request/context overflow, `402` no credits, `403` bad key, `404` unknown model, `413` too large, `429` rate limit, `502`/`503` backend issue (retry with backoff).

---

## 3. User speaks — Speech to Text (Saaras)

- **Endpoint:** `POST /speech-to-text` (`multipart/form-data`)
- **Model:** `saaras:v4` (default/recommended). `saaras:v3` is legacy — don't use it.
- **Duration:** this REST endpoint handles **up to 30 seconds** of audio. Longer audio needs the separate Batch API (not covered here — our role-play turns should stay short, which fits).
- **Formats:** WAV, MP3, AAC, AIFF, OGG, OPUS, FLAC, MP4/M4A, AMR, WMA, WebM, PCM (raw PCM must be `pcm_s16le`, 16kHz/mono/16-bit, set via `input_audio_codec`). Works best at 16 kHz.
- **Fields:** `file` (required), `mode` (`transcribe` default, `translate`, `verbatim`, `translit`, `codemix`), `language_code` (`unknown` auto-detect, or `hi-IN`, `en-IN`, etc.), `timestamp_granularity` (`word`/`segment`, saaras:v4 only), `keyterms` (JSON array, ≤50 terms, ≤64 chars each, saaras:v4 only).
- **Hindi/English/Hinglish:** `hi-IN` and `en-IN` are real language codes; there's no separate "Hinglish" code. For code-mixed speech use `mode=codemix` (Latin script for English words, native script for Indic words).
- **Response:** `{ request_id, transcript, language_code, language_probability, words, segments }`.

---

## 4. Read aloud / clerk voice — Text to Speech (Bulbul)

- **Endpoint:** `POST /text-to-speech` (`application/json`)
- **Fallback model (public, non-beta):** `bulbul:v4-flash` — use this name everywhere in code, docs, UI and commit messages.
- **Default if `model` omitted:** `bulbul:v3` (older) — always pass `model` explicitly so we get v4-flash.
- **Required fields:** `text` (1–2,500 chars; write Indic words in native script), `language_code` (one of `bn-IN, en-IN, gu-IN, hi-IN, kn-IN, ml-IN, mr-IN, od-IN, pa-IN, ta-IN, te-IN`).
- **Speakers:** `bulbul:v4-flash` uses persona IDs like `<name>_<language>_<style>` (e.g. `simran_en_customer`); default `shubh_enhi_ads`. Speaker IDs are not shared between v3 and v4-flash — mismatched speaker/model returns `400`.
- **Optional:** `pace` (0.5–2.0), `pitch` (-0.5–0.5), `loudness` (0.1–2.5), `temperature` (0.01–1.0), `speech_sample_rate` (8000–48000 Hz, default 22050), `output_audio_codec` (`mp3|linear16|mulaw|alaw|opus|flac|aac|wav`, default wav), `enable_preprocessing`, `dict_id`.
- **Response:** JSON, not raw audio bytes: `{ "request_id": "...", "audios": ["<base64>", ...] }` — decode and cache the result.
- **Note on our own beta TTS model:** per `CLAUDE.md` §4, its name/model-ID/docs link must never appear here or anywhere public. Its model ID lives only in `.env.local` / Vercel env as `SARVAM_TTS_BETA_MODEL`; code refers to it only as "Sarvam's latest TTS model" and falls back to `bulbul:v4-flash` automatically on empty config, error or >4s timeout.

---

## 5. Translate (optional — only if sarvam-105b's Hindi isn't good enough)

- **Endpoint:** `POST /translate` (`application/json`) — short text only (≤1,000–2,000 chars). Whole documents go through a separate Document Translation job endpoint, which we don't need.
- **Models:** `mayura:v1` (12 languages, all modes, transliteration, `source_language_code: auto` supported) or `sarvam-translate:v1` (22 languages, formal mode only).
- **Fields:** `input`, `source_language_code`, `target_language_code` (same language-code set as above, e.g. `hi-IN`, `en-IN`), `mode` (`formal` default, `modern-colloquial`, `classic-colloquial`, `code-mixed` — mayura:v1 only for the last three), `output_script`, `numerals_format`, `speaker_gender`.
- **Response:** `{ request_id, translated_text, source_language_code }`.

---

## Common error codes across APIs

`400` bad request · `402` no credits · `403` bad key (Document AI uses `401` instead) · `404` unknown model/resource · `413` request too large (chat) · `422` validation error (TTS/translate) · `429` rate limited (check `Retry-After`) · `500`/`502`/`503` server-side, retry with backoff.

## Not yet confirmed (check before relying on these)

- Exact per-model pricing and rate limits for chat, STT, TTS and translate (only Document AI's pricing page was read in full).
- Whether `mode=codemix` on STT needs a specific `language_code` or works with `unknown`.
- The streaming TTS endpoints (HTTP stream and WebSocket) — not needed yet for steps 1–2.
