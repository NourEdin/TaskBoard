export const OUTBOUND_FETCH_TIMEOUT_MS = 10_000;

export function outboundFetch(
  input: RequestInfo | URL,
  init?: RequestInit,
  timeoutMs = OUTBOUND_FETCH_TIMEOUT_MS,
): Promise<Response> {
  const timeoutSignal = AbortSignal.timeout(timeoutMs);
  const signal =
    init?.signal !== undefined
      ? AbortSignal.any([init.signal, timeoutSignal])
      : timeoutSignal;

  return fetch(input, {
    ...init,
    signal,
  });
}
