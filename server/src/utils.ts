import { v4 as uuidv4 } from 'uuid';

export const uid = () => uuidv4();

export function assert(condition: any, message: string): asserts condition {
  if (!condition) {
    const err = new Error(message);
    // @ts-ignore
    err.status = 400;
    throw err;
  }
}

export function parseError(e: any): { status: number; message: string } {
  const status = e?.status || 500;
  const message = e?.message || 'Internal Server Error';
  return { status, message };
}

export function extractEmails(text: string): string[] {
  const matches = text.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi) || [];
  // Deduplicate
  return Array.from(new Set(matches));
}
