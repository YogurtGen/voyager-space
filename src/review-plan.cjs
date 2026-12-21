// Indices are the approval tokens kept by the main process. Never sort the
// original array: "Find more" and retries append candidates to it.
function decide(candidates) {
  const ordered = candidates
    .map((c, index) => ({ c, index }))
    .sort(
      (a, b) =>
        Number(b.c.recommended) - Number(a.c.recommended) ||
        b.c.score - a.c.score,
    )
  const best = ordered[0]
  if (!best) return { reason: 'empty' }
  const { c, index } = best
  if (!c.recommended) return { index, reason: c.reason || 'manual' }
  // Reuploads of the same master can tie. Only treat a close race as
  // ambiguous when the recording evidence differs.
  for (const { c: other } of ordered.slice(1)) {
    if (!other.recommended || c.score - other.score > 5) break
    if (c.isrcMatch && other.isrcMatch) continue
    if (
      Math.abs(c.duration - other.duration) > 2 ||
      (c.recordingTitle &&
        other.recordingTitle &&
        c.recordingTitle !== other.recordingTitle) ||
      (c.release && other.release && c.release !== other.release)
    )
      return { index, reason: 'ambiguous' }
  }
  return { index }
}

// Selection and confidence are independent. An uncertain pick stays checked
// until the user changes it. Explicit deselections survive another Auto Review.
function reviewPlan(rows, picks, corrections = {}) {
  const selected = [],
    unchecked = [],
    recheck = [],
    additions = {}
  const all = rows.map((row) => {
    const choice = picks[row.key]
    const decision = decide(row.candidates)
    const picked = choice != null && !!row.candidates[choice]
    const confirmed = picked && corrections[row.key] === choice
    const reason = confirmed
      ? null
      : picked && choice !== decision.index
        ? 'better'
        : decision.reason
    const item = { row, index: decision.index, reason, confirmed }
    if (reason) recheck.push(item)
    if (picked) selected.push(item)
    else {
      unchecked.push(item)
      if (decision.index != null && corrections[row.key] !== null)
        additions[row.key] = decision.index
    }
    return item
  })
  return { all, selected, left: unchecked, recheck, additions }
}
module.exports = { reviewPlan, decide }
