<script setup lang="ts">
import { computed } from 'vue'
import { GUIDE_FLOWS } from '../utils/guideDiagrams'

const props = defineProps<{
  id: string
}>()

const spec = computed(() => GUIDE_FLOWS[props.id])
</script>

<template>
  <section v-if="spec" class="guide-diagram guide-flow" :aria-label="spec.title">
    <header class="gf-header">
      <div class="gf-title-row">
        <span class="gf-kicker">{{ spec.mode === 'steps' ? '逻辑流程图' : '分叉决策图' }}</span>
        <h3 class="gf-title">{{ spec.title }}</h3>
      </div>
      <p class="gf-subtitle">{{ spec.subtitle }}</p>
    </header>

    <!-- 顺序流程模式 -->
    <ol v-if="spec.mode === 'steps' && spec.steps" class="gf-steps">
      <li
        v-for="(step, idx) in spec.steps"
        :key="`${step.badge}-${idx}`"
        class="gf-step-wrap"
      >
        <div class="gf-step-card">
          <div class="gf-step-badge">{{ step.badge }}</div>
          <h4 class="gf-step-title">{{ step.title }}</h4>
          <p class="gf-step-detail">{{ step.detail }}</p>
          <p v-if="step.tip" class="gf-step-tip">要点：{{ step.tip }}</p>
        </div>
        <div
          v-if="idx < spec.steps.length - 1"
          class="gf-connector"
          aria-hidden="true"
        >
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none">
            <path
              d="M12 5v14m0 0-5-5m5 5 5-5"
              stroke="currentColor"
              stroke-width="2"
              stroke-linecap="round"
              stroke-linejoin="round"
            />
          </svg>
        </div>
      </li>
    </ol>

    <!-- 分叉决策模式 -->
    <div v-else-if="spec.mode === 'branch' && spec.branches" class="gf-branch-layout">
      <div v-if="spec.rootTitle" class="gf-root-node">
        <div class="gf-root-title">{{ spec.rootTitle }}</div>
        <p v-if="spec.rootSubtitle" class="gf-root-sub">{{ spec.rootSubtitle }}</p>
      </div>

      <div class="gf-split-arrow" aria-hidden="true">
        <svg viewBox="0 0 240 28" width="240" height="28" fill="none">
          <path d="M120 2v10M40 12h160M40 12v14M120 12v14M200 12v14" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" />
        </svg>
      </div>

      <div class="gf-branch-grid">
        <article
          v-for="(branch, idx) in spec.branches"
          :key="`${branch.badge}-${idx}`"
          class="gf-branch-card"
          :class="`tone-${branch.tone}`"
        >
          <span class="gf-branch-badge">{{ branch.badge }}</span>
          <h4 class="gf-branch-title">{{ branch.title }}</h4>
          <ul class="gf-branch-list">
            <li v-for="(pt, pIdx) in branch.points" :key="pIdx">
              {{ pt }}
            </li>
          </ul>
        </article>
      </div>
    </div>

    <p v-if="spec.summaryNote" class="gf-footnote">{{ spec.summaryNote }}</p>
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

.gf-title-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.55rem;
}

.gf-kicker {
  display: inline-block;
  padding: 0.14rem 0.52rem;
  border-radius: 999px;
  font-size: 0.75rem;
  font-weight: 600;
  background-color: var(--aufe-gold-soft);
  color: var(--aufe-gold-1);
}

.gf-title {
  margin: 0 !important;
  font-size: 1.08rem;
  font-weight: 700;
  color: var(--vp-c-text-1);
  border: 0 !important;
  padding: 0 !important;
}

.gf-subtitle {
  margin: 0.45rem 0 0.95rem;
  font-size: 0.9rem;
  line-height: 1.55;
  color: var(--vp-c-text-2);
}

.gf-steps {
  list-style: none !important;
  margin: 0 !important;
  padding: 0 !important;
  display: flex;
  flex-direction: column;
  align-items: stretch;
}

.gf-step-wrap {
  margin: 0 !important;
  display: flex;
  flex-direction: column;
  align-items: stretch;
}

