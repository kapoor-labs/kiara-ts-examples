export interface ShareState {
  readonly datasetId: string;
  readonly script: string;
  /** Guided example whose script exactly matches `script`, when one does. */
  readonly exampleId?: string;
}

/**
 * Encodes a share state as URL-safe base64 (no "+", "/", or "=") so it can
 * be placed directly in a URL fragment.
 */
export function encodeShareState(state: ShareState): string {
  const payload: Record<string, string> = { d: state.datasetId, s: state.script };
  if (state.exampleId) payload.e = state.exampleId;
  const json = JSON.stringify(payload);
  const bytes = new TextEncoder().encode(json);
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");
}

/** Decodes a base64url fragment payload; returns null for malformed input. */
export function decodeShareState(fragment: string): ShareState | null {
  if (!fragment) return null;
  try {
    let base64 = fragment.replaceAll("-", "+").replaceAll("_", "/");
    while (base64.length % 4 !== 0) base64 += "=";
    const bytes = Uint8Array.from(atob(base64), (char) => char.charCodeAt(0));
    const parsed = JSON.parse(new TextDecoder().decode(bytes)) as { d?: unknown; s?: unknown; e?: unknown };
    if (typeof parsed.d !== "string" || typeof parsed.s !== "string") return null;
    return {
      datasetId: parsed.d,
      script: parsed.s,
      ...(typeof parsed.e === "string" ? { exampleId: parsed.e } : {}),
    };
  } catch {
    return null;
  }
}

/** Reads a share state from a location hash, e.g. "#<base64url>". */
export function readShareState(hash: string): ShareState | null {
  return decodeShareState(hash.replace(/^#/, ""));
}