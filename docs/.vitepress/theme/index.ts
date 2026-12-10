import { defineAsyncComponent, h } from 'vue'
import type { Theme } from 'vitepress'
import DefaultTheme from 'vitepress/theme-without-fonts'
import { localSearchMiniConfig } from '../searchTokenizer'
import ThemeToggle from './components/ThemeToggle.vue'
import ReadingSettings from './components/ReadingSettings.vue'
import DocContributeBar from './components/DocContributeBar.vue'
import GiscusComment from './components/GiscusComment.vue'
import HomeSisterProject from './components/HomeSisterProject.vue'
import './style.css'

const ContributeWorkbench = defineAsyncComponent(
  () => import('./components/ContributeWorkbench.vue')
)
const CampusMap3D = defineAsyncComponent(
  () => import('./components/CampusMap3D.vue')
)
const CampusPano360 = defineAsyncComponent(
  () => import('./components/CampusPano360.vue')
)
const GuideTimeline = defineAsyncComponent(
  () => import('./components/GuideTimeline.vue')
)
const GuideFlow = defineAsyncComponent(
  () => import('./components/GuideFlow.vue')
)

export default {
  extends: DefaultTheme,
  Layout() {
    return h(DefaultTheme.Layout, null, {
      'nav-bar-content-after': () => [
        h(ThemeToggle),
        h(ReadingSettings),
      ],
      'nav-screen-content-after': () => h(ReadingSettings, { inline: true }),
      'home-features-after': () => h(HomeSisterProject),
      'doc-footer-before': () => h(DocContributeBar),
      'doc-after': () => h(GiscusComment),
    })
  },
  enhanceApp({ app, siteData }) {
    app.component('ContributeWorkbench', ContributeWorkbench)
    app.component('CampusMap3D', CampusMap3D)
    app.component('CampusPano360', CampusPano360)
    app.component('GuideTimeline', GuideTimeline)
    app.component('GuideFlow', GuideFlow)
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
