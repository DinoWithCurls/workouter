/**
 * An in-memory stand-in for the part of expo-file-system's class API the app uses.
 * It refuses what the real one refuses: creating a file that exists, and writing to
 * one that was never created, so a caller that skips a step fails here as on a phone.
 */
export const files = new Map<string, string>();
export const operations: string[] = [];

export const Paths = { cache: 'file:///cache' };

export class File {
  readonly uri: string;

  constructor(...parts: (string | { uri: string })[]) {
    this.uri = parts.map((p) => (typeof p === 'string' ? p : p.uri)).join('/');
  }

  get exists() {
    return files.has(this.uri);
  }

  create() {
    operations.push(`create ${this.uri}`);
    if (files.has(this.uri)) throw new Error(`Destination already exists: ${this.uri}`);
    files.set(this.uri, '');
  }

  write(text: string) {
    operations.push(`write ${this.uri}`);
    if (!files.has(this.uri)) throw new Error(`File does not exist: ${this.uri}`);
    files.set(this.uri, text);
  }

  delete() {
    operations.push(`delete ${this.uri}`);
    files.delete(this.uri);
  }

  async text() {
    const text = files.get(this.uri);
    if (text == null) throw new Error(`File does not exist: ${this.uri}`);
    return text;
  }
}

export function resetFiles() {
  files.clear();
  operations.length = 0;
}
