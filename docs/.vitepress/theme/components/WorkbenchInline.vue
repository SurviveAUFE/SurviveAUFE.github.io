<script setup lang="ts">
import { withBase } from 'vitepress'
import type { InlineSegment } from '../utils/contributeWorkbench'

defineProps<{
  segments: InlineSegment[]
}>()
</script>

<template>
  <template v-for="(seg, idx) in segments" :key="idx">
    <strong v-if="seg.kind === 'bold'">{{ seg.value }}</strong>
    <code v-else-if="seg.kind === 'code'">{{ seg.value }}</code>
    <a
      v-else-if="seg.kind === 'link'"
      class="wb-pv-link"
      :href="seg.href.startsWith('/') ? withBase(seg.href) : seg.href"
      :target="seg.external ? '_blank' : undefined"
      :rel="seg.external ? 'noopener noreferrer' : undefined"
    >
      {{ seg.text }}
    </a>
    <template v-else>{{ seg.value }}</template>
  </template>
</template>
