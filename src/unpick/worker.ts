import { parsePaper } from './parse'

self.onmessage = (event: MessageEvent<string[]>) => {
  self.postMessage(parsePaper(event.data))
}
