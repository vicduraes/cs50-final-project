/**
 * Guards the frontend configuration documentation: every variable the code reads is
 * in .env.example, and .env.example contains placeholders only (it is committed).
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const ROOT = path.resolve(__dirname, '..');
const SRC = path.join(ROOT, 'src');

function read(file: string) {
  return readFileSync(path.join(ROOT, file), 'utf8');
}

function envExampleValues(): Record<string, string> {
  const values: Record<string, string> = {};
  for (const line of read('.env.example').split(/\r?\n/)) {
    const match = line.match(/^([A-Z0-9_]+)=(.*)$/);
    if (match) values[match[1]] = match[2].trim();
  }
  return values;
}

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = path.join(dir, name);
    if (statSync(full).isDirectory()) return sourceFiles(full);
    return /\.(ts|tsx)$/.test(name) && !/\.test\.tsx?$/.test(name) ? [full] : [];
  });
}

// Read by the runtime itself, or optional overrides that have a safe default
const NOT_REQUIRED_IN_EXAMPLE = new Set(['NODE_ENV', 'API_URL']);

describe('.env.example', () => {
  it('documents every variable the code reads', () => {
    const used = new Set<string>();
    for (const file of sourceFiles(SRC)) {
      for (const match of readFileSync(file, 'utf8').matchAll(/process\.env\.([A-Z0-9_]+)/g)) {
        used.add(match[1]);
      }
    }
    const documented = new Set(Object.keys(envExampleValues()));
    const missing = [...used].filter((name) => !documented.has(name) && !NOT_REQUIRED_IN_EXAMPLE.has(name));
    expect(missing).toEqual([]);
  });

  it('documents what NextAuth itself needs', () => {
    const documented = Object.keys(envExampleValues());
    for (const name of ['NEXTAUTH_URL', 'NEXTAUTH_SECRET', 'GOOGLE_CLIENT_ID', 'GOOGLE_CLIENT_SECRET']) {
      expect(documented).toContain(name);
    }
  });

  it('contains placeholders, not real secrets', () => {
    const values = envExampleValues();
    // `openssl rand -base64 32` gives 44 characters; a placeholder is a sentence
    expect(values.NEXTAUTH_SECRET.length).toBeLessThan(60);
    expect(values.NEXTAUTH_SECRET).toMatch(/replace|your|change|example|placeholder/i);
    expect(values.GOOGLE_CLIENT_ID).not.toMatch(/\.apps\.googleusercontent\.com$/);
    expect(values.GOOGLE_CLIENT_SECRET).not.toMatch(/^GOCSPX-/);
  });

  it('points the API URL at the local backend by default', () => {
    expect(envExampleValues().NEXT_PUBLIC_API_URL).toBe('http://localhost:8000');
  });
});

describe('.gitignore', () => {
  it('keeps local env files out of git', () => {
    expect(read('.gitignore')).toMatch(/^\.env\.local$/m);
  });
});
