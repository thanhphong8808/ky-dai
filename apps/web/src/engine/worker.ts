import { answer, type EngineRequest } from './protocol.ts';

self.onmessage = (e: MessageEvent<EngineRequest>) => {
  self.postMessage(answer(e.data));
};
