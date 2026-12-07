<script setup lang="ts">
import { computed, nextTick, onMounted, ref } from 'vue'
import contributeConfig from '../../contribute.config'

type SubmissionType = '纠错勘误' | '补充校内信息' | '新增攻略'

interface InlineSegment {
  kind: 'text' | 'bold' | 'code'
  value: string
}

type PreviewBlock =
  | { kind: 'h2' | 'h3' | 'h4'; segments: InlineSegment[] }
  | { kind: 'quote'; lines: InlineSegment[][] }
  | { kind: 'tip'; title: string; lines: InlineSegment[][] }
  | { kind: 'ul' | 'ol'; items: InlineSegment[][] }
  | { kind: 'code'; text: string }
  | { kind: 'hr' }
  | { kind: 'p'; segments: InlineSegment[] }

interface ValidationIssue {
  code: 'phone' | 'idcard' | 'script' | 'short' | 'long'
  level: 'error' | 'warn'
  message: string
}

const MAX_CONTENT_LENGTH = 8000
const MIN_CONTENT_LENGTH = 10
const URL_SAFE_LIMIT = 1800

const submissionType = ref<SubmissionType>('纠错勘误')
const selectedPage = ref<string>(contributeConfig.pages[0]?.path || '/前言/')
const incomingCustomPage = ref<{ path: string; title: string } | null>(null)
const newSection = ref<string>(contributeConfig.sections[0]?.title || '生活篇')
const newTitle = ref<string>('')
const campus = ref<string>(contributeConfig.campuses[0] || '通用')
const verifyTime = ref<string>('')
const nickname = ref<string>('')
const content = ref<string>('')
const confirmed = ref<boolean>(false)

const textareaRef = ref<HTMLTextAreaElement | null>(null)
const typeRadioRefs = ref<(HTMLButtonElement | null)[]>([])
const copySuccess = ref<boolean>(false)
const actionFeedback = ref<{ type: 'info' | 'warn' | 'success'; text: string } | null>(null)

const PHONE_REGEX = /(?<!\d)1[3-9]\d{9}(?!\d)/g
const ID_CARD_REGEX =
  /(?<!\d)[1-9]\d{5}(?:18|19|20)\d{2}(?:0[1-9]|1[0-2])(?:0[1-9]|[12]\d|3[01])\d{3}[\dXx](?!\d)/g
const SCRIPT_REGEX = /<script\b|javascript:|onerror\s*=|onload\s*=/gi

function safeDecode(input: string): string {
  try {
    return decodeURIComponent(input)
  } catch {
    return input
  }
}

function normalizePath(raw: string): string {
  let path = safeDecode(raw.trim())
  if (!path) return ''
  path = path.replace(/\.(html|md)$/i, '').replace(/\/index$/, '/')
  if (!path.startsWith('/')) {
    path = `/${path}`
  }
  return path
}

onMounted(() => {
  if (typeof window === 'undefined') return
  const params = new URLSearchParams(window.location.search)
  const rawPage = params.get('page') || ''
  const rawTitle = (params.get('title') || '').trim()

  if (!rawPage) return

  if (rawPage === '__new__' || rawPage === 'new') {
    selectedPage.value = '__new__'
    submissionType.value = '新增攻略'
    if (rawTitle) {
      newTitle.value = rawTitle
    }
    return
  }

  const normalized = normalizePath(rawPage)
  const matched = contributeConfig.pages.find(
    (item) =>
      item.path === normalized ||
      item.path.replace(/\/$/, '') === normalized.replace(/\/$/, '')
  )

  if (matched) {
    selectedPage.value = matched.path
  } else {
    incomingCustomPage.value = {
      path: normalized,
      title: rawTitle || normalized,
    }
    selectedPage.value = normalized
  }
})

function handleTypeChange(type: SubmissionType) {
  submissionType.value = type
  if (type === '新增攻略') {
    selectedPage.value = '__new__'
  } else if (selectedPage.value === '__new__') {
    selectedPage.value =
      incomingCustomPage.value?.path || contributeConfig.pages[0]?.path || '/前言/'
  }
}

function setTypeRadioRef(el: unknown, index: number) {
  typeRadioRefs.value[index] = el instanceof HTMLButtonElement ? el : null
}

async function handleTypeKeydown(event: KeyboardEvent, index: number) {
  const types = contributeConfig.submissionTypes
  if (types.length === 0) return

  let nextIndex = -1
  if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
    nextIndex = (index + 1) % types.length
  } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
    nextIndex = (index - 1 + types.length) % types.length
  } else if (event.key === 'Home') {
    nextIndex = 0
  } else if (event.key === 'End') {
    nextIndex = types.length - 1
  } else {
    return
  }

  event.preventDefault()
  handleTypeChange(types[nextIndex])
  await nextTick()
  typeRadioRefs.value[nextIndex]?.focus()
}

function handlePageSelectChange() {
  if (selectedPage.value === '__new__') {
    submissionType.value = '新增攻略'
  } else if (submissionType.value === '新增攻略') {
    submissionType.value = '补充校内信息'
  }
}

const targetMeta = computed(() => {
  if (selectedPage.value === '__new__') {
    const cleanNewTitle = newTitle.value.trim()
    return {
      isNew: true,
      path: `新增攻略（建议栏目：${newSection.value}）`,
      title: cleanNewTitle || '待定新增攻略',
    }
  }

  if (incomingCustomPage.value && incomingCustomPage.value.path === selectedPage.value) {
    return {
      isNew: false,
      path: incomingCustomPage.value.path,
      title: incomingCustomPage.value.title,
    }
  }

  const found = contributeConfig.pages.find((p) => p.path === selectedPage.value)
  return {
    isNew: false,
    path: found?.path || selectedPage.value,
    title: found?.title || selectedPage.value,
  }
})

