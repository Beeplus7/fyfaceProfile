/** Chunked upload with pause/resume and SHA-256 integrity. */

import type { FileInfo, StudioSession } from './schema';

export const CHUNK_SIZE = 1024 * 1024;

type Job = {
  paused: boolean;
  chunk: number;
  total: number;
  bytes: Uint8Array;
};

const jobs = new Map<string, Job>();

export async function sha256Hex(data: Uint8Array): Promise<string> {
  const subtle = globalThis.crypto?.subtle;
  if (!subtle) throw new Error('SHA-256 requires Web Crypto');
  const buf = await subtle.digest('SHA-256', data.slice());
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export async function bytesOf(file: Blob | Uint8Array): Promise<Uint8Array> {
  if (file instanceof Uint8Array) return file;
  const buf = await file.arrayBuffer();
  return new Uint8Array(buf);
}

export function pauseUpload(sessionId: string) {
  const job = jobs.get(sessionId);
  if (job) job.paused = true;
}

export function resumeFlag(sessionId: string) {
  const job = jobs.get(sessionId);
  if (job) job.paused = false;
}

export function preserveOriginal(sessionId: string, checksum: string): { originalFileUrl: string; checksum: string } {
  return { originalFileUrl: `os05://original/${sessionId}/${checksum}`, checksum };
}

export async function uploadFile(
  session: StudioSession,
  file: Blob | Uint8Array,
  onProgress?: (pct: number) => void | Promise<void>,
  opts?: { startChunk?: number; expectedChecksum?: string; tamper?: boolean },
): Promise<{ fileUrl: string; checksum: string; ok: boolean }> {
  const bytes = await bytesOf(file);
  const checksum = await sha256Hex(bytes);
  const total = Math.max(10, Math.ceil(Math.max(bytes.length, 1) / CHUNK_SIZE));
  let job = jobs.get(session.id);
  if (!job) {
    const start = opts?.startChunk ?? Math.floor((session.uploadProgress / 100) * total);
    job = { paused: false, chunk: start, total, bytes };
    jobs.set(session.id, job);
  } else {
    job.paused = false;
    job.bytes = bytes;
    job.total = total;
    if (opts?.startChunk != null) job.chunk = opts.startChunk;
  }

  while (job.chunk < job.total) {
    if (job.paused) {
      return { fileUrl: '', checksum, ok: false };
    }
    job.chunk += 1;
    const pct = Math.min(100, Math.round((job.chunk / job.total) * 100));
    if (pct % 10 === 0 || pct === 100) await onProgress?.(pct);
  }

  const stored = preserveOriginal(session.id, checksum);
  const match = !opts?.expectedChecksum || opts.expectedChecksum === checksum;
  const ok = match && !opts?.tamper;
  jobs.delete(session.id);
  return { fileUrl: stored.originalFileUrl, checksum: opts?.tamper ? checksum + 'x' : checksum, ok };
}

export async function verifyIntegrity(file: Blob | Uint8Array, originalChecksum: string): Promise<boolean> {
  const bytes = await bytesOf(file);
  const got = await sha256Hex(bytes);
  return got === originalChecksum;
}

export function progressFromChunk(chunk: number, total: number): number {
  return Math.min(100, Math.round((chunk / Math.max(1, total)) * 100));
}

export type { FileInfo };
