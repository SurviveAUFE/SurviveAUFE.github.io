export type SubmissionType = '纠错勘误' | '补充校内信息' | '新增攻略'

export type InlineSegment =
  | { kind: 'text'; value: string }
  | { kind: 'bold'; value: string }
  | { kind: 'code'; value: string }
  | { kind: 'link'; text: string; href: string; external: boolean }

export type CalloutVariant = 'tip' | 'info' | 'warning'

export type PreviewBlock =
  | { kind: 'h2' | 'h3' | 'h4'; segments: InlineSegment[] }
  | { kind: 'quote'; lines: InlineSegment[][] }
  | { kind: 'tip'; variant: CalloutVariant; title: string; lines: InlineSegment[][] }
  | { kind: 'ul' | 'ol'; items: InlineSegment[][] }
  | { kind: 'table'; headers: InlineSegment[][]; rows: InlineSegment[][][] }
  | { kind: 'code'; text: string }
  | { kind: 'hr' }
  | { kind: 'p'; segments: InlineSegment[] }

export type HrefKind = 'external' | 'mailto' | 'internal'

export interface ClassifiedHref {
  kind: HrefKind
  href: string
}

const CONTROL_OR_INVISIBLE_RE = /[\u0000-\u001F\u007F-\u009F\u200B-\u200F\u202A-\u202E\uFEFF]/
const INTERNAL_SPACE_RE = /\s/
const SCHEME_PREFIX_RE = /^[a-zA-Z][a-zA-Z0-9+.-]*:/
const HTTP_SCHEME_RE = /^https?:\/\//i
const MAILTO_ADDRESS_RE = /^[^/?#\s@]+@[^/?#\s@]+\.[^/?#\s@]+$/
const DOC_BASE_URL = 'https://surviveaufe.invalid/section/page'

export function classifyHref(rawHref: string): ClassifiedHref | null {
  if (
    typeof rawHref !== 'string' ||
    CONTROL_OR_INVISIBLE_RE.test(rawHref) ||
    rawHref.includes('\\')
  ) {
    return null
  }
  const trimmed = rawHref.trim()
  if (!trimmed || INTERNAL_SPACE_RE.test(trimmed) || trimmed.startsWith('//')) {
    return null
  }

  if (SCHEME_PREFIX_RE.test(trimmed)) {
    try {
      const parsed = new URL(trimmed)
      if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
        if (!HTTP_SCHEME_RE.test(trimmed) || !parsed.hostname) {
          return null
        }
        return { kind: 'external', href: trimmed }
      }
      if (parsed.protocol === 'mailto:') {
        if (!MAILTO_ADDRESS_RE.test(parsed.pathname)) {
          return null
        }
        return { kind: 'mailto', href: trimmed }
      }
      return null
    } catch {
      return null
    }
  }

  try {
    const resolved = new URL(trimmed, DOC_BASE_URL)
    if (resolved.origin !== 'https://surviveaufe.invalid') {
      return null
    }
    return { kind: 'internal', href: trimmed }
  } catch {
    return null
  }
}

export function isSafeHref(rawHref: string): boolean {
  return classifyHref(rawHref) !== null
}

function pushTextSegment(segments: InlineSegment[], value: string) {
  if (!value) return
  const prev = segments[segments.length - 1]
  if (prev && prev.kind === 'text') {
    prev.value += value
  } else {
    segments.push({ kind: 'text', value })
  }
}

