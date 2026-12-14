// Entries survive reordering. Prefer the same occurrence for repeated tracks.
function createTrail() {
  const back = [],
    forward = []
  const push = (stack, list, index) => {
    stack.push({ id: list[index].id, index })
    if (stack.length > 500) stack.shift()
  }
  return {
    clear() {
      back.length = forward.length = 0
    },
    selected(list, index) {
      push(back, list, index)
      forward.length = 0
    },
    step(list, index, direction, random = Math.random) {
      const [from, to] = direction < 0 ? [back, forward] : [forward, back]
      while (from.length) {
        const entry = from.pop()
        const target =
          list[entry.index]?.id === entry.id
            ? entry.index
            : list.findIndex((x) => x.id === entry.id)
        if (target < 0 || target === index) continue
        push(to, list, index)
        return target
      }
      if (direction < 0 || list.length < 2) return index
      push(back, list, index)
      return (
        (index + 1 + Math.floor(random() * (list.length - 1))) % list.length
      )
    },
  }
}
module.exports = { createTrail }