const trimmedContentLength = computed(() => content.value.trim().length)

function maskNumber(value: string): string {
  if (value.length === 11) {
    return `${value.slice(0, 3)}****${value.slice(7)}`
  }
  if (value.length === 18) {
    return `${value.slice(0, 4)}**********${value.slice(14)}`
  }
  return '***'
}

const validationIssues = computed<ValidationIssue[]>(() => {
  const issues: ValidationIssue[] = []
  const combined = [content.value, nickname.value, newTitle.value, verifyTime.value].join('\n')

  const phoneMatches = combined.match(PHONE_REGEX)
  if (phoneMatches && phoneMatches.length > 0) {
    const sample = maskNumber(phoneMatches[0])
    issues.push({
      code: 'phone',
      level: 'error',
      message: `检测到疑似 11 位中国大陆手机号（如 ${sample}）。为保护个人隐私，请删除或打码后再提交。`,
    })
  }

  const idMatches = combined.match(ID_CARD_REGEX)
  if (idMatches && idMatches.length > 0) {
    const sample = maskNumber(idMatches[0])
    issues.push({
      code: 'idcard',
      level: 'error',
      message: `检测到疑似 18 位身份证号（如 ${sample}）。严禁上传证件号码，请立即移除。`,
    })
  }

  const scriptMatches = combined.match(SCRIPT_REGEX)
  if (scriptMatches && scriptMatches.length > 0) {
    issues.push({
      code: 'script',
      level: 'error',
      message: `检测到潜在不安全脚本片段（${scriptMatches[0]}）。请移除后再提交。`,
    })
  }

  if (trimmedContentLength.value < MIN_CONTENT_LENGTH) {
    issues.push({
      code: 'short',
      level: 'warn',
      message: `投稿正文至少需要 ${MIN_CONTENT_LENGTH} 个字（当前 ${trimmedContentLength.value} 字）。`,
    })
  }

  if (content.value.length > MAX_CONTENT_LENGTH) {
    issues.push({
      code: 'long',
      level: 'error',
      message: `投稿正文超出 ${MAX_CONTENT_LENGTH} 字上限（当前 ${content.value.length} 字），请精简或分段投稿。`,
    })
  }

  return issues
})

const hasBlockingSecurityError = computed(() =>
  validationIssues.value.some((item) => item.level === 'error')
)

const canSubmit = computed(
  () => validationIssues.value.length === 0 && confirmed.value
)

const disabledReason = computed(() => {
  if (validationIssues.value.length > 0) {
    return validationIssues.value[0].message
  }
  if (!confirmed.value) {
    return '请先勾选下方「确认不含他人隐私与未核实谣言，同意按 MIT 协议共享」'
  }
  return ''
})

