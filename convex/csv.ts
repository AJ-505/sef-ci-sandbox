export type CsvTable = {
  header: string[]
  rows: string[][]
}

const MAX_ROWS = 5000
const MAX_CELL = 2000

/**
 * Reads a spreadsheet export as plain text. Handles quoted fields, doubled
 * quotes inside them, commas or tabs, and both line endings. The caller gets
 * a header and rows, and decides what the columns mean.
 */
export function parseCsv(input: string): CsvTable {
  const text = input.replace(/^\uFEFF/, '')
  const delimiter = pickDelimiter(text)
  const rows: string[][] = []
  let row: string[] = []
  let cell = ''
  let quoted = false
  let index = 0

  while (index < text.length) {
    const char = text[index]
    if (quoted) {
      if (char === '"') {
        if (text[index + 1] === '"') {
          cell += '"'
          index += 2
          continue
        }
        quoted = false
        index += 1
        continue
      }
      cell += char
      index += 1
      continue
    }
    if (char === '"') {
      quoted = true
      index += 1
      continue
    }
    if (char === delimiter) {
      row.push(cell)
      cell = ''
      index += 1
      continue
    }
    if (char === '\n' || char === '\r') {
      row.push(cell)
      cell = ''
      index += char === '\r' && text[index + 1] === '\n' ? 2 : 1
      if (row.some((value) => value.trim().length > 0)) rows.push(row)
      row = []
      if (rows.length > MAX_ROWS) break
      continue
    }
    cell += char
    index += 1
  }
  if (cell.length > 0 || row.length > 0) {
    row.push(cell)
    if (row.some((value) => value.trim().length > 0)) rows.push(row)
  }

  const [header, ...body] = rows
  return {
    header: (header ?? []).map((value) => value.trim().slice(0, MAX_CELL)),
    rows: body.slice(0, MAX_ROWS).map((line) => line.map((value) => value.trim().slice(0, MAX_CELL))),
  }
}

function pickDelimiter(text: string): string {
  const firstLine = text.split(/\r?\n/, 1)[0] ?? ''
  const commas = (firstLine.match(/,/g) ?? []).length
  const tabs = (firstLine.match(/\t/g) ?? []).length
  return tabs > commas ? '\t' : ','
}

export function columnIndex(header: string[], name: string): number {
  const target = name.trim().toLowerCase()
  return header.findIndex((value) => value.trim().toLowerCase() === target)
}

const PERCENT = /(-?\d+(?:\.\d+)?)\s*%?/

export function readPercent(value: string): number | null {
  const trimmed = value.trim()
  if (!trimmed) return null
  if (/^(absent|no|nil|none)$/i.test(trimmed)) return 0
  if (/^(present|yes|all|full)$/i.test(trimmed)) return 100
  const match = trimmed.match(PERCENT)
  if (!match) return null
  const number = Number(match[1])
  if (!Number.isFinite(number)) return null
  const scaled = trimmed.includes('%') || number > 1 ? number : number * 100
  return Math.max(0, Math.min(100, Math.round(scaled * 10) / 10))
}

export function readCount(value: string): number | null {
  const trimmed = value.trim()
  if (!trimmed) return null
  const number = Number(trimmed)
  return Number.isFinite(number) ? number : null
}

export function normaliseStudentNumber(value: string): string {
  return value.trim().toUpperCase().replace(/\s+/g, '')
}
