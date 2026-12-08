<script setup lang="ts">
import { inject, onMounted, ref, watchPostEffect } from 'vue'
import { useData } from 'vitepress'

const { isDark, theme } = useData()

const toggleAppearance = inject<(() => void) | undefined>('toggle-appearance', undefined)

const buttonTitle = ref('切换明暗主题')
const ariaPressed = ref<boolean | undefined>(undefined)

onMounted(() => {
  watchPostEffect(() => {
    buttonTitle.value = isDark.value
      ? theme.value.lightModeSwitchTitle || '切换到浅色模式'
      : theme.value.darkModeSwitchTitle || '切换到深色模式'
    ariaPressed.value = isDark.value
  })
})

function handleToggle() {
  if (toggleAppearance) {
    toggleAppearance()
    return
  }

  const nextDark = !isDark.value
  isDark.value = nextDark
  if (typeof document !== 'undefined') {
    document.documentElement.classList.toggle('dark', nextDark)
  }
  if (typeof localStorage !== 'undefined') {
    try {
      localStorage.setItem('vitepress-theme-appearance', nextDark ? 'dark' : 'light')
    } catch {
      /* 忽略无痕模式或存储受限 */
    }
  }
}
</script>

<template>
  <button
    type="button"
    class="aufe-theme-toggle"
    :title="buttonTitle"
    :aria-label="buttonTitle"
    :aria-pressed="ariaPressed"
    @click="handleToggle"
  >
    <span class="aufe-theme-toggle__icon" aria-hidden="true">
      <svg
        class="aufe-theme-toggle__svg aufe-theme-toggle__svg--sun"
        xmlns="http://www.w3.org/2000/svg"
        width="15"
        height="15"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2.1"
        stroke-linecap="round"
        stroke-linejoin="round"
      >
        <circle cx="12" cy="12" r="4" />
        <path d="M12 2v2" />
        <path d="M12 20v2" />
        <path d="m4.93 4.93 1.41 1.41" />
        <path d="m17.66 17.66 1.41 1.41" />
        <path d="M2 12h2" />
        <path d="M20 12h2" />
        <path d="m6.34 17.66-1.41 1.41" />
        <path d="m19.07 4.93-1.41 1.41" />
      </svg>
      <svg
        class="aufe-theme-toggle__svg aufe-theme-toggle__svg--moon"
        xmlns="http://www.w3.org/2000/svg"
        width="15"
        height="15"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2.1"
        stroke-linecap="round"
        stroke-linejoin="round"
      >
        <path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" />
      </svg>
    </span>
    <span class="aufe-theme-toggle__text aufe-theme-toggle__text--light">浅色</span>
    <span class="aufe-theme-toggle__text aufe-theme-toggle__text--dark">深色</span>
  </button>
</template>

<style>
.aufe-theme-toggle {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  flex-shrink: 0;
  height: 32px;
  padding: 0 10px;
  margin-left: 8px;
  border-radius: 999px;
  border: 1.5px solid #0B4F8A;
  background-color: #EEF5FC;
  color: #0B4F8A;
  font-size: 12.5px;
  font-weight: 600;
  line-height: 1;
  white-space: nowrap;
  cursor: pointer;
  transition: background-color 0.2s ease, border-color 0.2s ease, color 0.2s ease, box-shadow 0.2s ease, transform 0.15s ease;
}

.aufe-theme-toggle:hover {
  background-color: #0B4F8A;
  border-color: #0B4F8A;
  color: #FFFFFF;
  box-shadow: 0 2px 8px rgba(11, 79, 138, 0.22);
}

.aufe-theme-toggle:focus-visible {
  outline: 2px solid var(--vp-c-brand-2);
  outline-offset: 2px;
}

.aufe-theme-toggle:active {
  transform: scale(0.97);
}

.dark .aufe-theme-toggle {
  border-color: #7EC0FF;
  background-color: rgba(20, 48, 82, 0.92);
  color: #E6F2FF;
  box-shadow: 0 0 0 1px rgba(126, 192, 255, 0.2);
}

.dark .aufe-theme-toggle:hover {
  background-color: #2A82D0;
  border-color: #9CD0FF;
  color: #FFFFFF;
  box-shadow: 0 2px 10px rgba(90, 169, 244, 0.35);
}

.aufe-theme-toggle__icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.aufe-theme-toggle__svg--moon,
.aufe-theme-toggle__text--dark {
  display: none;
}

.dark .aufe-theme-toggle__svg--sun,
.dark .aufe-theme-toggle__text--light {
  display: none;
}

.dark .aufe-theme-toggle__svg--moon,
.dark .aufe-theme-toggle__text--dark {
  display: inline-flex;
}

.aufe-theme-toggle__text {
  letter-spacing: 0.02em;
}

@media (min-width: 768px) and (max-width: 1023px) {
  .aufe-theme-toggle {
    width: 32px;
    padding: 0;
    margin-left: 4px;
  }

  .aufe-theme-toggle__text {
    display: none !important;
  }
}

@media (max-width: 420px) {
  .aufe-theme-toggle {
    height: 28px;
    padding: 0 7px;
    margin-left: 2px;
    font-size: 11.5px;
    gap: 3px;
  }

  .aufe-theme-toggle__svg {
    width: 13px;
    height: 13px;
  }
}
</style>
