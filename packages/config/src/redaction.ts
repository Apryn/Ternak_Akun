const SENSITIVE_KEY_PATTERNS = [
  /password/i,
  /secret/i,
  /token/i,
  /api[_-]?key/i,
  /encryption[_-]?key/i,
  /authorization/i,
  /cookie/i,
  /credential/i,
  /access[_-]?key/i,
  /private[_-]?key/i,
];

const REDACTED_VALUE = "[REDACTED]";

export function isSensitiveKey(key: string): boolean {
  return SENSITIVE_KEY_PATTERNS.some((pattern) => pattern.test(key));
}

export function redactUrlCredentials(value: string): string {
  return value.replace(/(postgres(?:ql)?|rediss?):\/\/([^:@/\s]+):([^@/\s]+)@/gi, "$1://$2:[REDACTED]@");
}

export function redactSecrets<T>(input: T, seen = new WeakSet<object>()): T {
  if (input === null || input === undefined) {
    return input;
  }

  if (typeof input === "string") {
    return redactUrlCredentials(input) as unknown as T;
  }

  if (typeof input !== "object") {
    return input;
  }

  if (input instanceof Date) {
    return input;
  }

  if (seen.has(input as object)) {
    return "[Circular]" as unknown as T;
  }
  seen.add(input as object);

  if (Array.isArray(input)) {
    return input.map((item) => redactSecrets(item, seen)) as unknown as T;
  }

  const output: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(input as Record<string, unknown>)) {
    if (isSensitiveKey(key)) {
      output[key] = value ? REDACTED_VALUE : undefined;
    } else if (typeof value === "string") {
      output[key] = redactUrlCredentials(value);
    } else if (typeof value === "object" && value !== null) {
      output[key] = redactSecrets(value, seen);
    } else {
      output[key] = value;
    }
  }
  return output as T;
}