export function tokenizeInline(line: string): InlineSegment[] {
  const segments: InlineSegment[] = []
  const tokenRegex = /(\*\*[^*]+\*\*|`[^`]+`|\[[^\]\n]+\]\([^\s)\n]+\))/g
  let lastIndex = 0
  let match: RegExpExecArray | null

  while ((match = tokenRegex.exec(line)) !== null) {
    if (match.index > lastIndex) {
      pushTextSegment(segments, line.slice(lastIndex, match.index))
    }

    const token = match[0]
    if (token.startsWith('**') && token.endsWith('**')) {
      segments.push({ kind: 'bold', value: token.slice(2, -2) })
    } else if (token.startsWith('`') && token.endsWith('`')) {
      segments.push({ kind: 'code', value: token.slice(1, -1) })
    } else if (token.startsWith('[')) {
      const linkMatch = token.match(/^\[([^\]\n]+)\]\(([^\s)\n]+)\)$/)
      const classified = linkMatch ? classifyHref(linkMatch[2]) : null
      if (linkMatch && classified) {
        segments.push({
          kind: 'link',
          text: linkMatch[1],
          href: classified.href,
          external: classified.kind === 'external',
        })
      } else {
        pushTextSegment(segments, token)
      }
    }

    lastIndex = tokenRegex.lastIndex
  }

  if (lastIndex < line.length) {
    pushTextSegment(segments, line.slice(lastIndex))
  }

  return segments.length > 0 ? segments : [{ kind: 'text', value: '' }]
}

function splitTableRow(line: string): string[] {
  const trimmed = line.trim().replace(/^\|/, '').replace(/\|$/, '')
  return trimmed.split(/(?<!\\)\|/).map((cell) => cell.replace(/\\\|/g, '|').trim())
}

function isTableSeparator(line: string): boolean {
  const trimmed = line.trim()
  if (!trimmed.includes('|') || !trimmed.includes('-')) return false
  const cells = splitTableRow(trimmed)
  return cells.length > 0 && cells.every((cell) => /^:?-{3,}:?$/.test(cell))
}

const DEFAULT_CALLOUT_TITLES: Record<CalloutVariant, string> = {
  tip: '社区提示',
  info: '补充说明',
  warning: '注意事项',
}

export function parsePreviewBlocks(rawText: string): PreviewBlock[] {
  const raw = rawText.replace(/\r\n/g, '\n')
  if (!raw.trim()) return []

  const lines = raw.split('\n')
  const blocks: PreviewBlock[] = []
  let i = 0

  while (i < lines.length) {
    const line = lines[i]
    const trimmed = line.trim()

    if (!trimmed) {
      i += 1
      continue
    }

    if (trimmed.startsWith('```')) {
      const codeLines: string[] = []
      i += 1
      while (i < lines.length && !lines[i].trim().startsWith('```')) {
        codeLines.push(lines[i])
        i += 1
      }
      if (i < lines.length && lines[i].trim().startsWith('```')) {
        i += 1
      }
      blocks.push({ kind: 'code', text: codeLines.join('\n') })
      continue
    }

    const calloutMatch = trimmed.match(/^:::\s*(tip|info|warning)\b(.*)$/i)
    if (calloutMatch) {
      const variant = calloutMatch[1].toLowerCase() as CalloutVariant
      const title = calloutMatch[2].trim() || DEFAULT_CALLOUT_TITLES[variant]
      const innerLines: InlineSegment[][] = []
      i += 1
      while (i < lines.length && lines[i].trim() !== ':::') {
        if (lines[i].trim()) {
          innerLines.push(tokenizeInline(lines[i]))
        }
        i += 1
      }
      if (i < lines.length && lines[i].trim() === ':::') {
        i += 1
      }
      blocks.push({ kind: 'tip', variant, title, lines: innerLines })
      continue
    }

    if (/^(-{3,}|\*{3,})$/.test(trimmed)) {
      blocks.push({ kind: 'hr' })
      i += 1
      continue
    }

    const headingMatch = trimmed.match(/^(#{1,4})\s+(.+)$/)
    if (headingMatch) {
      const level = headingMatch[1].length
      const kind = level <= 2 ? 'h2' : level === 3 ? 'h3' : 'h4'
      blocks.push({ kind, segments: tokenizeInline(headingMatch[2]) })
      i += 1
      continue
    }

    if (trimmed.includes('|') && i + 1 < lines.length && isTableSeparator(lines[i + 1])) {
      const headerCells = splitTableRow(trimmed)
      const headers = headerCells.map((cell) => tokenizeInline(cell))
      const rows: InlineSegment[][][] = []
      i += 2
      while (i < lines.length) {
        const rowLine = lines[i].trim()
        if (!rowLine || !rowLine.includes('|') || rowLine.startsWith('```') || rowLine.startsWith(':::')) {
          break
        }
        const cells = splitTableRow(rowLine)
        const normalized = headers.map((_, colIdx) => tokenizeInline(cells[colIdx] ?? ''))
        rows.push(normalized)
        i += 1
      }
      blocks.push({ kind: 'table', headers, rows })
      continue
    }

    if (trimmed.startsWith('>')) {
      const quoteLines: InlineSegment[][] = []
      while (i < lines.length && lines[i].trim().startsWith('>')) {
        quoteLines.push(tokenizeInline(lines[i].trim().replace(/^>\s?/, '')))
        i += 1
      }
      blocks.push({ kind: 'quote', lines: quoteLines })
      continue
    }

    if (/^[-*]\s+/.test(trimmed)) {
      const items: InlineSegment[][] = []
      while (i < lines.length && /^[-*]\s+/.test(lines[i].trim())) {
        items.push(tokenizeInline(lines[i].trim().replace(/^[-*]\s+/, '')))
        i += 1
      }
      blocks.push({ kind: 'ul', items })
      continue
    }

    if (/^\d+\.\s+/.test(trimmed)) {
      const items: InlineSegment[][] = []
      while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) {
        items.push(tokenizeInline(lines[i].trim().replace(/^\d+\.\s+/, '')))
        i += 1
      }
      blocks.push({ kind: 'ol', items })
      continue
    }

    blocks.push({ kind: 'p', segments: tokenizeInline(line) })
    i += 1
  }

  return blocks
}
