# AI Interview & Viva Coach

A full-stack practice app for recorded interview and academic viva answers. It combines estimated camera-facing and head-stability signals, vocal delivery measurements, and rubric-based language-model feedback in a per-session report. Scores are coaching estimates, not hiring or academic predictions.

## Run locally with Docker

1. Copy `.env.example` to `.env` and replace the placeholder secrets.
2. Install Docker Desktop and start it.
3. From this directory run `docker compose up --build`.
4. Open [http://localhost:8080](http://localhost:8080).

The default Compose configuration performs **local media analysis**: Faster-Whisper transcribes the recording, while MediaPipe/OpenCV estimate face visibility and head movement. For answer review, the analyzer tries Gemini Flash first and Groq second when their keys are configured; if neither is available, it uses a local rubric estimate. One provider request returns rubric scores, feedback, language edits, a clearer answer draft, and one likely follow-up question. AI review is optional and is subject to each provider's current free-tier availability and quotas. Mock mode is available only when explicitly enabled for UI demonstrations; its values are illustrative and must not be treated as analysis. This Compose file is a local development setup; configure secrets, origins, and production service exposure separately before deployment. Do not deploy with `ANALYSIS_MODE=mock` or `MOCK_ALLOWED=true`.

## Real analysis mode

For hosted review, create API keys in Gemini AI Studio and Groq Console, then set `GEMINI_API_KEY` and `GROQ_API_KEY` in `.env`. Leave either one blank if you do not use that provider. `GEMINI_MODEL` and `GROQ_MODEL` select the model IDs; the defaults are `gemini-3.1-flash-lite` and `openai/gpt-oss-20b`. `USE_LLM_REVIEW=true` enables configured providers. Gemini is attempted first; on provider errors, including 429, Groq is attempted; if both fail, the analyzer returns its local rubric estimate. No OpenAI request is made.

The LLM review cache stores only a SHA-256 input key and the generated review in MongoDB, expires entries after 30 days, and does not save the transcript in the cache. Session reports continue to store the transcript and feedback until the session is deleted. A transcript and its question/rubric are sent to whichever hosted provider handles the review; do not use private or sensitive recordings unless you have reviewed the provider's current data terms. Google states that data from its unpaid Gemini service tier may be used to improve its products. Check provider terms and active quotas before use; fallback can fail too if both providers are unavailable or their quotas are exhausted.

Faster-Whisper (default model `base`) transcribes recordings locally, and MediaPipe/OpenCV and Librosa compute the visual/audio signals locally. First analysis may download the Whisper model and requires network access from the analyzer container.

The report may be partial if a dimension cannot be measured. Raw uploads are temporary and removed when analysis finishes or fails; transcripts and feedback are retained with the session until the user deletes it. Never expose the analyzer or its service token to browsers.

## Run frontend and API without Docker

Prerequisites: Node.js 20+, MongoDB, Python 3.11, and FFmpeg. In this directory run `npm install`, then `npm run dev`. For this local-dev setup, set `WEB_ORIGIN=http://localhost:5173` in `.env` before starting the API. In another terminal, create an analyzer virtual environment, install `analyzer/requirements.txt`, set the environment variables from `.env`, and run `uvicorn app.main:app --app-dir analyzer --host 0.0.0.0 --port 8000` from this directory. The web dev server uses port 5173 and the API uses port 4000. Browsers require HTTPS or localhost for camera/microphone access.

## Architecture

- `web/`: React, TypeScript, Vite, Tailwind CSS, React Router, Recharts.
- `api/`: Express, TypeScript, MongoDB/Mongoose, JWT auth, upload handling, session orchestration, and scoring.
- `analyzer/`: FastAPI service for transcription, audio/video metrics, and structured LLM feedback.

The API seeds a small fixed question bank on startup. Each session snapshots its question and rubric so later edits do not change old reports. Session history and dashboard data are always scoped to the authenticated owner.

The filler list defaults to `um, uh, erm, like, you know, basically, actually` and can be changed with `FILLER_TERMS` (comma-separated). Context-dependent terms such as “like” can be overcounted; treat the rate as an estimate.

## Scoring

Default weights are content 40%, vocal delivery 35%, and visual behavior 25%. These are configurable coaching defaults, not validated measures. Vocal delivery combines pace, pitch variation, and filler rate; visual behavior combines estimated camera-facing time and head stability. If a dimension is missing or unreliable, the overall score is provisional and uses the relative weights of the available dimensions. Every session stores a scoring version.

Camera-facing orientation is only a proxy for eye contact; head direction cannot prove where a person is looking. Metric quality depends on recording conditions, device quality, and transcription. Accent and Hinglish performance have not been validated. The tool does not estimate emotion or a person's true confidence.

## API overview

- `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me`
- `GET /api/questions`
- `POST /api/sessions`, `POST /api/sessions/:id/recording`
- `GET /api/sessions`, `GET /api/sessions/:id`, `DELETE /api/sessions/:id`
- `GET /api/dashboard`
- Internal analyzer: `GET /health`, `POST /analyze` (service-token protected)

## Troubleshooting

- If recording permissions are denied, enable camera and microphone access in the browser and reload.
- If Docker reports a media decoder error, rebuild the analyzer image; FFmpeg is included in its container.
- If real analysis cannot start, check analyzer logs, model download access, `SERVICE_TOKEN`, and the configured LLM credentials.
- Never commit `.env`, user recordings, model weights, or real credentials.
