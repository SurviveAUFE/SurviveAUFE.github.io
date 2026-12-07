<script setup lang="ts">
import { computed } from 'vue'
import { useData, useRoute, withBase } from 'vitepress'
import contributeConfig from '../../contribute.config'

const { frontmatter, page, site } = useData()
const route = useRoute()

function safeDecode(input: string): string {
  try {
    return decodeURIComponent(input)
  } catch {
    return input
  }
}

const cleanPath = computed(() => {
  let path = safeDecode(route.path || '/')
  const basePrefix = (site.value.base || '/').replace(/\/+$/, '')

  if (basePrefix && path.startsWith(basePrefix)) {
    path = path.slice(basePrefix.length) || '/'
  }

  path = path.replace(/\.(html|md)$/i, '').replace(/\/index$/, '/')
  if (!path.startsWith('/')) {
    path = `/${path}`
  }
  return path
})

const pageTitle = computed(() => {
  const fmTitle = typeof frontmatter.value.title === 'string' ? frontmatter.value.title.trim() : ''
  const docTitle = typeof page.value.title === 'string' ? page.value.title.trim() : ''
  return fmTitle || docTitle || '当前页面'
})

const shouldShow = computed(() => {
  if (frontmatter.value.layout === 'home') return false
  if (cleanPath.value.includes('投稿工作台')) return false
  return true
})

const workbenchUrl = computed(() => {
  const baseUrl = withBase('/前言/投稿工作台')
  return `${baseUrl}?page=${encodeURIComponent(cleanPath.value)}&title=${encodeURIComponent(pageTitle.value)}`
})

const directMailUrl = computed(() => {
  const subject = `[SurviveAUFE投稿] ${pageTitle.value} (${cleanPath.value})`
  const body = [
    `目标页面：${pageTitle.value}（${cleanPath.value}）`,
    '投稿类型：纠错勘误 / 补充校内信息',
    '适用校区：通用 / 龙湖东校区 / 龙湖西校区 / 合肥高等研究院',
    '核实时间：YYYY年春季/秋季实测',
    '署名方式：匿名（或填写你的昵称）',
    '',
    '--- 投稿正文（请在此填写核实后的内容） ---',
    '',
    '',
    '--- 确认声明 ---',
    '我确认以上内容不含他人隐私与未核实谣言，同意按 MIT 协议开源共享。',
  ].join('\n')

  return `mailto:${contributeConfig.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`
})
</script>

<template>
  <aside v-if="shouldShow" class="doc-contribute-bar" aria-label="快捷投稿与纠错">
    <div class="doc-contribute-copy">
      <div class="doc-contribute-heading">
        <span class="doc-contribute-badge">一起完善</span>
        <span class="doc-contribute-title">发现信息过时了，或者有更准的实测补充？</span>
      </div>
      <p class="doc-contribute-note">
        不用懂 Git 也能直接提交，所有投稿都会由维护同学人工核实后再上线。
      </p>
    </div>

    <div class="doc-contribute-actions">
      <a class="doc-contribute-btn is-primary" :href="workbenchUrl">
        纠错 / 补充本页（免 Git）
      </a>
      <a class="doc-contribute-btn is-secondary" :href="directMailUrl">
        发邮件直接投稿
      </a>
    </div>
  </aside>
</template>

<style scoped>
.doc-contribute-bar {
  margin-top: 2.25rem;
  padding: 1.1rem 1.25rem;
  border: 1px solid var(--vp-c-divider);
  border-radius: 12px;
  background-color: var(--vp-c-bg-soft);
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.9rem 1.25rem;
}

.doc-contribute-copy {
  min-width: 0;
  flex: 1 1 280px;
}

.doc-contribute-heading {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.5rem;
}

.doc-contribute-badge {
  display: inline-flex;
  align-items: center;
  padding: 0.12rem 0.5rem;
  border-radius: 999px;
  font-size: 0.75rem;
  font-weight: 600;
  color: var(--vp-c-brand-1);
  background-color: var(--vp-c-brand-soft);
}

.doc-contribute-title {
  font-size: 0.95rem;
  font-weight: 600;
  color: var(--vp-c-text-1);
}

.doc-contribute-note {
  margin: 0.35rem 0 0;
  font-size: 0.84rem;
  line-height: 1.5;
  color: var(--vp-c-text-2);
}

.doc-contribute-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.65rem;
}

.doc-contribute-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 0.5rem 0.95rem;
  border-radius: 8px;
  font-size: 0.875rem;
  font-weight: 600;
  line-height: 1.4;
  text-decoration: none;
  transition: background-color 0.2s ease, border-color 0.2s ease, color 0.2s ease, transform 0.15s ease;
  cursor: pointer;
}

.doc-contribute-btn:focus-visible {
  outline: 2px solid var(--vp-c-brand-2);
  outline-offset: 2px;
}

.doc-contribute-btn.is-primary {
  background-color: var(--vp-c-brand-2);
  border: 1px solid var(--vp-c-brand-2);
  color: #ffffff;
}

.doc-contribute-btn.is-primary:hover {
  background-color: var(--vp-c-brand-1);
  border-color: var(--vp-c-brand-1);
  color: #ffffff;
  transform: translateY(-1px);
}

.dark .doc-contribute-btn.is-primary {
  background-color: #1366B0;
  border-color: var(--vp-c-brand-2);
  color: #ffffff;
}

.dark .doc-contribute-btn.is-primary:hover {
  background-color: #1F79CA;
  border-color: var(--vp-c-brand-1);
  color: #ffffff;
}

.doc-contribute-btn.is-secondary {
  background-color: var(--vp-c-bg);
  border: 1px solid var(--vp-c-border);
  color: var(--vp-c-text-1);
}

.doc-contribute-btn.is-secondary:hover {
  border-color: var(--vp-c-brand-2);
  color: var(--vp-c-brand-1);
}

@media (max-width: 640px) {
  .doc-contribute-bar {
    padding: 1rem;
  }

  .doc-contribute-actions {
    width: 100%;
    flex-direction: column;
    align-items: stretch;
  }

  .doc-contribute-btn {
    width: 100%;
  }
}
</style>