function tokenizeInline(line: string): InlineSegment[] {
  const segments: InlineSegment[] = []
  const tokenRegex = /(\*\*[^*]+\*\*|`[^`]+`)/g
  let lastIndex = 0
  let match: RegExpExecArray | null

  while ((match = tokenRegex.exec(line)) !== null) {
    if (match.index > lastIndex) {
      segments.push({
        kind: 'text',
        value: line.slice(lastIndex, match.index),
      })
    }
    const token = match[0]
    if (token.startsWith('**') && token.endsWith('**')) {
      segments.push({ kind: 'bold', value: token.slice(2, -2) })
    } else if (token.startsWith('`') && token.endsWith('`')) {
      segments.push({ kind: 'code', value: token.slice(1, -1) })
    }
    lastIndex = tokenRegex.lastIndex
  }

  if (lastIndex < line.length) {
    segments.push({ kind: 'text', value: line.slice(lastIndex) })
  }

  return segments.length > 0 ? segments : [{ kind: 'text', value: '' }]
}

const previewBlocks = computed<PreviewBlock[]>(() => {
  const raw = content.value.replace(/\r\n/g, '\n')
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

    if (/^:::\s*tip/i.test(trimmed)) {
      const title = trimmed.replace(/^:::\s*tip\s*/i, '').trim() || '社区提示'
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
      blocks.push({ kind: 'tip', title, lines: innerLines })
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
})

async function insertSnippet(snippet: string) {
  const el = textareaRef.value
  if (!el) {
    content.value = `${content.value}${snippet}`.slice(0, MAX_CONTENT_LENGTH)
    return
  }

  const start = el.selectionStart ?? content.value.length
  const end = el.selectionEnd ?? content.value.length
  const before = content.value.slice(0, start)
  const after = content.value.slice(end)
  const nextValue = `${before}${snippet}${after}`

  if (nextValue.length > MAX_CONTENT_LENGTH) {
    actionFeedback.value = {
      type: 'warn',
      text: `插入后将超过 ${MAX_CONTENT_LENGTH} 字限制，已截断或取消操作。`,
    }
    return
  }

  content.value = nextValue
  const cursorPos = start + snippet.length
  await nextTick()
  el.focus()
  el.setSelectionRange(cursorPos, cursorPos)
}

const displayNickname = computed(() => nickname.value.trim() || '匿名安财同学')
const displayVerifyTime = computed(() => verifyTime.value.trim() || '未注明（建议补充）')

const standardSubmissionText = computed(() => {
  const lines = [
    `【SurviveAUFE 投稿包】`,
    `- 投稿类型：${submissionType.value}`,
    targetMeta.value.isNew
      ? `- 建议栏目：${newSection.value}`
      : `- 目标页面：${targetMeta.value.path}（${targetMeta.value.title}）`,
  ]

  if (targetMeta.value.isNew) {
    lines.push(`- 建议标题：${targetMeta.value.title}`)
  }

  lines.push(
    `- 适用校区：${campus.value}`,
    `- 核实时间：${displayVerifyTime.value}`,
    `- 署名方式：${displayNickname.value}`,
    '',
    '--- 投稿正文 ---',
    content.value.trim(),
    '',
    '--- 开源与安全确认 ---',
    '已确认不含他人隐私与未核实谣言，同意按 MIT 协议开源共享。'
  )

  return lines.join('\n')
})

const emailSubject = computed(() => {
  const targetLabel = targetMeta.value.isNew
    ? `${newSection.value}/${targetMeta.value.title}`
    : `${targetMeta.value.path} (${targetMeta.value.title})`
  return `[SurviveAUFE投稿][${submissionType.value}] ${targetLabel}`
})

const issueTitle = computed(() => {
  if (targetMeta.value.isNew) {
    return `[新增攻略][${newSection.value}] ${targetMeta.value.title}`
  }
  return `[${submissionType.value}] ${targetMeta.value.title} (${targetMeta.value.path})`
})

async function copyText(text: string): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text)
      return true
    } catch {
      // Fallback below
    }
  }

  if (typeof document !== 'undefined') {
    const helper = document.createElement('textarea')
    helper.value = text
    helper.setAttribute('readonly', '')
    helper.style.position = 'fixed'
    helper.style.opacity = '0'
    helper.style.left = '-9999px'
    document.body.appendChild(helper)
    helper.select()
    let copied = false
    try {
      copied = document.execCommand('copy')
    } catch {
      copied = false
    }
    document.body.removeChild(helper)
    return copied
  }

  return false
}

async function handleSendEmail() {
  if (!canSubmit.value) return
  const body = standardSubmissionText.value
  const fullMailto = `mailto:${contributeConfig.email}?subject=${encodeURIComponent(
    emailSubject.value
  )}&body=${encodeURIComponent(body)}`

  if (fullMailto.length > URL_SAFE_LIMIT) {
    const copied = await copyText(body)
    actionFeedback.value = {
      type: copied ? 'warn' : 'info',
      text: copied
        ? '投稿内容较长，已自动为您复制！请在打开的邮件正文里按 Ctrl+V 粘贴后发送'
        : `投稿内容较长，请手动复制正文或点击「一键复制标准投稿包」后发送至 ${contributeConfig.email}`,
    }
    const shortMailto = `mailto:${contributeConfig.email}?subject=${encodeURIComponent(
      emailSubject.value
    )}&body=${encodeURIComponent(
      '投稿内容较长，系统已为您复制到剪贴板，请直接在此处按 Ctrl+V 粘贴后发送。\n'
    )}`
    window.location.href = shortMailto
    return
  }

  actionFeedback.value = {
    type: 'success',
    text: `已唤起邮件客户端，收件人为 ${contributeConfig.email}。若浏览器未自动弹出邮件应用，请点击「一键复制标准投稿包」手动发送。`,
  }
  window.location.href = fullMailto
}

async function handleCopyPackage() {
  if (!canSubmit.value) return
  const ok = await copyText(standardSubmissionText.value)
  if (ok) {
    copySuccess.value = true
    actionFeedback.value = {
      type: 'success',
      text: `已复制标准投稿包！你可以直接粘贴发送到 ${contributeConfig.email}。`,
    }
    window.setTimeout(() => {
      copySuccess.value = false
    }, 3000)
  } else {
    actionFeedback.value = {
      type: 'warn',
      text: `浏览器限制了自动剪贴板写入，请手动全选文本框内容复制后发送至 ${contributeConfig.email}。`,
    }
  }
}

async function handleOpenGithubIssue() {
  if (!canSubmit.value) return
  const template =
    targetMeta.value.isNew || submissionType.value === '新增攻略'
      ? contributeConfig.issueTemplateNew
      : contributeConfig.issueTemplateEdit

  const issueUrl = new URL(`https://github.com/${contributeConfig.repo}/issues/new`)
  const fields = issueUrl.searchParams
  fields.set('template', template)
  const templateUrl = issueUrl.href
  fields.set('title', issueTitle.value)
  fields.set('campus', campus.value)
  fields.set('attribution', displayNickname.value)
  if (targetMeta.value.isNew) {
    fields.set('section', newSection.value)
    fields.set('article_title', targetMeta.value.title)
    if (verifyTime.value.trim()) {
      fields.set('attribution', `${displayNickname.value} · ${verifyTime.value.trim()}`)
    }
  } else {
    fields.set('target_page', targetMeta.value.path)
    fields.set('verified_at', verifyTime.value.trim())
  }
  const metadataUrl = issueUrl.href
  fields.set('content', content.value.trim())

  if (issueUrl.href.length > URL_SAFE_LIMIT) {
    const includeMetadata = metadataUrl.length <= URL_SAFE_LIMIT
    const copy = copyText(includeMetadata ? content.value.trim() : standardSubmissionText.value)
    window.open(includeMetadata ? metadataUrl : templateUrl, '_blank', 'noopener,noreferrer')
    const copied = await copy
    actionFeedback.value = {
      type: copied ? 'warn' : 'info',
      text: copied
        ? '投稿内容较长，已自动为您复制！请在打开的 GitHub 审核单正文中按 Ctrl+V 粘贴后提交'
        : '投稿内容较长，请先点击「一键复制标准投稿包」，再粘贴到打开的 GitHub 审核单中。',
    }
    return
  }

  actionFeedback.value = {
    type: 'success',
    text: '已在新标签页打开预填好的 GitHub 审核单，确认无误后提交即可。',
  }
  window.open(issueUrl.href, '_blank', 'noopener,noreferrer')
}
</script>

