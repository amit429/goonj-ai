/**
 * Spoken input has no practical limit: a 10-minute recording is ~1,500 words
 * (~10,000 characters). This is only a sanity guard against abuse and runaway
 * model cost; it is ten times what a recording can produce.
 */
export const MAX_SPOKEN_CHARS = 100_000;
