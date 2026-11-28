/** What one recorded call to HikerAPI or Gemini looks like. Pure types: no server code. */
export type CallRecord = {
  provider: "hikerapi" | "gemini";
  /** Endpoint path, or model name */
  name: string;
  /** What was asked: ids and options, never secrets or prompt text */
  params?: Record<string, unknown>;
  outcome: "ok" | "cache" | "error";
  status?: number | null;
  errorCode?: string | null;
  /** A short part of the provider's own reply for failures */
  detail?: string | null;
  ms?: number;
  bytes?: number | null;
  /** 0 for the first try, 1+ for retries */
  attempt?: number;
};
export type CallRecorder = (rec: CallRecord) => Promise<void> | void;
