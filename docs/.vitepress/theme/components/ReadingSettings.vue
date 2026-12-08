<script lang="ts">
import { reactive } from 'vue'

type FontSizeKey = 'sm' | 'md' | 'lg' | 'xl'
type WidthKey = 'standard' | 'wide' | 'full'
type LineHeightKey = 'compact' | 'normal' | 'relaxed'

interface ReadingPrefs {
  fontSize: FontSizeKey
  width: WidthKey
  lineHeight: LineHeightKey
  focus: boolean
}

const STORAGE_KEY = 'survive-aufe-reading-prefs'

const DEFAULT_PREFS: ReadingPrefs = {
  fontSize: 'md',
  width: 'standard',
  lineHeight: 'normal',
  focus: false,
}

const FONT_SIZE_MAP: Record<FontSizeKey, string> = {
  sm: '15px',
  md: '16px',
  lg: '17.5px',
  xl: '19px',
}

const LINE_HEIGHT_MAP: Record<LineHeightKey, string> = {
  compact: '1.62',
  normal: '1.78',
  relaxed: '2.05',
}

const fontOptions: { value: FontSizeKey; label: string }[] = [
  { value: 'sm', label: '小' },
  { value: 'md', label: '标准' },
  { value: 'lg', label: '偏大' },
  { value: 'xl', label: '特大' },
]

const widthOptions: { value: WidthKey; label: string; title: string }[] = [
  { value: 'standard', label: '标准', title: '标准：经典居中栏宽' },
  { value: 'wide', label: '宽敞', title: '宽敞：加宽正文并保留右侧目录' },
  { value: 'full', label: '铺满', title: '铺满：收起右侧目录，正文铺满视口' },
]

const lineHeightOptions: { value: LineHeightKey; label: string }[] = [
  { value: 'compact', label: '紧凑' },
  { value: 'normal', label: '标准' },
  { value: 'relaxed', label: '宽松' },
]

/* 模块级响应式偏好，保证桌面弹窗与移动端抽屉状态实时同步 */
const sharedPrefs = reactive<ReadingPrefs>({ ...DEFAULT_PREFS })
let initialized = false

function applyPrefsToDom(prefs: ReadingPrefs) {
  if (typeof document === 'undefined') return
  const root = document.documentElement
  root.style.setProperty('--aufe-doc-font-size', FONT_SIZE_MAP[prefs.fontSize] || '16px')
  root.style.setProperty('--aufe-doc-line-height', LINE_HEIGHT_MAP[prefs.lineHeight] || '1.78')
  if (prefs.width === 'standard') {
    root.removeAttribute('data-aufe-width')
  } else {
    root.setAttribute('data-aufe-width', prefs.width)
  }
  if (prefs.focus) {
    root.setAttribute('data-aufe-focus', 'true')
  } else {
    root.removeAttribute('data-aufe-focus')
  }
}

function persistPrefs(prefs: ReadingPrefs) {
  if (typeof localStorage === 'undefined') return
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs))
  } catch {
    /* 忽略无痕模式或存储受限 */
  }
}

function initPrefsOnce() {
  if (initialized || typeof window === 'undefined') return
  initialized = true
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<ReadingPrefs>
      if (parsed.fontSize && Object.prototype.hasOwnProperty.call(FONT_SIZE_MAP, parsed.fontSize)) {
        sharedPrefs.fontSize = parsed.fontSize
      }
      if (parsed.width === 'standard' || parsed.width === 'wide' || parsed.width === 'full') {
        sharedPrefs.width = parsed.width
      }
      if (parsed.lineHeight && Object.prototype.hasOwnProperty.call(LINE_HEIGHT_MAP, parsed.lineHeight)) {
        sharedPrefs.lineHeight = parsed.lineHeight
      }
      if (typeof parsed.focus === 'boolean') {
        sharedPrefs.focus = parsed.focus
      }
    }
  } catch {
    /* 解析失败时保持默认 */
  }
  applyPrefsToDom(sharedPrefs)
}

function updatePref<K extends keyof ReadingPrefs>(key: K, value: ReadingPrefs[K]) {
  sharedPrefs[key] = value
  applyPrefsToDom(sharedPrefs)
  persistPrefs(sharedPrefs)
}

