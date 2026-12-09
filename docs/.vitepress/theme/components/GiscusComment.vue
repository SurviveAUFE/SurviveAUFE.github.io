<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useData, useRoute, withBase } from 'vitepress'
import giscusConfig from '../../giscus.config'

const GISCUS_ORIGIN = 'https://giscus.app'
const MAX_GISCUS_HEIGHT = 20000

const { frontmatter, isDark } = useData()
const route = useRoute()
const containerRef = ref<HTMLElement | null>(null)

const isEnabled = computed(() =>
  Boolean(
    frontmatter.value.comment !== false &&
      frontmatter.value.layout !== 'home' &&
      giscusConfig.enabled &&
      giscusConfig.repo.trim() &&
      giscusConfig.repoId.trim() &&
      giscusConfig.categoryId.trim()
  )
)

const giscusTheme = computed(() => (isDark.value ? 'dark' : 'light'))
const workbenchHref = computed(() => withBase('/前言/投稿工作台'))

let messageListenerAttached = false
let currentSession = ''
let activeIframe: HTMLIFrameElement | null = null
let activeIframeLoadHandler: (() => void) | null = null
let mountObserver: IntersectionObserver | null = null

function hasGiscusCallbackParam(): boolean {
  if (typeof window === 'undefined') return false
  try {
    return new URLSearchParams(window.location.search).has('giscus')
  } catch {
    return false
  }
}

function disconnectObserver() {
  if (mountObserver) {
    mountObserver.disconnect()
    mountObserver = null
  }
}

function getMetaContent(name: string, includeOg = false): string {
  if (typeof document === 'undefined') return ''
  const selector = includeOg
    ? `meta[property='og:${name}'],meta[name='${name}']`
    : `meta[name='${name}']`
  const el = document.querySelector<HTMLMetaElement>(selector)
  return el?.content || ''
}

function readStoredSession(): string {
  try {
    const raw = localStorage.getItem('giscus-session')
    if (!raw) return ''
    const parsed: unknown = JSON.parse(raw)
    if (typeof parsed === 'string') return parsed
    localStorage.removeItem('giscus-session')
  } catch {
    try {
      localStorage.removeItem('giscus-session')
    } catch {
      /* 忽略存储受限场景 */
    }
  }
  return ''
}

function writeStoredSession(session: string) {
  try {
    localStorage.setItem('giscus-session', JSON.stringify(session))
  } catch {
    /* 忽略无痕模式或存储受限 */
  }
}

function clearStoredSession() {
  try {
    localStorage.removeItem('giscus-session')
  } catch {
    /* 忽略存储受限场景 */
  }
}

function resolveSessionAndOrigin(): { origin: string; session: string } {
  const url = new URL(window.location.href)
  const urlSession = url.searchParams.get('giscus') || ''
  let session = ''

  url.searchParams.delete('giscus')
  url.hash = ''
  const origin = url.toString()

  if (urlSession) {
    writeStoredSession(urlSession)
    history.replaceState(undefined, document.title, origin)
    session = urlSession
  } else {
    session = readStoredSession()
  }

  return { origin, session }
}

function buildWidgetUrl(origin: string, session: string): string {
  const params = new URLSearchParams()
  params.set('origin', origin)
  params.set('session', session)
  params.set('theme', giscusTheme.value)
  params.set('reactionsEnabled', giscusConfig.reactionsEnabled ?? '1')
  params.set('emitMetadata', '0')
  params.set('inputPosition', giscusConfig.inputPosition ?? 'top')
  params.set('repo', giscusConfig.repo)
  params.set('repoId', giscusConfig.repoId)
  params.set('category', giscusConfig.category)
  params.set('categoryId', giscusConfig.categoryId)
  // SurviveAUFE/SurviveAUFE.github.io 已有公开 Discussions，保持 strict='0' 以避免孤立既有评论
  params.set('strict', giscusConfig.strict ?? '0')
  params.set('description', getMetaContent('description', true))
  params.set('backLink', getMetaContent('giscus:backlink') || origin)

  switch (giscusConfig.mapping) {
    case 'url':
      params.set('term', origin)
      break
    case 'title':
      params.set('term', document.title)
      break
    case 'og:title':
      params.set('term', getMetaContent('title', true))
      break
    default:
      params.set(
        'term',
        window.location.pathname.length < 2
          ? 'index'
          : window.location.pathname.substring(1).replace(/\.\w+$/, '')
      )
  }

  const langPrefix = giscusConfig.lang ? `/${giscusConfig.lang}` : ''
  return `${GISCUS_ORIGIN}${langPrefix}/widget?${params.toString()}`
}

function updateGiscusTheme(theme: string) {
  if (!isEnabled.value || !containerRef.value) return
  const iframe = containerRef.value.querySelector<HTMLIFrameElement>('iframe.giscus-frame')
  if (!iframe?.contentWindow) return
  iframe.contentWindow.postMessage(
    { giscus: { setConfig: { theme } } },
    GISCUS_ORIGIN
  )
}

