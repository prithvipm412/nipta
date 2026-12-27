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
- **Get the text (what Nipta uses):** `GET /doc-ai/v1/job/<job_id>/results` → JSON: `documents[].pages[].blocks[]`, each block with `text`, `layout_tag`, `reading_order`. No ZIP to unpack. Tables arrive as HTML inside `text`. Returns `409` before the job finishes. A `failed` job still returns `200`, with the error in `documents[].error`.
- **ZIP download (not needed):** `GET /doc-ai/v1/job/<job_id>/download-url`
- **Other options:** `auto_orient` (boolean, turns pages upright), `Idempotency-Key` header (safe retry without a second job). Leave `model` out: the default is `sarvam-vision-v1`.

**Auth error code is `401`** here (every other Sarvam API uses `403`).

**Limits:** PDF/JPEG/PNG/TIFF/.docx/ZIP, 20 pages/request, 10 files/request, 100 MiB/file. Status/result/download calls capped at 6,000/min org-wide; job rate 200–400/min depending on plan. Over limit → `429` with `Retry-After`.

**Retention:** documents and results are kept for **45 days** by default (https://docs.sarvam.ai/doc-ai/resources/data-retention.md, checked 25 December 2026). The Parse response page says 8 days, and `GET /doc-ai/v1/capabilities` returns 8 days (`retention_seconds: 691200`), but only for `split` and `classify`. The app tells users 45.

**Price:** ~₹0.50/page (₹0.375/page on the Business plan), excluding GST.

This is async (job → poll → results), not a single request — the server route needs to poll with a timeout and a plain-language "still reading, try again" message if it's slow.

---

## 2. Extract fields, explain, draft, role-play — Chat (sarvam-105b)

- **Endpoint:** `POST /v2/chat/completions` (`application/json`), OpenAI-style shape
- **Model:** `sarvam-105b` for the main model. (`sarvam-105b-conversations` exists for lower-latency real-time dialogue, 32K context, if role-play needs it — try `sarvam-105b` first.)
- **Do not use** `sarvam-m` or `sarvam-30b` — Sarvam's docs mark them deprecated.
- **Request:** `messages` (role `system`/`developer`/`user`/`assistant`/`tool`; text only: `sarvam-105b` does **not** accept images), `model`, `temperature` (0–2), `max_tokens` (includes reasoning tokens; too low can return empty content), `reasoning_effort` (`none|low|medium|high`, default `low`; `none` turns reasoning off), `response_format` for structured output.
- **Structured JSON output** (for field extraction): `response_format: { "type": "json_schema", "json_schema": { "name": "...", "schema": {...}, "strict": true } }`. Plain JSON mode without schema enforcement: `{ "type": "json_object" }`.
- **Context:** 128,000 tokens (`sarvam-105b-conversations`: 32,000).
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
- **What we use (tested 25 December 2026):** `mode=transcribe` with `hi-IN` or `en-IN`, following the language the user picked. WebM recorded in Chrome and MP3 both work. MP4 from an iPhone is on the supported list but not tested yet.
- **Retention:** the speech-to-text page doesn't say. Sarvam's privacy policy (https://www.sarvam.ai/privacy-policy) says inputs are kept for 30 days after last access by default. The app says Sarvam "may keep it".
- **What Nipta saves:** nothing. The recording, its text and the AI's verdict are never written to disk. In `src/lib/sarvam.ts` saving is off unless a call asks for it, and only our own fixed texts and audio and the 25 test letters do. Nothing from a real letter is saved either.

---

## 4. Read aloud / clerk voice — Text to Speech (Bulbul)

- **Endpoint:** `POST /text-to-speech` (`application/json`)
- **Fallback model (public, non-beta):** `bulbul:v4-flash` — use this name everywhere in code, docs, UI and commit messages.
- **Default if `model` omitted:** `bulbul:v3` (older) — always pass `model` explicitly so we get v4-flash.
- **Required fields:** `text` (1–2,500 chars; write Indic words in native script), `language_code` (one of `bn-IN, en-IN, gu-IN, hi-IN, kn-IN, ml-IN, mr-IN, od-IN, pa-IN, ta-IN, te-IN`).
- **Speakers:** `bulbul:v4-flash` uses persona IDs like `<name>_<language>_<style>` (e.g. `simran_en_customer`); default `shubh_enhi_ads`. Speaker IDs are not shared between v3 and v4-flash — mismatched speaker/model returns `400`.
- **The nine translated languages** are always read by `bulbul:v4-flash`: `roopa_bn_conversational`, `pooja_gu_customer`, `sahana_kn_customer`, `sreejith_ml_customer`, `ritu_mr_insurance`, `ipsita_or_customer`, `jaspal_pa_banking`, `nila_ta_customer`, `bindu_te_customer`. They leave out the sentence quoted from the letter, which is in English or Hindi.
- **Optional:** `pace` (0.5–2.0), `pitch` (-0.5–0.5), `loudness` (0.1–2.5), `temperature` (0.01–1.0), `speech_sample_rate` (8000–48000 Hz, default 22050), `output_audio_codec` (`mp3|linear16|mulaw|alaw|opus|flac|aac|wav`, default wav), `enable_preprocessing`, `dict_id`.
- **Response:** JSON, not raw audio bytes: `{ "request_id": "...", "audios": ["<base64>", ...] }` — decode it, and save it only for our own fixed lines.
- **Note on our own beta TTS model:** per `CLAUDE.md` §4, its name/model-ID/docs link must never appear here or anywhere public. Its model ID lives only in `.env.local` / Vercel env as `SARVAM_TTS_BETA_MODEL`; code refers to it only as "Sarvam's latest TTS model" and falls back to `bulbul:v4-flash` automatically on empty config, error or >4s timeout.

---

## 5. Translate (used once, for the app's own fixed text in nine more languages)

**How Nipta uses it**
- `scripts/translate.ts` sent the app's fixed English lines once, during the build. The answers are saved in `src/data/translations/`. Nothing is translated live, and `translateLine` in `src/lib/sarvam.ts` refuses on the website.
- `src/lib/keeps-facts.ts` checks every line when it is saved and again when it is shown. If a placeholder, number, date, ₹ amount or web address differs from the English, the English line is shown.
- Cost: about ₹155 with GST, by our own log. ₹148.91 on 25 December (₹145.65 for translating and trials, ₹3.26 for reading the sample letter aloud in nine languages), and ₹6.02 on 26 December to make the weaker scam warnings as strong as the English. The owner's cap is ₹157, and no more is to be spent on those warnings. Another ₹4.93 went on the new "Nothing has changed" step on 26 December, out of ₹5 the owner allowed for it. The lines about complaining to RBI took another ₹12.99, out of ₹13.

**Seen in our own calls**
- `sarvam-translate:v1` takes up to 2,000 characters a request, and the account 60 requests a minute. Odia is `od-IN`, though its usual code is `or`.
- Several lines joined with a line break came back line for line.
- A placeholder that is a word gets translated: `{bank}` came back in Tamil letters. We send `{X}` and put the name back. `{n}` and `{deadline}` came back unchanged.
- A small word can go missing. "For example, if …" came back as just "if …" in Kannada, Malayalam and Tamil, until it began a sentence of its own. "In case the bank asks" came back as "if the bank asks" in Telugu.
- "Within 90 days after A, or after B, whichever is later" came back with the 90 days tied only to A in five languages. "After A, or after B, whichever is later, … within 90 days" came back right in Malayalam. In Bengali, Marathi and Odia we added a second sentence, "Count these days from the later of the two dates." In Tamil "whichever is later" came back as a word that isn't one, so that line stays in English there.
- Tamil spelled "RBI" as a word that means nothing, and Malayalam took `{X}` for a phone number until we wrote "on the website {X}".
- A warning can lose its strength. "Likely" and "probably" came back as "may be" in six languages, and "never" as "not" in three. "The chance that this is a fraud is very high", and a "never" in a sentence of its own, kept it.
- Translating a line back is a noisy check. Three lines that read right came back as the opposite ("the chances are slim"), so in Bengali, Odia and Punjabi the "likely a scam" line is put together from other sentences that each came back right.
- Short labels are often misread ("From" came back as "from here"), and so are words with two meanings ("letter" became a letter of the alphabet). Send a full, plain sentence instead, and read every answer.

**The API**
- **Endpoint:** `POST /translate` (`application/json`) — short text only (≤1,000–2,000 chars). Whole documents go through a separate Document Translation job endpoint, which we don't need.
- **Models:** `mayura:v1` (12 languages, all modes, transliteration, `source_language_code: auto` supported) or `sarvam-translate:v1` (22 languages, formal mode only).
- **Fields:** `input`, `source_language_code`, `target_language_code` (same language-code set as above, e.g. `hi-IN`, `en-IN`), `mode` (`formal` default, `modern-colloquial`, `classic-colloquial`, `code-mixed` — mayura:v1 only for the last three), `output_script`, `numerals_format`, `speaker_gender`.
- **Response:** `{ request_id, translated_text, source_language_code }`.

---

## Common error codes across APIs

`400` bad request · `402` no credits · `403` bad key (Document AI uses `401` instead) · `404` unknown model/resource · `413` request too large (chat) · `422` validation error (TTS/translate) · `429` rate limited (check `Retry-After`) · `500`/`502`/`503` server-side, retry with backoff.

## Prices (pay as you go, excluding GST, checked 25 December 2026)

| Service | Price |
| --- | --- |
| Document AI Parse | ₹0.50 a page |
| `sarvam-105b` | ₹10 per 1M input tokens, ₹25 per 1M output tokens (reasoning counts as output; introductory price to the end of 2026) |
| Speech to text | ₹0.49 a minute, billed per second |
| Bulbul v4 Flash | ₹2.00 per 1,000 characters |
| Translate | ₹2.00 per 1,000 characters |

## Not yet confirmed (check before relying on these)

- Whether `mode=codemix` on speech to text needs a specific `language_code` or works with `unknown`.
- How long a Parse job takes for one photo. Measure on the first live call.