function resetPrefs() {
  sharedPrefs.fontSize = DEFAULT_PREFS.fontSize
  sharedPrefs.width = DEFAULT_PREFS.width
  sharedPrefs.lineHeight = DEFAULT_PREFS.lineHeight
  sharedPrefs.focus = DEFAULT_PREFS.focus
  applyPrefsToDom(sharedPrefs)
  persistPrefs(sharedPrefs)
}
</script>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { useData } from 'vitepress'

const props = withDefaults(
  defineProps<{
    inline?: boolean
  }>(),
  { inline: false },
)

const canAdjustWidth = ref(true)
const canFocusMode = ref(true)
let widthMql: MediaQueryList | null = null
let focusMql: MediaQueryList | null = null

function syncViewportCapabilities() {
  if (widthMql) canAdjustWidth.value = widthMql.matches
  if (focusMql) canFocusMode.value = focusMql.matches
}

const { frontmatter } = useData()
const isHomePage = computed(() => frontmatter.value?.layout === 'home')
const isDefault = computed(
  () =>
    sharedPrefs.fontSize === DEFAULT_PREFS.fontSize &&
    sharedPrefs.lineHeight === DEFAULT_PREFS.lineHeight &&
    (!canAdjustWidth.value || sharedPrefs.width === DEFAULT_PREFS.width) &&
    (!canFocusMode.value || sharedPrefs.focus === DEFAULT_PREFS.focus),
)

const isOpen = ref(false)
const wrapperRef = ref<HTMLElement | null>(null)
const triggerRef = ref<HTMLButtonElement | null>(null)

function handleDocClick(e: MouseEvent) {
  if (!isOpen.value || !wrapperRef.value) return
  if (e.target instanceof Node && !wrapperRef.value.contains(e.target)) {
    isOpen.value = false
  }
}

function handleKeydown(e: KeyboardEvent) {
  if (e.key === 'Escape' && isOpen.value) {
    isOpen.value = false
    triggerRef.value?.focus()
  }
}

onMounted(() => {
  initPrefsOnce()
  if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
    widthMql = window.matchMedia('(min-width: 768px)')
    focusMql = window.matchMedia('(min-width: 960px)')
    syncViewportCapabilities()
    widthMql.addEventListener('change', syncViewportCapabilities)
    focusMql.addEventListener('change', syncViewportCapabilities)
  }
  if (!props.inline) {
    document.addEventListener('click', handleDocClick)
    document.addEventListener('keydown', handleKeydown)
  }
})

onBeforeUnmount(() => {
  if (widthMql) {
    widthMql.removeEventListener('change', syncViewportCapabilities)
  }
  if (focusMql) {
    focusMql.removeEventListener('change', syncViewportCapabilities)
  }
  if (!props.inline && typeof document !== 'undefined') {
    document.removeEventListener('click', handleDocClick)
    document.removeEventListener('keydown', handleKeydown)
  }
})
</script>

