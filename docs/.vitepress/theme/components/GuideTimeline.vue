<script setup lang="ts">
import { computed, ref } from 'vue'
import { withBase } from 'vitepress'
import {
  GUIDE_TIMELINES,
  type TimelineCategory,
} from '../utils/guideDiagrams'

const props = defineProps<{
  id: string
}>()

const spec = computed(() => GUIDE_TIMELINES[props.id])
const activeCategory = ref<TimelineCategory>('全部')

const visibleItems = computed(() => {
  if (!spec.value) return []
  if (activeCategory.value === '全部') return spec.value.items
  return spec.value.items.filter((item) => item.category === activeCategory.value)
})

function safeInternalLink(link?: string): string | undefined {
  if (!link || !link.startsWith('/')) return undefined
  return withBase(link)
}
</script>

<template>
  <section v-if="spec" class="guide-diagram guide-timeline" :aria-label="spec.title">
    <header class="gd-header">
      <div class="gd-title-row">
        <span class="gd-kicker">关键时间轴</span>
        <h3 class="gd-title">{{ spec.title }}</h3>
      </div>
      <p class="gd-subtitle">{{ spec.subtitle }}</p>
      <div class="gd-filters" role="tablist" aria-label="时间节点筛选">
        <button
          v-for="cat in spec.categories"
          :key="cat"
          type="button"
          class="gd-filter-btn"
          :class="{ 'is-active': activeCategory === cat }"
          :aria-pressed="activeCategory === cat"
          @click="activeCategory = cat"
        >
          {{ cat }}
        </button>
      </div>
    </header>

    <ol class="gt-list">
      <li
        v-for="(item, idx) in visibleItems"
        :key="`${item.period}-${idx}`"
        class="gt-item"
      >
        <div class="gt-rail" aria-hidden="true">
          <span class="gt-dot" />
        </div>
        <article class="gt-card">
          <div class="gt-meta">
            <span class="gt-period">{{ item.period }}</span>
            <span class="gt-cat">{{ item.category }}</span>
          </div>
          <h4 class="gt-item-title">{{ item.title }}</h4>
          <p class="gt-action">{{ item.action }}</p>
          <p class="gt-watchout">
            <strong>防踩坑：</strong>{{ item.watchout }}
          </p>
          <a
            v-if="safeInternalLink(item.link)"
            class="gt-link"
            :href="safeInternalLink(item.link)"
          >
            查看对应专题详解 →
          </a>
        </article>
      </li>
    </ol>

    <p class="gd-footnote">{{ spec.footnote }}</p>
  </section>
</template>

<style scoped>
.guide-diagram {
  margin: 1.5rem 0;
  padding: 1.15rem 1.2rem;
  border: 1px solid var(--vp-c-divider);
  border-radius: 12px;
  background-color: var(--vp-c-bg-soft);
}

.gd-title-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.55rem;
}

.gd-kicker {
  display: inline-block;
  padding: 0.14rem 0.52rem;
  border-radius: 999px;
  font-size: 0.75rem;
  font-weight: 600;
  background-color: var(--vp-c-brand-soft);
  color: var(--vp-c-brand-1);
}

.gd-title {
  margin: 0 !important;
  font-size: 1.08rem;
  font-weight: 700;
  color: var(--vp-c-text-1);
  border: 0 !important;
  padding: 0 !important;
}

.gd-subtitle {
  margin: 0.45rem 0 0.85rem;
  font-size: 0.9rem;
  line-height: 1.55;
  color: var(--vp-c-text-2);
}

.gd-filters {
  display: flex;
  flex-wrap: wrap;
  gap: 0.45rem;
  margin-bottom: 1rem;
}

.gd-filter-btn {
  padding: 0.28rem 0.72rem;
  border-radius: 999px;
  border: 1px solid var(--vp-c-divider);
  background-color: var(--vp-c-bg);
  color: var(--vp-c-text-2);
  font-size: 0.82rem;
  font-weight: 500;
  cursor: pointer;
  transition: background-color 0.16s ease, color 0.16s ease, border-color 0.16s ease;
}

.gd-filter-btn:hover {
  border-color: var(--vp-c-brand-2);
  color: var(--vp-c-brand-1);
}

.gd-filter-btn.is-active {
  background-color: var(--vp-c-brand-2);
  border-color: var(--vp-c-brand-2);
  color: #ffffff;
}

:global(.dark) .gd-filter-btn.is-active {
  background-color: #0b4f8a;
  border-color: var(--vp-c-brand-2);
  color: #ffffff;
}

.gt-list {
  list-style: none !important;
  margin: 0 !important;
  padding: 0 !important;
  display: flex;
  flex-direction: column;
  gap: 0.85rem;
}

.gt-item {
  display: grid;
  grid-template-columns: 18px minmax(0, 1fr);
  gap: 0.65rem;
  margin: 0 !important;
}

.gt-rail {
  position: relative;
  display: flex;
  justify-content: center;
}

.gt-rail::before {
  content: '';
  position: absolute;
  top: 0.95rem;
  bottom: -0.9rem;
  width: 2px;
  background-color: var(--vp-c-divider);
}

.gt-item:last-child .gt-rail::before {
  display: none;
}

.gt-dot {
  position: relative;
  z-index: 1;
  margin-top: 0.42rem;
  width: 10px;
  height: 10px;
  border-radius: 999px;
  background-color: var(--vp-c-brand-2);
  box-shadow: 0 0 0 3px var(--vp-c-brand-soft);
}

.gt-card {
  padding: 0.82rem 0.95rem;
  border: 1px solid var(--vp-c-divider);
  border-radius: 10px;
  background-color: var(--vp-c-bg);
}

.gt-meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.4rem;
  margin-bottom: 0.35rem;
}

.gt-period {
  font-size: 0.84rem;
  font-weight: 700;
  color: var(--vp-c-brand-1);
}

.gt-cat {
  font-size: 0.74rem;
  padding: 0.08rem 0.45rem;
  border-radius: 6px;
  background-color: var(--aufe-gold-soft);
  color: var(--aufe-gold-1);
  font-weight: 600;
}

.gt-item-title {
  margin: 0 0 0.32rem !important;
  font-size: 0.97rem;
  font-weight: 700;
  color: var(--vp-c-text-1);
}

.gt-action {
  margin: 0 0 0.35rem;
  font-size: 0.88rem;
  line-height: 1.55;
  color: var(--vp-c-text-1);
}

.gt-watchout {
  margin: 0;
  font-size: 0.83rem;
  line-height: 1.5;
  color: var(--vp-c-text-2);
}

.gt-link {
  display: inline-block;
  margin-top: 0.45rem;
  font-size: 0.82rem;
  font-weight: 600;
  color: var(--vp-c-brand-1);
  text-decoration: none;
}

.gt-link:hover {
  text-decoration: underline;
}

.gd-footnote {
  margin: 0.85rem 0 0;
  font-size: 0.8rem;
  line-height: 1.5;
  color: var(--vp-c-text-2);
}

@media (max-width: 640px) {
  .guide-diagram {
    padding: 0.95rem 0.88rem;
  }

  .gt-card {
    padding: 0.72rem 0.78rem;
  }
}
</style>
