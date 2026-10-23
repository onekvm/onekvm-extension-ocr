export interface TextLine { text: string; confidence: number; left: number; top: number; height: number }

/** CTC blank/repeat removal; confidence excludes blanks and duplicate time steps. */
export function decodeCTC(data: Float32Array, classes: number, dictionary: string[]) {
  let previous = -1, score = 0, count = 0, text = ''
  for (let offset = 0; offset < data.length; offset += classes) {
    let index = 0, value = -Infinity
    for (let j = 0; j < classes; j++) if (data[offset + j]! > value) { value = data[offset + j]!; index = j }
    if (index && index !== previous && dictionary[index - 1] !== undefined) {
      text += dictionary[index - 1]; score += value; count++
    }
    previous = index
  }
  return { text: text.trim(), confidence: count ? score / count : 0 }
}

/** Preserve reading order without stripping Chinese single characters or code punctuation. */
export function formatLines(lines: TextLine[]) {
  const rows: TextLine[][] = []
  for (const line of [...lines].sort((a,b) => a.top-b.top)) {
    const row = rows.find(row => Math.abs(row[0]!.top + row[0]!.height / 2 - line.top - line.height / 2) < Math.min(row[0]!.height, line.height) / 2)
    if (row) row.push(line)
    else rows.push([line])
  }
  return rows.map(row=>row.sort((a,b)=>a.left-b.left).map(line=>line.text).join(' ')).join('\n')
}