<template>
  <div v-if="!inline" ref="wrapperRef" class="aufe-reading">
    <button
      ref="triggerRef"
      type="button"
      class="aufe-reading__trigger"
      title="阅读设置"
      aria-label="阅读设置"
      :aria-expanded="isOpen"
      @click.stop="isOpen = !isOpen"
    >
      <svg
        class="aufe-reading__icon"
        xmlns="http://www.w3.org/2000/svg"
        width="15"
        height="15"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
      >
        <path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z" />
        <path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z" />
      </svg>
      <span class="aufe-reading__trigger-text">阅读</span>
    </button>

    <div v-if="isOpen" class="aufe-reading__panel" role="dialog" aria-label="阅读设置面板">
      <div class="aufe-reading__header">
        <span class="aufe-reading__title">阅读设置</span>
        <button
          type="button"
          class="aufe-reading__reset"
          :disabled="isDefault"
          @click="resetPrefs"
        >
          恢复默认
        </button>
      </div>

      <p v-if="isHomePage" class="aufe-reading__hint">
        当前为首页，设置将在阅读正文页时自动生效。
      </p>

      <div class="aufe-reading__group">
        <div class="aufe-reading__label">字号大小</div>
        <div class="aufe-reading__seg aufe-reading__seg--4">
          <button
            v-for="opt in fontOptions"
            :key="opt.value"
            type="button"
            class="aufe-reading__btn"
            :class="{ 'is-active': sharedPrefs.fontSize === opt.value }"
            :aria-pressed="sharedPrefs.fontSize === opt.value"
            @click="updatePref('fontSize', opt.value)"
          >
            {{ opt.label }}
          </button>
        </div>
      </div>

      <div v-if="canAdjustWidth" class="aufe-reading__group">
        <div class="aufe-reading__label">正文宽度</div>
        <div class="aufe-reading__seg aufe-reading__seg--3">
          <button
            v-for="opt in widthOptions"
            :key="opt.value"
            type="button"
            class="aufe-reading__btn"
            :class="{ 'is-active': sharedPrefs.width === opt.value }"
            :aria-pressed="sharedPrefs.width === opt.value"
            :title="opt.title"
            @click="updatePref('width', opt.value)"
          >
            {{ opt.label }}
          </button>
        </div>
      </div>

      <div class="aufe-reading__group">
        <div class="aufe-reading__label">行距舒适度</div>
        <div class="aufe-reading__seg aufe-reading__seg--3">
          <button
            v-for="opt in lineHeightOptions"
            :key="opt.value"
            type="button"
            class="aufe-reading__btn"
            :class="{ 'is-active': sharedPrefs.lineHeight === opt.value }"
            :aria-pressed="sharedPrefs.lineHeight === opt.value"
            @click="updatePref('lineHeight', opt.value)"
          >
            {{ opt.label }}
          </button>
        </div>
      </div>

      <div v-if="canFocusMode" class="aufe-reading__group aufe-reading__group--last">
        <div class="aufe-reading__label">专注阅读模式</div>
        <div class="aufe-reading__seg aufe-reading__seg--2">
          <button
            type="button"
            class="aufe-reading__btn"
            :class="{ 'is-active': !sharedPrefs.focus }"
            :aria-pressed="!sharedPrefs.focus"
            @click="updatePref('focus', false)"
          >
            常规双栏
          </button>
          <button
            type="button"
            class="aufe-reading__btn"
            :class="{ 'is-active': sharedPrefs.focus }"
            :aria-pressed="sharedPrefs.focus"
            @click="updatePref('focus', true)"
          >
            隐藏边栏
          </button>
        </div>
      </div>
    </div>
  </div>

  <div v-else class="aufe-reading-inline">
    <div class="aufe-reading__header">
      <span class="aufe-reading__title">阅读设置</span>
      <button
        type="button"
        class="aufe-reading__reset"
        :disabled="isDefault"
        @click="resetPrefs"
      >
        恢复默认
      </button>
    </div>

    <div class="aufe-reading__group">
      <div class="aufe-reading__label">字号大小</div>
      <div class="aufe-reading__seg aufe-reading__seg--4">
        <button
          v-for="opt in fontOptions"
          :key="opt.value"
          type="button"
          class="aufe-reading__btn"
          :class="{ 'is-active': sharedPrefs.fontSize === opt.value }"
          :aria-pressed="sharedPrefs.fontSize === opt.value"
          @click="updatePref('fontSize', opt.value)"
        >
          {{ opt.label }}
        </button>
      </div>
    </div>

    <div class="aufe-reading__group aufe-reading__group--last">
      <div class="aufe-reading__label">行距舒适度</div>
      <div class="aufe-reading__seg aufe-reading__seg--3">
        <button
          v-for="opt in lineHeightOptions"
          :key="opt.value"
          type="button"
          class="aufe-reading__btn"
          :class="{ 'is-active': sharedPrefs.lineHeight === opt.value }"
          :aria-pressed="sharedPrefs.lineHeight === opt.value"
          @click="updatePref('lineHeight', opt.value)"
        >
          {{ opt.label }}
        </button>
      </div>
    </div>
  </div>
</template>

<style>
.aufe-reading {
  position: relative;
  display: inline-flex;
  align-items: center;
  flex-shrink: 0;
  margin-left: 6px;
}

.aufe-reading__trigger {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  height: 32px;
  padding: 0 10px;
  border-radius: 999px;
  border: 1px solid var(--vp-c-divider);
  background-color: var(--vp-c-bg-soft);
  color: var(--vp-c-text-1);
  font-size: 12.5px;
  font-weight: 600;
  line-height: 1;
  white-space: nowrap;
  cursor: pointer;
  transition: border-color 0.2s ease, background-color 0.2s ease, color 0.2s ease;
}

.aufe-reading__trigger:hover,
.aufe-reading__trigger[aria-expanded='true'] {
  border-color: var(--vp-c-brand-2);
  color: var(--vp-c-brand-1);
  background-color: var(--vp-c-brand-soft);
}

.aufe-reading__icon {
  flex-shrink: 0;
}

