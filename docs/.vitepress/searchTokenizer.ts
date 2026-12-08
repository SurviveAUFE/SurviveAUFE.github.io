const CJK_RUN_RE = /[\u4e00-\u9fff]+/g
const ASCII_TOKEN_RE = /[a-z0-9]+(?:[+#._-][a-z0-9]+)*/g

const CJK_STOPWORDS = new Set([
  '的', '了', '吗', '呢', '啊', '吧', '呀', '嘛', '么', '在', '是', '有',
  '和', '与', '或', '也', '都', '就', '很', '把', '被', '给', '让', '这',
  '那', '我', '你', '他', '她', '它', '们', '个', '一', '不', '要', '会',
  '能', '可', '以', '到', '去', '来', '从', '对', '于', '中', '上', '下',
  '里', '等', '按', '为', '如', '若', '但', '而', '并', '且', '很', '更',
])

const QUERY_FILLER_RE =
  /(?:安徽财经大学|安财|请问一下|请问|我想问|有没有|是不是|要不要|需不需要|能不能|可不可以|需要|必须|应该|怎么|如何|怎样|什么|哪些|哪里|去哪|在哪|吗|呢|啊|呀|吧|嘛|么|的|了|？|\?)/g

let segmenterInstance: Intl.Segmenter | null | undefined

function getZhSegmenter(): Intl.Segmenter | null {
  if (segmenterInstance !== undefined) return segmenterInstance
  if (typeof Intl !== 'undefined' && typeof Intl.Segmenter === 'function') {
    try {
      segmenterInstance = new Intl.Segmenter('zh-CN', { granularity: 'word' })
    } catch {
      segmenterInstance = null
    }
  } else {
    segmenterInstance = null
  }
  return segmenterInstance
}

function collectTokens(raw: string, isQuery: boolean): string[] {
  const lower = raw.toLowerCase()
  const tokens: string[] = []
  const seen = isQuery ? new Set<string>() : null

  const pushToken = (tok: string) => {
    if (!tok) return
    if (seen) {
      if (seen.has(tok)) return
      seen.add(tok)
    }
    tokens.push(tok)
  }

  for (const match of lower.matchAll(ASCII_TOKEN_RE)) {
    const word = match[0]
    pushToken(word)
    if (/[-._/+]/.test(word)) {
      for (const part of word.split(/[-._/+]+/)) {
        if (part && part !== word) pushToken(part)
      }
    }
  }

  const segmenter = getZhSegmenter()
  for (const match of lower.matchAll(CJK_RUN_RE)) {
    const run = match[0]
    if (run.length === 1) {
      if (!CJK_STOPWORDS.has(run)) {
        pushToken(run)
      }
      continue
    }

    if (segmenter) {
      let prevSingle = ''
      for (const seg of segmenter.segment(run)) {
        const w = seg.segment
        if (!seg.isWordLike) {
          prevSingle = ''
          continue
        }
        if (w.length === 1) {
          if (CJK_STOPWORDS.has(w)) {
            prevSingle = ''
            continue
          }
          if (prevSingle) {
            pushToken(prevSingle + w)
          }
          prevSingle = w
          continue
        }

        prevSingle = ''
        if (!CJK_STOPWORDS.has(w)) {
          pushToken(w)
        }
        if (w.length >= 3) {
          for (let i = 0; i < w.length - 1; i++) {
            pushToken(w.slice(i, i + 2))
          }
        }
      }
      // Cross-boundary bigrams on short queries so concatenated abbreviations (e.g. 三创四史) stay searchable
      if (isQuery && run.length >= 2 && run.length <= 16) {
        for (let i = 0; i < run.length - 1; i++) {
          const bg = run.slice(i, i + 2)
          if (!CJK_STOPWORDS.has(bg[0]) && !CJK_STOPWORDS.has(bg[1])) {
            pushToken(bg)
          }
        }
      }
    } else {
      for (let i = 0; i < run.length - 1; i++) {
        const bg = run.slice(i, i + 2)
        if (!CJK_STOPWORDS.has(bg[0]) && !CJK_STOPWORDS.has(bg[1])) {
          pushToken(bg)
        }
      }
    }
  }

  return tokens
}

export function tokenizeDocument(text: string): string[] {
  return collectTokens(text, false)
}

export function tokenizeQuery(query: string): string[] {
  const stripped = query.replace(QUERY_FILLER_RE, ' ').trim()
  const hasMeaningfulContent = /[\u4e00-\u9fffa-zA-Z0-9]{2,}/.test(stripped)
  const target = hasMeaningfulContent ? stripped : query
  const tokens = collectTokens(target, true)
  return tokens.length > 0 ? tokens : collectTokens(query, true)
}

export const localSearchMiniConfig = {
  options: {
    tokenize: tokenizeDocument,
  },
  searchOptions: {
    fuzzy: 0.2,
    prefix: true,
    combineWith: 'OR' as const,
    boost: { title: 6, titles: 3, text: 1 },
    tokenize: tokenizeQuery,
  },
}
