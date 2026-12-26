/** Gọi máy đánh trong Web Worker. Hủy một lượt nghĩ bằng cách tắt worker rồi mở lại khi cần. */
import type { Choice } from '@kydai/engine';
import EngineWorker from './worker.ts?worker&inline';
import { answer, type EngineReply, type EngineRequest } from './protocol.ts';

let worker: Worker | null = null;
let noWorker = false;
let next = 1;
const waiting = new Map<number, { resolve: (c: Choice) => void; reject: (e: Error) => void; req: EngineRequest }>();

export class Cancelled extends Error {}

function inPage(req: EngineRequest): void {
  // Trình duyệt không cho mở worker: tính ngay trong trang, nhường một nhịp để vẽ xong
  setTimeout(() => {
    const w = waiting.get(req.id);
    if (!w) return;
    waiting.delete(req.id);
    try {
      w.resolve(answer(req).choice);
    } catch (e) {
      w.reject(e as Error);
    }
  }, 60);
}

function fallback(): void {
  noWorker = true;
  worker?.terminate();
  worker = null;
  for (const w of waiting.values()) inPage(w.req);
}

function boot(): Worker | null {
  if (worker || noWorker) return worker;
  try {
    worker = new EngineWorker();
    worker.onmessage = (e: MessageEvent<EngineReply>) => {
      const w = waiting.get(e.data.id);
      waiting.delete(e.data.id);
      w?.resolve(e.data.choice);
    };
    worker.onerror = (e) => {
      e.preventDefault();
      fallback();
    };
  } catch {
    noWorker = true;
  }
  return worker;
}

export function ask(req: Omit<EngineRequest, 'id'>): Promise<Choice> {
  const full: EngineRequest = { ...req, id: next++ };
  return new Promise((resolve, reject) => {
    waiting.set(full.id, { resolve, reject, req: full });
    const w = boot();
    if (w) w.postMessage(full);
    else inPage(full);
  });
}

export function cancelAll(): void {
  if (!waiting.size) return;
  worker?.terminate();
  worker = null;
  for (const w of waiting.values()) w.reject(new Cancelled());
  waiting.clear();
}