.aufe-reading__panel {
  position: absolute;
  top: calc(100% + 10px);
  right: 0;
  z-index: 60;
  width: 272px;
  max-width: calc(100vw - 24px);
  padding: 14px;
  border-radius: 12px;
  border: 1px solid var(--vp-c-divider);
  background-color: var(--vp-c-bg-elv, #ffffff);
  box-shadow: 0 14px 36px rgba(11, 79, 138, 0.14);
}

.dark .aufe-reading__panel {
  background-color: #161b24;
  border-color: rgba(126, 192, 255, 0.22);
  box-shadow: 0 16px 40px rgba(0, 0, 0, 0.55);
}

.aufe-reading-inline {
  margin-top: 16px;
  padding: 14px;
  border-radius: 10px;
  border: 1px solid var(--vp-c-divider);
  background-color: var(--vp-c-bg-soft);
}

.aufe-reading__header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 12px;
}

.aufe-reading__title {
  font-size: 13.5px;
  font-weight: 700;
  color: var(--vp-c-text-1);
}

.aufe-reading__reset {
  padding: 3px 8px;
  border-radius: 6px;
  border: 1px solid var(--vp-c-divider);
  background: transparent;
  color: var(--vp-c-text-2);
  font-size: 11.5px;
  cursor: pointer;
  transition: color 0.15s ease, border-color 0.15s ease;
}

.aufe-reading__reset:not(:disabled):hover {
  color: var(--vp-c-brand-1);
  border-color: var(--vp-c-brand-2);
}

.aufe-reading__reset:disabled {
  opacity: 0.45;
  cursor: default;
}

.aufe-reading__hint {
  margin: 0 0 10px;
  padding: 6px 8px;
  border-radius: 6px;
  background-color: var(--vp-c-brand-soft);
  color: var(--vp-c-brand-1);
  font-size: 11.5px;
  line-height: 1.45;
}

.aufe-reading__group {
  margin-bottom: 11px;
}

.aufe-reading__group:last-child,
.aufe-reading__group--last {
  margin-bottom: 0;
}

.aufe-reading__label {
  margin-bottom: 6px;
  font-size: 12px;
  font-weight: 600;
  color: var(--vp-c-text-2);
}

.aufe-reading__seg {
  display: grid;
  gap: 4px;
  padding: 3px;
  border-radius: 8px;
  background-color: var(--vp-c-default-soft, rgba(142, 150, 170, 0.14));
}

.dark .aufe-reading__seg {
  background-color: #0e1218;
}

.aufe-reading__seg--4 {
  grid-template-columns: repeat(4, 1fr);
}

.aufe-reading__seg--3 {
  grid-template-columns: repeat(3, 1fr);
}

.aufe-reading__seg--2 {
  grid-template-columns: repeat(2, 1fr);
}

.aufe-reading__btn {
  height: 28px;
  padding: 0 6px;
  border: none;
  border-radius: 6px;
  background: transparent;
  color: var(--vp-c-text-2);
  font-size: 12px;
  font-weight: 500;
  cursor: pointer;
  transition: background-color 0.15s ease, color 0.15s ease, box-shadow 0.15s ease;
}

.aufe-reading__btn:hover {
  color: var(--vp-c-text-1);
}

.aufe-reading__btn.is-active {
  background-color: #0b4f8a;
  color: #ffffff;
  font-weight: 600;
  box-shadow: 0 1px 4px rgba(11, 79, 138, 0.28);
}

.dark .aufe-reading__btn.is-active {
  background-color: #2a82d0;
  color: #ffffff;
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.45);
}

.aufe-reading__trigger:focus-visible,
.aufe-reading__reset:focus-visible,
.aufe-reading__btn:focus-visible {
  outline: 2px solid var(--vp-c-brand-2);
  outline-offset: 2px;
}

@media (max-width: 1023px) {
  .aufe-reading__trigger {
    width: 32px;
    padding: 0;
  }

  .aufe-reading__trigger-text {
    display: none;
  }
}

@media (max-width: 767px) {
  .aufe-reading__trigger {
    width: 32px;
    padding: 0;
  }

  .aufe-reading__trigger-text {
    display: none;
  }
}

@media (max-width: 420px) {
  .aufe-reading {
    margin-left: 3px;
  }

  .aufe-reading__trigger {
    width: 28px;
    height: 28px;
  }

  .aufe-reading__panel {
    width: 248px;
  }
}
</style>
