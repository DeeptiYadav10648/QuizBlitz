export const MAX_PDF_BYTES = 10 * 1024 * 1024;

export function validatePdfFile(file) {
  if (!file) return 'Choose a text-based PDF file (max 10 MB).';
  const isPdfMime =
    file.type === 'application/pdf' ||
    file.type === 'application/x-pdf' ||
    /\.pdf$/i.test(file.name || '');
  if (!isPdfMime) return 'Please choose a valid .pdf file.';
  if (file.size === 0) return 'The selected PDF file is empty.';
  if (file.size > MAX_PDF_BYTES) return 'PDF must be 10 MB or smaller.';
  return '';
}

const GENERATE_ERRORS = {
  AI_UNAVAILABLE: 'AI credentials (AI_API_KEY / AI_MODEL) are not configured on the server.',
  PDF_NO_TEXT: 'No extractable text found in that PDF (scanned/image-only PDFs are unsupported).',
  PDF_UNREADABLE: 'Could not read this PDF file. Try exporting it again as a standard PDF.',
  UNSUPPORTED_MEDIA: 'Please upload a valid PDF file.',
  FILE_TOO_LARGE: 'PDF file exceeds the 10 MB upload limit.',
  AI_INVALID_OUTPUT:
    'AI returned drafts that failed validation. Try fewer questions or different types.',
  AI_QUOTA_EXHAUSTED: 'The AI project has no available credits. Check provider billing.',
  AI_RATE_LIMITED: 'The AI provider rate limit was reached. Try again shortly.',
  RATE_LIMITED: 'Too many AI requests right now. Please wait a minute and try again.',
  AI_AUTH_FAILED: 'AI provider rejected the API key or project permissions.',
  AI_MODEL_UNAVAILABLE: 'Configured AI model is unavailable for this API key.',
  AI_CONNECTION_FAILED: 'Could not reach the AI provider. Try again shortly.',
  AI_TIMEOUT: 'The AI provider timed out. Try requesting fewer questions.',
  TIMEOUT: 'The AI request timed out. Try fewer questions or a smaller PDF.',
  NETWORK_ERROR: 'Network error while sending the PDF. Check your connection and try again.',
  AI_GENERATION_FAILED: 'The AI provider could not generate questions. Try again.'
};

const REGENERATE_ERRORS = {
  AI_JOB_NOT_READY: 'This draft can no longer be regenerated. Generate a new set.',
  AI_INVALID_OUTPUT: 'The AI replacement failed validation. Try again.',
  AI_QUOTA_EXHAUSTED: 'The AI project has no available credits. Check provider billing.',
  AI_RATE_LIMITED: 'The AI provider rate limit was reached. Try again shortly.',
  RATE_LIMITED: 'Too many AI requests right now. Please wait a minute and try again.',
  AI_AUTH_FAILED: 'AI provider rejected the API key or project permissions.',
  AI_MODEL_UNAVAILABLE: 'Configured AI model is unavailable for this API key.',
  AI_CONNECTION_FAILED: 'Could not reach the AI provider. Try again shortly.',
  AI_TIMEOUT: 'The AI provider timed out while regenerating this question. Try again.',
  TIMEOUT: 'The request timed out while regenerating this question. Try again.',
  AI_GENERATION_FAILED: 'The AI provider could not regenerate this question. Try again.'
};

export function formatAiError(err, mode = 'generate') {
  const map = mode === 'regenerate' ? REGENERATE_ERRORS : GENERATE_ERRORS;
  return map[err?.code] || err?.message || 'AI request failed. Please try again.';
}