<template>
  <section class="wb-root" aria-label="站内免 Git 可视化投稿工作台">
    <div class="wb-grid">
      <!-- 左侧：结构化投稿表单 -->
      <div class="wb-panel wb-editor">
        <div class="wb-panel-header">
          <h2 class="wb-panel-title">1. 填写投稿内容</h2>
          <span class="wb-step-tag">无需懂 Git</span>
        </div>

        <!-- 投稿类型 -->
        <div class="wb-field">
          <span id="wb-type-label" class="wb-label">投稿类型</span>
          <div class="wb-pill-group" role="radiogroup" aria-labelledby="wb-type-label">
            <button
              v-for="(item, idx) in contributeConfig.submissionTypes"
              :key="item"
              :ref="(el) => setTypeRadioRef(el, idx)"
              type="button"
              role="radio"
              :aria-checked="submissionType === item"
              :tabindex="submissionType === item ? 0 : -1"
              class="wb-pill"
              :class="{ 'is-active': submissionType === item }"
              @click="handleTypeChange(item)"
              @keydown="handleTypeKeydown($event, idx)"
            >
              {{ item }}
            </button>
          </div>
        </div>

        <!-- 目标页面 -->
        <div class="wb-field">
          <label class="wb-label" for="wb-target-page">目标页面</label>
          <select
            id="wb-target-page"
            v-model="selectedPage"
            class="wb-control"
            @change="handlePageSelectChange"
          >
            <option
              v-if="incomingCustomPage"
              :value="incomingCustomPage.path"
            >
              当前来源：{{ incomingCustomPage.title }}（{{ incomingCustomPage.path }}）
            </option>
            <optgroup
              v-for="section in contributeConfig.sections"
              :key="section.id"
              :label="section.title"
            >
              <option
                v-for="pg in section.pages"
                :key="pg.path"
                :value="pg.path"
              >
                {{ pg.title }}（{{ pg.path }}）
              </option>
            </optgroup>
            <option value="__new__">✨ 新增一篇攻略（不在现有目录中）</option>
          </select>
        </div>

        <!-- 新增攻略时的栏目与标题 -->
        <div v-if="selectedPage === '__new__'" class="wb-two-cols">
          <div class="wb-field">
            <label class="wb-label" for="wb-new-section">建议所属栏目</label>
            <select id="wb-new-section" v-model="newSection" class="wb-control">
              <option
                v-for="section in contributeConfig.sections"
                :key="section.id"
                :value="section.title"
              >
                {{ section.title }}
              </option>
            </select>
          </div>
          <div class="wb-field">
            <label class="wb-label" for="wb-new-title">建议攻略标题</label>
            <input
              id="wb-new-title"
              v-model="newTitle"
              type="text"
              maxlength="80"
              class="wb-control"
              placeholder="例如：龙湖东区图书馆抢座与自习室实测"
            />
          </div>
        </div>

        <!-- 适用校区 & 核实时间 -->
        <div class="wb-two-cols">
          <div class="wb-field">
            <label class="wb-label" for="wb-campus">适用校区</label>
            <select id="wb-campus" v-model="campus" class="wb-control">
              <option
                v-for="item in contributeConfig.campuses"
                :key="item"
                :value="item"
              >
                {{ item }}
              </option>
            </select>
          </div>

          <div class="wb-field">
            <label class="wb-label" for="wb-verify-time">核实时间</label>
            <input
              id="wb-verify-time"
              v-model="verifyTime"
              type="text"
              maxlength="40"
              class="wb-control"
              placeholder="如：2026年春季实测"
            />
          </div>
        </div>

        <!-- 昵称 -->
        <div class="wb-field">
          <label class="wb-label" for="wb-nickname">昵称（选填，默认匿名）</label>
          <input
            id="wb-nickname"
            v-model="nickname"
            type="text"
            maxlength="40"
            class="wb-control"
            placeholder="留空则署名「匿名安财同学」"
          />
        </div>

        <!-- 内容输入框 + 快捷 Markdown 按钮 -->
        <div class="wb-field">
          <div class="wb-label-row">
            <label class="wb-label" for="wb-content">投稿内容</label>
            <span
              class="wb-counter"
              :class="{ 'is-limit': content.length >= MAX_CONTENT_LENGTH }"
            >
              {{ content.length }} / {{ MAX_CONTENT_LENGTH }}
            </span>
          </div>

          <div class="wb-toolbar" role="toolbar" aria-label="快捷 Markdown 插入">
            <button
              type="button"
              class="wb-tool-btn"
              @click="insertSnippet('\n## 小节标题\n')"
            >
              + 标题
            </button>
            <button
              type="button"
              class="wb-tool-btn"
              @click="insertSnippet('\n- 实测要点：\n- 注意事项：\n')"
            >
              + 列表
            </button>
            <button
              type="button"
              class="wb-tool-btn"
              @click="
                insertSnippet(
                  '\n::: tip 社区征集\n欢迎后续校友继续补充最新变动。\n:::\n'
                )
              "
            >
              + 社区征集提示块
            </button>
          </div>

          <textarea
            id="wb-content"
            ref="textareaRef"
            v-model="content"
            rows="10"
            :maxlength="MAX_CONTENT_LENGTH"
            class="wb-textarea"
            :class="{ 'has-error': hasBlockingSecurityError }"
            placeholder="请写下你亲身核实的信息、需要纠错的原文位置，或新攻略正文（至少 10 字）。&#10;提醒：请勿包含任何人的手机号、微信号、身份证号或未经公开的群号。"
          />
        </div>

        <!-- 实时隐私与安全防呆校验提示 -->
        <div
          v-if="validationIssues.length > 0"
          class="wb-alerts"
          role="alert"
          aria-live="polite"
        >
          <div
            v-for="issue in validationIssues"
            :key="issue.code"
            class="wb-alert"
            :class="issue.level === 'error' ? 'is-error' : 'is-warn'"
          >
            {{ issue.message }}
          </div>
        </div>
        <div v-else class="wb-alert is-ok">
          本地检查通过：未发现手机号、身份证号或异常脚本。
        </div>

        <!-- 强制确认勾选 -->
        <label class="wb-checkbox-row">
          <input v-model="confirmed" type="checkbox" class="wb-checkbox" />
          <span>
            确认不含他人隐私与未核实谣言，同意按 MIT 协议共享
          </span>
        </label>

        <!-- 三种免 Git 导出方式 -->
        <div class="wb-export-box">
          <div class="wb-export-title">选一种顺手的方式发给我们</div>
          <p v-if="!canSubmit" class="wb-disabled-hint">
            当前不可提交：{{ disabledReason }}
          </p>

          <div class="wb-export-actions">
            <button
              type="button"
              class="wb-submit-btn is-primary"
              :disabled="!canSubmit"
              @click="handleSendEmail"
            >
              方式一：一键邮件发送至 {{ contributeConfig.email }}（无需 GitHub）
            </button>

            <button
              type="button"
              class="wb-submit-btn is-secondary"
              :disabled="!canSubmit"
              @click="handleCopyPackage"
            >
              {{ copySuccess ? '已复制' : '方式二：一键复制标准投稿包（无需 GitHub）' }}
            </button>

            <button
              type="button"
              class="wb-submit-btn is-outline"
              :disabled="!canSubmit"
              @click="handleOpenGithubIssue"
            >
              方式三：直达 GitHub 预填审核单（有账号免学 Git）
            </button>
          </div>

          <div
            v-if="actionFeedback"
            class="wb-feedback"
            :class="`is-${actionFeedback.type}`"
            role="status"
          >
            {{ actionFeedback.text }}
          </div>
        </div>
      </div>

      <!-- 右侧/下方：纯受控安全效果预览区（纯文本节点安全渲染） -->
      <div class="wb-panel wb-preview" aria-label="效果预览区">
        <div class="wb-panel-header">
          <h2 class="wb-panel-title">2. 效果预览区</h2>
          <span class="wb-safe-tag">纯文本防注入</span>
        </div>

        <div class="wb-meta-card">
          <div class="wb-meta-item">
            <span class="wb-meta-key">投稿类型</span>
            <span class="wb-meta-val">{{ submissionType }}</span>
          </div>
          <div class="wb-meta-item">
            <span class="wb-meta-key">目标位置</span>
            <span class="wb-meta-val">
              {{
                targetMeta.isNew
                  ? `${newSection} / ${targetMeta.title}`
                  : `${targetMeta.title}（${targetMeta.path}）`
              }}
            </span>
          </div>
          <div class="wb-meta-item">
            <span class="wb-meta-key">适用校区</span>
            <span class="wb-meta-val">{{ campus }}</span>
          </div>
          <div class="wb-meta-item">
            <span class="wb-meta-key">核实时间</span>
            <span class="wb-meta-val">{{ displayVerifyTime }}</span>
          </div>
          <div class="wb-meta-item">
            <span class="wb-meta-key">署名方式</span>
            <span class="wb-meta-val">{{ displayNickname }}</span>
          </div>
        </div>

        <div class="wb-preview-canvas">
          <p v-if="previewBlocks.length === 0" class="wb-preview-empty">
            在左边写下内容，这里会实时显示排版效果。支持二级、三级标题、无序和有序列表、引用块与
            <code>::: tip</code> 社区征集提示块，所有输入都只做纯文本渲染。
          </p>

          <template v-for="(block, idx) in previewBlocks" :key="idx">
            <h2 v-if="block.kind === 'h2'" class="wb-pv-h2">
              <template v-for="(seg, sIdx) in block.segments" :key="sIdx">
                <strong v-if="seg.kind === 'bold'">{{ seg.value }}</strong>
                <code v-else-if="seg.kind === 'code'">{{ seg.value }}</code>
                <template v-else>{{ seg.value }}</template>
              </template>
            </h2>

            <h3 v-else-if="block.kind === 'h3'" class="wb-pv-h3">
              <template v-for="(seg, sIdx) in block.segments" :key="sIdx">
                <strong v-if="seg.kind === 'bold'">{{ seg.value }}</strong>
                <code v-else-if="seg.kind === 'code'">{{ seg.value }}</code>
                <template v-else>{{ seg.value }}</template>
              </template>
            </h3>

            <h4 v-else-if="block.kind === 'h4'" class="wb-pv-h4">
              <template v-for="(seg, sIdx) in block.segments" :key="sIdx">
                <strong v-if="seg.kind === 'bold'">{{ seg.value }}</strong>
                <code v-else-if="seg.kind === 'code'">{{ seg.value }}</code>
                <template v-else>{{ seg.value }}</template>
              </template>
            </h4>

            <div v-else-if="block.kind === 'tip'" class="wb-pv-tip">
              <div class="wb-pv-tip-title">{{ block.title }}</div>
              <p v-for="(lineSegs, lIdx) in block.lines" :key="lIdx" class="wb-pv-p">
                <template v-for="(seg, sIdx) in lineSegs" :key="sIdx">
                  <strong v-if="seg.kind === 'bold'">{{ seg.value }}</strong>
                  <code v-else-if="seg.kind === 'code'">{{ seg.value }}</code>
                  <template v-else>{{ seg.value }}</template>
                </template>
              </p>
            </div>

            <blockquote v-else-if="block.kind === 'quote'" class="wb-pv-quote">
              <p v-for="(lineSegs, lIdx) in block.lines" :key="lIdx" class="wb-pv-p">
                <template v-for="(seg, sIdx) in lineSegs" :key="sIdx">
                  <strong v-if="seg.kind === 'bold'">{{ seg.value }}</strong>
                  <code v-else-if="seg.kind === 'code'">{{ seg.value }}</code>
                  <template v-else>{{ seg.value }}</template>
                </template>
              </p>
            </blockquote>

            <ul v-else-if="block.kind === 'ul'" class="wb-pv-list">
              <li v-for="(itemSegs, lIdx) in block.items" :key="lIdx">
                <template v-for="(seg, sIdx) in itemSegs" :key="sIdx">
                  <strong v-if="seg.kind === 'bold'">{{ seg.value }}</strong>
                  <code v-else-if="seg.kind === 'code'">{{ seg.value }}</code>
                  <template v-else>{{ seg.value }}</template>
                </template>
              </li>
            </ul>

            <ol v-else-if="block.kind === 'ol'" class="wb-pv-list is-ordered">
              <li v-for="(itemSegs, lIdx) in block.items" :key="lIdx">
                <template v-for="(seg, sIdx) in itemSegs" :key="sIdx">
                  <strong v-if="seg.kind === 'bold'">{{ seg.value }}</strong>
                  <code v-else-if="seg.kind === 'code'">{{ seg.value }}</code>
                  <template v-else>{{ seg.value }}</template>
                </template>
              </li>
            </ol>

            <pre v-else-if="block.kind === 'code'" class="wb-pv-pre"><code>{{ block.text }}</code></pre>

            <hr v-else-if="block.kind === 'hr'" class="wb-pv-hr" />

            <p v-else class="wb-pv-p">
              <template v-for="(seg, sIdx) in block.segments" :key="sIdx">
                <strong v-if="seg.kind === 'bold'">{{ seg.value }}</strong>
                <code v-else-if="seg.kind === 'code'">{{ seg.value }}</code>
                <template v-else>{{ seg.value }}</template>
              </template>
            </p>
          </template>
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
.wb-root,
.wb-root * {
  box-sizing: border-box;
}