.gf-step-card {
  padding: 0.85rem 1rem;
  border-radius: 10px;
  border: 1px solid var(--vp-c-divider);
  border-left: 3px solid var(--vp-c-brand-2);
  background-color: var(--vp-c-bg);
}

.gf-step-badge {
  display: inline-block;
  font-size: 0.76rem;
  font-weight: 700;
  color: var(--vp-c-brand-1);
  margin-bottom: 0.25rem;
}

.gf-step-title {
  margin: 0 0 0.3rem !important;
  font-size: 0.96rem;
  font-weight: 700;
  color: var(--vp-c-text-1);
}

.gf-step-detail {
  margin: 0;
  font-size: 0.88rem;
  line-height: 1.55;
  color: var(--vp-c-text-1);
}

.gf-step-tip {
  margin: 0.35rem 0 0;
  font-size: 0.81rem;
  color: var(--vp-c-text-2);
}

.gf-connector {
  display: flex;
  justify-content: center;
  padding: 0.22rem 0;
  color: var(--vp-c-brand-2);
}

.gf-branch-layout {
  display: flex;
  flex-direction: column;
  align-items: stretch;
}

.gf-root-node {
  padding: 0.82rem 1rem;
  border-radius: 10px;
  border: 1px solid var(--vp-c-brand-2);
  background-color: var(--vp-c-bg);
  text-align: center;
}

.gf-root-title {
  font-size: 0.98rem;
  font-weight: 700;
  color: var(--vp-c-brand-1);
}

.gf-root-sub {
  margin: 0.3rem 0 0;
  font-size: 0.85rem;
  line-height: 1.5;
  color: var(--vp-c-text-2);
}

.gf-split-arrow {
  display: flex;
  justify-content: center;
  color: var(--vp-c-divider);
  margin: 0.1rem 0;
}

.gf-branch-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 0.75rem;
}

.gf-branch-card {
  padding: 0.88rem 0.92rem;
  border-radius: 10px;
  border: 1px solid var(--vp-c-divider);
  background-color: var(--vp-c-bg);
}

.gf-branch-card.tone-primary {
  border-top: 3px solid var(--vp-c-brand-2);
}

.gf-branch-card.tone-amber {
  border-top: 3px solid var(--aufe-gold-1);
}

.gf-branch-card.tone-neutral {
  border-top: 3px solid var(--vp-c-text-3);
}

.gf-branch-badge {
  display: inline-block;
  font-size: 0.74rem;
  font-weight: 700;
  padding: 0.1rem 0.45rem;
  border-radius: 6px;
  background-color: var(--vp-c-brand-soft);
  color: var(--vp-c-brand-1);
  margin-bottom: 0.42rem;
}

.tone-amber .gf-branch-badge {
  background-color: var(--aufe-gold-soft);
  color: var(--aufe-gold-1);
}

.tone-neutral .gf-branch-badge {
  background-color: var(--vp-c-bg-soft);
  color: var(--vp-c-text-2);
}

.gf-branch-title {
  margin: 0 0 0.45rem !important;
  font-size: 0.94rem;
  font-weight: 700;
  color: var(--vp-c-text-1);
}

.gf-branch-list {
  margin: 0 !important;
  padding-left: 1.1rem !important;
  font-size: 0.84rem;
  line-height: 1.55;
  color: var(--vp-c-text-2);
}

.gf-branch-list li {
  margin: 0.28rem 0 !important;
}

.gf-footnote {
  margin: 0.85rem 0 0;
  font-size: 0.8rem;
  line-height: 1.5;
  color: var(--vp-c-text-2);
}

@media (max-width: 820px) {
  .gf-branch-grid {
    grid-template-columns: 1fr;
  }

  .gf-split-arrow {
    display: none;
  }

  .gf-root-node {
    margin-bottom: 0.65rem;
  }
}

@media (max-width: 640px) {
  .guide-diagram {
    padding: 0.95rem 0.88rem;
  }

  .gf-step-card,
  .gf-branch-card {
    padding: 0.75rem 0.8rem;
  }
}
</style>