function handleGiscusMessage(event: MessageEvent) {
  if (event.origin !== GISCUS_ORIGIN) return
  const iframe =
    containerRef.value?.querySelector<HTMLIFrameElement>('iframe.giscus-frame') ?? activeIframe
  if (!iframe?.contentWindow || event.source !== iframe.contentWindow) return

  const data = event.data
  if (typeof data !== 'object' || !data || !('giscus' in data)) return
  const giscusData = (data as { giscus?: Record<string, unknown> }).giscus
  if (!giscusData || typeof giscusData !== 'object') return

  if (typeof giscusData.resizeHeight === 'number' && Number.isFinite(giscusData.resizeHeight)) {
    const clampedHeight = Math.min(MAX_GISCUS_HEIGHT, Math.max(0, Math.round(giscusData.resizeHeight)))
    iframe.style.height = `${clampedHeight}px`
  }
  if (giscusData.signOut) {
    clearStoredSession()
    currentSession = ''
    const { origin } = resolveSessionAndOrigin()
    iframe.src = buildWidgetUrl(origin, '')
  } else if (typeof giscusData.error === 'string') {
    const err = giscusData.error
    if (
      err.includes('Bad credentials') ||
      err.includes('Invalid state value') ||
      err.includes('State has expired')
    ) {
      if (readStoredSession()) {
        clearStoredSession()
        currentSession = ''
        const { origin } = resolveSessionAndOrigin()
        iframe.src = buildWidgetUrl(origin, '')
      }
    }
  }
}

function attachMessageListener() {
  if (typeof window === 'undefined' || messageListenerAttached) return
  window.addEventListener('message', handleGiscusMessage)
  messageListenerAttached = true
}

function detachMessageListener() {
  if (typeof window === 'undefined' || !messageListenerAttached) return
  window.removeEventListener('message', handleGiscusMessage)
  messageListenerAttached = false
}

function clearContainer() {
  if (activeIframe && activeIframeLoadHandler) {
    activeIframe.removeEventListener('load', activeIframeLoadHandler)
  }
  activeIframe = null
  activeIframeLoadHandler = null
  if (containerRef.value) {
    containerRef.value.replaceChildren()
  }
}

function mountGiscus() {
  if (!containerRef.value || typeof window === 'undefined') return
  const container = containerRef.value
  clearContainer()
  if (!isEnabled.value) {
    detachMessageListener()
    return
  }

  attachMessageListener()
  const { origin, session } = resolveSessionAndOrigin()
  currentSession = session

  const wrapper = document.createElement('div')
  wrapper.className = 'giscus'

  const iframe = document.createElement('iframe')
  iframe.className = 'giscus-frame giscus-frame--loading'
  iframe.title = 'Comments'
  iframe.setAttribute('scrolling', 'no')
  iframe.setAttribute('allow', 'clipboard-write')
  iframe.referrerPolicy = 'strict-origin-when-cross-origin'
  iframe.loading = 'lazy'
  iframe.src = buildWidgetUrl(origin, currentSession)
  iframe.style.opacity = '0'

  const handleIframeLoad = () => {
    iframe.style.removeProperty('opacity')
    iframe.classList.remove('giscus-frame--loading')
    updateGiscusTheme(giscusTheme.value)
  }

  activeIframe = iframe
  activeIframeLoadHandler = handleIframeLoad
  iframe.addEventListener('load', handleIframeLoad)

  wrapper.appendChild(iframe)
  container.appendChild(wrapper)
}

function scheduleGiscusMount() {
  disconnectObserver()
  if (!isEnabled.value || !containerRef.value || typeof window === 'undefined') return

  if (hasGiscusCallbackParam() || typeof IntersectionObserver === 'undefined') {
    mountGiscus()
    return
  }

  const target = containerRef.value
  mountObserver = new IntersectionObserver(
    (entries) => {
      if (!entries.some((entry) => entry.isIntersecting)) return
      disconnectObserver()
      if (isEnabled.value && containerRef.value === target) {
        mountGiscus()
      }
    },
    { rootMargin: '360px 0px' }
  )
  mountObserver.observe(target)
}

onMounted(() => {
  if (isEnabled.value) {
    scheduleGiscusMount()
  }
})

onBeforeUnmount(() => {
  disconnectObserver()
  detachMessageListener()
  clearContainer()
})

watch(
  [() => route.path, isEnabled],
  async ([, enabled]) => {
    disconnectObserver()
    detachMessageListener()
    clearContainer()
    await nextTick()
    if (enabled) {
      scheduleGiscusMount()
    }
  }
)

watch(giscusTheme, (theme) => {
  updateGiscusTheme(theme)
})
</script>

<template>
  <section v-if="isEnabled" class="giscus-comment-wrapper" aria-label="评论区">
    <div class="giscus-comment-header">
      <h2 class="giscus-comment-title">评论与补充 · Giscus</h2>
      <p class="giscus-comment-hint">
        支持使用 GitHub 账号直接留言；没有 GitHub 账号也没关系，前往
        <a :href="workbenchHref">投稿与纠错工作台</a>
        一样可以免 Git 提交。
      </p>
    </div>
    <div ref="containerRef" class="giscus-container" />
  </section>
</template>

<style scoped>
.giscus-comment-wrapper {
  margin-top: 2.5rem;
  padding-top: 1.5rem;
  border-top: 1px solid var(--vp-c-divider);
}

.giscus-comment-header {
  margin-bottom: 1rem;
}

.giscus-comment-title {
  margin: 0 0 0.35rem;
  font-size: 1.1rem;
  font-weight: 600;
  color: var(--vp-c-text-1);
}

.giscus-comment-hint {
  margin: 0;
  font-size: 0.875rem;
  line-height: 1.6;
  color: var(--vp-c-text-2);
}

.giscus-container {
  width: 100%;
  min-height: 150px;
  overflow-x: hidden;
}

.giscus-container :deep(.giscus),
.giscus-container :deep(.giscus-frame) {
  width: 100%;
  min-height: 150px;
}

.giscus-container :deep(.giscus-frame) {
  border: none;
  color-scheme: light dark;
}

.giscus-container :deep(.giscus-frame--loading) {
  opacity: 0;
}

.giscus-comment-hint a {
  color: var(--vp-c-brand-1);
  font-weight: 500;
  text-decoration: underline;
  text-underline-offset: 3px;
}
</style>
