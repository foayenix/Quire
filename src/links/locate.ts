import { squash } from './passages'

/** Where a passage sits on a drawn page, as fractions of the page. Empty when it cannot be found. */
export function locate(layer: HTMLElement, passage: string): number[][] {
  const nodes: Text[] = []
  const walk = document.createTreeWalker(layer, NodeFilter.SHOW_TEXT)
  while (walk.nextNode()) nodes.push(walk.currentNode as Text)
  // One entry per letter or digit on the page, remembering where it came from.
  let page = ''
  const from: Array<[node: number, offset: number]> = []
  nodes.forEach((node, n) => {
    let offset = 0
    for (const char of node.data) {
      const plain = squash(char)
      for (let k = 0; k < plain.length; k++) from.push([n, offset])
      page += plain
      offset += char.length
    }
  })
  const words = squash(passage)
  const reach = Math.min(40, words.length)
  let start = page.indexOf(words)
  let end = start + words.length - 1
  if (start < 0) {
    // A page number or running head can fall in the middle, so settle for matching both ends.
    start = page.indexOf(words.slice(0, reach))
    const tail = start < 0 ? -1 : page.indexOf(words.slice(-reach), start)
    if (tail < 0 || tail - start > words.length * 1.5) return []
    end = tail + reach - 1
  }
  if (!words || start < 0) return []
  const box = layer.getBoundingClientRect()
  const [first, last] = [from[start], from[end]]
  const rects: number[][] = []
  for (let n = first[0]; n <= last[0]; n++) {
    const range = document.createRange()
    range.setStart(nodes[n], n === first[0] ? first[1] : 0)
    range.setEnd(nodes[n], n === last[0] ? last[1] + 1 : nodes[n].length)
    for (const r of range.getClientRects())
      if (r.width > 1 && r.height > 1)
        rects.push([(r.x - box.x) / box.width, (r.y - box.y) / box.height, r.width / box.width, r.height / box.height])
  }
  return rects
}
