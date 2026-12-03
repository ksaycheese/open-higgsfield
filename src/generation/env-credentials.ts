import { readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

import { requireIdAndSecret } from "./credentials";

/** Server-side fallback for a self-hosted install. Resolution mirrors
    higgsfield-motion.ts: `HF_CREDENTIALS` (or `HF_KEY`) as one id:secret
    string, then `HF_API_KEY`/`HF_API_KEY_ID` + `HF_API_SECRET`/
    `HF_API_KEY_SECRET`, then the same values from ~/.secrets.env. A key saved
    in the browser still wins; this only answers when no cookie holds one. */
export function apiKeyFromEnvironment(): string | null {
  return keyFromValues(process.env) ?? keyFromSecretsFile();
}

function keyFromValues(values: Record<string, string | undefined>): string | null {
  const single = values.HF_CREDENTIALS?.trim() || values.HF_KEY?.trim();
  if (single) return normalize(single);

  const id = values.HF_API_KEY?.trim() || values.HF_API_KEY_ID?.trim();
  const secret = values.HF_API_SECRET?.trim() || values.HF_API_KEY_SECRET?.trim();
  if (!id || !secret) return null;

  return normalize(`${id}:${secret}`);
}

function keyFromSecretsFile(): string | null {
  let raw: string;
  try {
    raw = readFileSync(join(homedir(), ".secrets.env"), "utf8");
  } catch {
    return null;
  }
  return keyFromValues(parseEnv(raw));
}

/** A deliberately small .env reader: `export` prefixes, blank lines, comments
    and quoted values are enough for a file that only holds credentials. */
function parseEnv(raw: string): Record<string, string> {
  const values: Record<string, string> = {};
  for (const line of raw.split(/\r?\n/)) {
    const match = /^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$/.exec(line);
    if (!match) continue;
    values[match[1]] = unquote(match[2]);
  }
  return values;
}

function unquote(value: string): string {
  const trimmed = value.trim();
  const quote = trimmed[0];
  if (quote === '"' || quote === "'") {
    const end = trimmed.indexOf(quote, 1);
    if (end > 0) return trimmed.slice(1, end);
  }
  return trimmed.replace(/\s+#.*$/, "").trim();
}

function normalize(value: string): string | null {
  const trimmed = value.trim();
  try {
    return requireIdAndSecret(trimmed);
  } catch {
    return null;
  }
}