.wb-root {
  margin: 1.5rem 0 2.5rem;
}

.wb-grid {
  display: grid;
  grid-template-columns: minmax(0, 1.15fr) minmax(0, 0.85fr);
  gap: 1.25rem;
  align-items: start;
}

.wb-panel {
  min-width: 0;
  padding: 1.25rem;
  border: 1px solid var(--vp-c-divider);
  border-radius: 14px;
  background-color: var(--vp-c-bg-soft);
}

.wb-panel-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
  margin-bottom: 1rem;
  padding-bottom: 0.75rem;
  border-bottom: 1px solid var(--vp-c-divider);
}

.wb-panel-title {
  margin: 0 !important;
  padding: 0 !important;
  border: 0 !important;
  font-size: 1.05rem !important;
  font-weight: 700;
  color: var(--vp-c-text-1);
}

.wb-step-tag,
.wb-safe-tag {
  display: inline-flex;
  align-items: center;
  padding: 0.15rem 0.55rem;
  border-radius: 999px;
  font-size: 0.75rem;
  font-weight: 600;
}

.wb-step-tag {
  color: var(--vp-c-brand-1);
  background-color: var(--vp-c-brand-soft);
}

.wb-safe-tag {
  color: var(--vp-c-green-1, #18794e);
  background-color: var(--vp-c-green-soft, rgba(24, 121, 78, 0.14));
}

.wb-field {
  margin-bottom: 0.95rem;
  min-width: 0;
}

.wb-two-cols {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.75rem;
}

.wb-label-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
}

