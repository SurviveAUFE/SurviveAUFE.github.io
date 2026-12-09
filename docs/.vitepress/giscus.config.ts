export interface GiscusConfig {
  /** 是否启用 Giscus 评论区；填入完整参数并设为 true 即可开启 */
  enabled: boolean
  /** GitHub 仓库路径，格式为 owner/repo */
  repo: string
  /** 从 https://giscus.app/zh-CN 获取的 Repository ID */
  repoId: string
  /** GitHub Discussions 分类名称 */
  category: string
  /** 从 https://giscus.app/zh-CN 获取的 Category ID */
  categoryId: string
  /** 讨论与页面的映射方式 */
  mapping: 'pathname' | 'url' | 'title' | 'og:title' | 'specific' | 'number'
  /** 界面语言 */
  lang: string
  /** 是否开启严格标题匹配（'0' | '1'） */
  strict?: '0' | '1'
  /** 是否启用评论反应 */
  reactionsEnabled?: '0' | '1'
  /** 评论框位置 */
  inputPosition?: 'top' | 'bottom'
}

/**
 * SurviveAUFE Giscus 评论配置（已接入 SurviveAUFE/SurviveAUFE.github.io Discussions）。
 *
 * 注：若评论区在页面上提示未安装 Giscus App，请仓库管理员前往
 * https://github.com/apps/giscus 为 SurviveAUFE/SurviveAUFE.github.io 授权安装即可。
 * 仓库已有公开 Discussions（如 #1），保持 strict: '0' 以免孤立既有讨论。
 */
export const giscusConfig: GiscusConfig = {
  enabled: true,
  repo: 'SurviveAUFE/SurviveAUFE.github.io',
  repoId: 'R_kgDOWJvuIA',
  category: 'Announcements',
  categoryId: 'DIC_kwDOWJvuIM4DM3dO',
  mapping: 'pathname',
  lang: 'zh-CN',
  strict: '0',
  reactionsEnabled: '1',
  inputPosition: 'top',
}

export default giscusConfig
