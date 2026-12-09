import { h } from 'vue'
import type { Theme } from 'vitepress'
import DefaultTheme from 'vitepress/theme'
import { localSearchMiniConfig } from '../searchTokenizer'
import ThemeToggle from './components/ThemeToggle.vue'
import ReadingSettings from './components/ReadingSettings.vue'
import DocContributeBar from './components/DocContributeBar.vue'
import ContributeWorkbench from './components/ContributeWorkbench.vue'
import CampusMap3D from './components/CampusMap3D.vue'
import GiscusComment from './components/GiscusComment.vue'
import './style.css'

export default {
  extends: DefaultTheme,
  Layout() {
    return h(DefaultTheme.Layout, null, {
      'nav-bar-content-after': () => [
        h(ThemeToggle),
        h(ReadingSettings),
      ],
      'nav-screen-content-after': () => h(ReadingSettings, { inline: true }),
      'doc-footer-before': () => h(DocContributeBar),
      'doc-after': () => h(GiscusComment),
    })
  },
  enhanceApp({ app, siteData }) {
    app.component('ContributeWorkbench', ContributeWorkbench)
    app.component('CampusMap3D', CampusMap3D)
    const search = siteData?.value?.themeConfig?.search
    if (search && search.provider === 'local') {
      search.options = {
        ...search.options,
        miniSearch: {
          ...search.options?.miniSearch,
          options: {
            ...search.options?.miniSearch?.options,
            ...localSearchMiniConfig.options,
          },
          searchOptions: {
            ...search.options?.miniSearch?.searchOptions,
            ...localSearchMiniConfig.searchOptions,
          },
        },
      }
    }
  },
} satisfies Theme