.wb-label {
  display: block;
  margin-bottom: 0.4rem;
  font-size: 0.875rem;
  font-weight: 600;
  color: var(--vp-c-text-1);
}

.wb-counter {
  font-size: 0.78rem;
  color: var(--vp-c-text-2);
  font-variant-numeric: tabular-nums;
}

.wb-counter.is-limit {
  color: var(--vp-c-danger-1, #d93025);
  font-weight: 600;
}

.wb-pill-group {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
}

.wb-pill {
  padding: 0.42rem 0.85rem;
  border-radius: 999px;
  border: 1px solid var(--vp-c-border);
  background-color: var(--vp-c-bg);
  color: var(--vp-c-text-2);
  font-size: 0.85rem;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.18s ease;
}

.wb-pill:hover {
  border-color: var(--vp-c-brand-2);
  color: var(--vp-c-brand-1);
}

.wb-pill.is-active {
  border-color: var(--vp-c-brand-2);
  background-color: var(--vp-c-brand-soft);
  color: var(--vp-c-brand-1);
}

.wb-control,
.wb-textarea {
  width: 100%;
  min-width: 0;
  padding: 0.55rem 0.75rem;
  border: 1px solid var(--vp-c-border);
  border-radius: 8px;
  background-color: var(--vp-c-bg);
  color: var(--vp-c-text-1);
  font-size: 0.9rem;
  line-height: 1.5;
  font-family: inherit;
  transition: border-color 0.18s ease, box-shadow 0.18s ease;
}

.wb-control:focus,
.wb-textarea:focus {
  outline: none;
  border-color: var(--vp-c-brand-2);
  box-shadow: 0 0 0 3px var(--vp-c-brand-soft);
}

.wb-textarea {
  resize: vertical;
  min-height: 210px;
}

.wb-textarea.has-error {
  border-color: var(--vp-c-danger-1, #d93025);
}

.wb-toolbar {
  display: flex;
  flex-wrap: wrap;
  gap: 0.45rem;
  margin-bottom: 0.5rem;
}

.wb-tool-btn {
  padding: 0.28rem 0.65rem;
  border: 1px solid var(--vp-c-border);
  border-radius: 6px;
  background-color: var(--vp-c-bg);
  color: var(--vp-c-text-2);
  font-size: 0.8rem;
  font-weight: 500;
  cursor: pointer;
  transition: border-color 0.15s ease, color 0.15s ease;
}

.wb-tool-btn:hover {
  border-color: var(--vp-c-brand-2);
  color: var(--vp-c-brand-1);
}

.wb-alerts {
  display: flex;
  flex-direction: column;
  gap: 0.45rem;
  margin-bottom: 0.9rem;
}

.wb-pill:focus-visible,
.wb-tool-btn:focus-visible,
.wb-submit-btn:focus-visible {
  outline: 2px solid var(--vp-c-brand-2);
  outline-offset: 2px;
}

.wb-alert {
  padding: 0.6rem 0.8rem;
  border-radius: 8px;
  font-size: 0.84rem;
  line-height: 1.5;
  margin-bottom: 0.2rem;
}

.wb-alert.is-error {
  border: 1px solid var(--vp-c-danger-1, #d93025);
  background-color: var(--vp-c-danger-soft, rgba(217, 48, 37, 0.12));
  color: var(--vp-c-danger-1, #b3261e);
}

.dark .wb-alert.is-error {
  color: #ffb4ab;
}

.wb-alert.is-warn {
  border: 1px solid var(--vp-c-warning-1, #b26a00);
  background-color: var(--vp-c-warning-soft, rgba(212, 136, 42, 0.14));
  color: #7a4700;
}

.dark .wb-alert.is-warn {
  color: #ffd089;
}

.wb-alert.is-ok {
  margin-bottom: 0.9rem;
  border: 1px solid var(--vp-c-green-1, #18794e);
  background-color: var(--vp-c-green-soft, rgba(24, 121, 78, 0.12));
  color: var(--vp-c-green-1, #18794e);
}

.dark .wb-alert.is-ok {
  color: #7ee2b8;
}

.wb-checkbox-row {
  display: flex;
  align-items: flex-start;
  gap: 0.55rem;
  margin-bottom: 1rem;
  padding: 0.65rem 0.8rem;
  border-radius: 8px;
  border: 1px solid var(--vp-c-divider);
  background-color: var(--vp-c-bg);
  font-size: 0.86rem;
  line-height: 1.5;
  color: var(--vp-c-text-1);
  cursor: pointer;
}

.wb-checkbox {
  margin-top: 0.22rem;
  width: 16px;
  height: 16px;
  accent-color: var(--vp-c-brand-2);
  flex-shrink: 0;
}

.wb-export-box {
  padding-top: 0.85rem;
  border-top: 1px solid var(--vp-c-divider);
}

.wb-export-title {
  font-size: 0.9rem;
  font-weight: 700;
  color: var(--vp-c-text-1);
  margin-bottom: 0.35rem;
}

.wb-disabled-hint {
  margin: 0 0 0.65rem;
  font-size: 0.82rem;
  color: var(--vp-c-text-2);
}

.wb-export-actions {
  display: flex;
  flex-direction: column;
  gap: 0.55rem;
}

.wb-submit-btn {
  width: 100%;
  padding: 0.65rem 0.95rem;
  border-radius: 8px;
  font-size: 0.875rem;
  font-weight: 600;
  line-height: 1.45;
  text-align: center;
  cursor: pointer;
  transition: all 0.18s ease;
}

.wb-submit-btn:disabled {
  opacity: 0.48;
  cursor: not-allowed;
  transform: none !important;
}

.wb-submit-btn.is-primary {
  background-color: var(--vp-c-brand-2);
  border: 1px solid var(--vp-c-brand-2);
  color: #ffffff;
}

.wb-submit-btn.is-primary:not(:disabled):hover {
  background-color: var(--vp-c-brand-1);
  border-color: var(--vp-c-brand-1);
  transform: translateY(-1px);
}

.dark .wb-submit-btn.is-primary {
  background-color: #1366B0;
  border-color: var(--vp-c-brand-2);
  color: #ffffff;
}

.dark .wb-submit-btn.is-primary:not(:disabled):hover {
  background-color: #1F79CA;
  border-color: var(--vp-c-brand-1);
}

.wb-submit-btn.is-secondary {
  background-color: var(--vp-c-bg);
  border: 1px solid var(--vp-c-brand-2);
  color: var(--vp-c-brand-1);
}

.wb-submit-btn.is-secondary:not(:disabled):hover {
  background-color: var(--vp-c-brand-soft);
}

.wb-submit-btn.is-outline {
  background-color: var(--vp-c-bg);
  border: 1px solid var(--vp-c-border);
  color: var(--vp-c-text-1);
}

.wb-submit-btn.is-outline:not(:disabled):hover {
  border-color: var(--vp-c-brand-2);
  color: var(--vp-c-brand-1);
}

.wb-feedback {
  margin-top: 0.75rem;
  padding: 0.65rem 0.8rem;
  border-radius: 8px;
  font-size: 0.84rem;
  line-height: 1.5;
}

.wb-feedback.is-success {
  border: 1px solid var(--vp-c-green-1, #18794e);
  background-color: var(--vp-c-green-soft, rgba(24, 121, 78, 0.12));
  color: var(--vp-c-text-1);
}

.wb-feedback.is-warn {
  border: 1px solid var(--vp-c-warning-1, #b26a00);
  background-color: var(--vp-c-warning-soft, rgba(212, 136, 42, 0.14));
  color: var(--vp-c-text-1);
}

.wb-feedback.is-info {
  border: 1px solid var(--vp-c-brand-2);
  background-color: var(--vp-c-brand-soft);
  color: var(--vp-c-text-1);
}

.wb-meta-card {
  display: grid;
  gap: 0.4rem;
  padding: 0.75rem 0.85rem;
  margin-bottom: 0.9rem;
  border-radius: 10px;
  border: 1px solid var(--vp-c-divider);
  background-color: var(--vp-c-bg);
}

.wb-meta-item {
  display: flex;
  gap: 0.5rem;
  font-size: 0.83rem;
  line-height: 1.45;
}

.wb-meta-key {
  flex-shrink: 0;
  color: var(--vp-c-text-2);
  font-weight: 600;
}

.wb-meta-val {
  color: var(--vp-c-text-1);
  word-break: break-word;
}

.wb-preview-canvas {
  min-height: 260px;
  padding: 0.95rem;
  border-radius: 10px;
  border: 1px solid var(--vp-c-divider);
  background-color: var(--vp-c-bg);
  color: var(--vp-c-text-1);
  font-size: 0.92rem;
  line-height: 1.72;
  overflow-wrap: anywhere;
}

.wb-preview-empty {
  margin: 0;
  color: var(--vp-c-text-2);
  font-size: 0.875rem;
}

.wb-pv-h2 {
  margin: 0.9rem 0 0.45rem !important;
  padding-bottom: 0.25rem;
  border-bottom: 1px solid var(--vp-c-divider);
  font-size: 1.12rem !important;
  font-weight: 700;
}

.wb-pv-h2:first-child {
  margin-top: 0 !important;
}

.wb-pv-h3 {
  margin: 0.75rem 0 0.35rem !important;
  font-size: 1rem !important;
  font-weight: 700;
}

.wb-pv-h4 {
  margin: 0.6rem 0 0.3rem !important;
  font-size: 0.94rem !important;
  font-weight: 600;
}

.wb-pv-p {
  margin: 0.4rem 0;
}

.wb-pv-tip {
  margin: 0.65rem 0;
  padding: 0.65rem 0.85rem;
  border-radius: 8px;
  border: 1px solid var(--vp-custom-block-tip-border, var(--vp-c-brand-2));
  background-color: var(--vp-custom-block-tip-bg, var(--vp-c-brand-soft));
}

.wb-pv-tip-title {
  font-weight: 700;
  font-size: 0.86rem;
  color: var(--vp-custom-block-tip-text, var(--vp-c-brand-1));
  margin-bottom: 0.25rem;
}

.wb-pv-quote {
  margin: 0.65rem 0;
  padding: 0.5rem 0.85rem;
  border-left: 3px solid var(--aufe-gold-1, var(--vp-c-brand-2));
  background-color: var(--aufe-gold-soft, var(--vp-c-bg-soft));
  border-radius: 0 6px 6px 0;
}

.wb-pv-list {
  margin: 0.45rem 0;
  padding-left: 1.25rem;
}

.wb-pv-list.is-ordered {
  list-style-type: decimal;
}

.wb-pv-pre {
  margin: 0.6rem 0;
  padding: 0.7rem 0.8rem;
  border-radius: 8px;
  background-color: var(--vp-c-bg-alt);
  border: 1px solid var(--vp-c-divider);
  overflow-x: auto;
  font-size: 0.82rem;
}

.wb-pv-hr {
  margin: 0.8rem 0;
  border: 0;
  border-top: 1px solid var(--vp-c-divider);
}

@media (max-width: 1080px) {
  .wb-grid {
    grid-template-columns: minmax(0, 1fr);
  }
}

@media (max-width: 640px) {
  .wb-panel {
    padding: 0.95rem;
  }

  .wb-two-cols {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
