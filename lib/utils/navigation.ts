export function normalizeNextPath(
  input: string | null | undefined,
  fallback = "/",
) {
  if (!input) {
    return fallback;
  }

  if (
    !input.startsWith("/") ||
    input.startsWith("//") ||
    ["\\", "\t", "\r", "\n"].some((character) => input.includes(character))
  ) {
    return fallback;
  }

  // Also verify URL semantics before this path is used by redirect callers.
  const baseUrl = "https://orchardlog.invalid";

  try {
    if (new URL(input, baseUrl).origin !== baseUrl) {
      return fallback;
    }
  } catch {
    return fallback;
  }

  return input;
}
