import { defineConfig } from 'vitepress'
import { localSearchMiniConfig } from './searchTokenizer'

const SITE_ORIGIN = process.env.SITE_ORIGIN || 'https://surviveaufe.github.io'
const SITE_BASE = process.env.SITE_BASE || '/'

function resolveCanonicalUrl(relativePath: string): string {
  const normalized = relativePath.replace(/\\/g, '/')
  let routePath = '/'
  if (normalized === 'index.md') {
    routePath = '/'
  } else if (normalized.endsWith('/index.md')) {
    routePath = `/${normalized.slice(0, -'index.md'.length)}`
  } else {
    routePath = `/${normalized.replace(/\.md$/, '')}`
  }
  const encodedPath = encodeURI(routePath.replace(/^\/+/, ''))
  return `${SITE_ORIGIN}${SITE_BASE}${encodedPath}`
}

export default defineConfig({
  lang: 'zh-CN',
  base: SITE_BASE,
  appearance: true,
  cleanUrls: true,
  lastUpdated: true,
  metaChunk: true,
  ignoreDeadLinks: false,

  sitemap: {
    hostname: `${SITE_ORIGIN}${SITE_BASE}`,
  },

  title: 'SurviveAUFE',
  description: '安徽财经大学生存指南：更适合安财学子的生存指南。',

  head: [
    ['link', { rel: 'icon', type: 'image/png', href: `${SITE_BASE}favicon.png` }],
    ['meta', { name: 'theme-color', content: '#0B4F8A' }],
    ['meta', { name: 'referrer', content: 'strict-origin-when-cross-origin' }],
  ],

  transformHead(context) {
    if (context.pageData.isNotFound) return []
    const canonicalUrl = resolveCanonicalUrl(context.pageData.relativePath)
    const ogTitle = context.title || context.siteData.title
    const ogDescription = context.description || context.siteData.description
    const ogType = context.pageData.relativePath === 'index.md' ? 'website' : 'article'

    const headEntries: [string, Record<string, string>][] = [
      ['link', { rel: 'canonical', href: canonicalUrl }],
      ['meta', { property: 'og:type', content: ogType }],
      ['meta', { property: 'og:site_name', content: context.siteData.title }],
      ['meta', { property: 'og:locale', content: 'zh_CN' }],
      ['meta', { property: 'og:title', content: ogTitle }],
      ['meta', { property: 'og:description', content: ogDescription }],
      ['meta', { property: 'og:url', content: canonicalUrl }],
      ['meta', { property: 'og:image', content: `${SITE_ORIGIN}${SITE_BASE}hero-logo.png` }],
    ]

    if (context.pageData.relativePath === 'index.md') {
      headEntries.push(
        ['link', { rel: 'preload', as: 'image', href: `${SITE_BASE}hero-logo.webp`, type: 'image/webp', fetchpriority: 'high' }],
        ['link', { rel: 'preload', as: 'image', href: `${SITE_BASE}logo.webp`, type: 'image/webp' }],
      )
    }

    return headEntries
  },

  markdown: {
    image: {
      lazyLoading: true,
    },
    math: true,
  },

  vite: {
    build: {
      chunkSizeWarningLimit: 2500,
    },
  },

  themeConfig: {
    logo: '/logo.webp',

    nav: [
      { text: '前言', link: '/前言/' },
      {
        text: '校园生活',
        items: [
          { text: '入学篇', link: '/入学篇/' },
          { text: '生活篇', link: '/生活篇/' },
          { text: '社团篇', link: '/社团篇/' },
          { text: '人生篇', link: '/人生篇/' },
        ],
      },
      {
        text: '学业路线',
        items: [
          { text: '研学篇', link: '/研学篇/' },
          { text: '路线篇', link: '/路线篇/' },
        ],
      },
      {
        text: '升学备考',
        items: [
          { text: '保研篇', link: '/保研篇/' },
          { text: '考研篇', link: '/考研篇/' },
          { text: '备考篇', link: '/备考篇/' },
        ],
      },
      { text: '校友访谈', link: '/校友访谈/' },
      { text: '我要投稿', link: '/前言/投稿工作台' },
    ],

    sidebar: [
      {
        text: '前言',
        link: '/前言/',
        collapsed: false,
        items: [
          { text: '笔者的话', link: '/前言/笔者的话' },
          { text: '创作者说', link: '/前言/创作者说' },
          { text: '贡献指南', link: '/前言/贡献指南' },
          { text: '征集', link: '/前言/征集' },
          { text: '投稿与纠错工作台', link: '/前言/投稿工作台' },
        ],
      },
      {
        text: '人生篇',
        link: '/人生篇/',
        collapsed: true,
        items: [
          { text: '关于安财', link: '/人生篇/关于安财' },
          { text: '你想要成为什么样的人', link: '/人生篇/你想要成为什么样的人' },
          { text: '种一棵树', link: '/人生篇/种一棵树' },
          { text: '接受失败', link: '/人生篇/接受失败' },
          { text: '开源精神', link: '/人生篇/开源精神' },
          { text: '提问的智慧', link: '/人生篇/提问的智慧' },
          { text: '恋爱指南', link: '/人生篇/恋爱指南' },
          { text: '孤独、标签与勇敢', link: '/人生篇/孤独与勇敢' },
          { text: '关于宿舍集体生活对个人的影响', link: '/人生篇/关于宿舍集体生活对个人的影响' },
          { text: '学问之外与身边人', link: '/人生篇/学问之外与身边人' },
          { text: '跳出高考思维', link: '/人生篇/跳出高考思维' },
          { text: '关于内耗与假努力', link: '/人生篇/反内耗、拒PUA与高质量休息' },
          { text: '社交边界与沟通', link: '/人生篇/社交边界、人情分寸与向上沟通' },
          { text: '大学生信息差与破局心法', link: '/人生篇/大学生信息差与破局心法' },
        ],
      },
      {
        text: '入学篇',
        link: '/入学篇/',
        collapsed: true,
        items: [
          { text: '学生群', link: '/入学篇/学生群' },
          { text: '开学携带的东西', link: '/入学篇/开学携带的东西' },
          { text: '报到相关', link: '/入学篇/报到相关' },
          { text: '推荐与不推荐做的事情', link: '/入学篇/推荐与不推荐做的事情' },
          { text: '入学摸底与分班', link: '/入学篇/入学摸底与分班' },
          { text: '安财百科快查（快问快答）', link: '/入学篇/快问快答' },
          { text: '认识信息素养', link: '/入学篇/认识信息素养' },
          { text: '电脑、软件与工具箱', link: '/入学篇/新生数码装备与工具箱' },
          { text: '学生身份与教育优惠全清单', link: '/入学篇/学生身份与教育优惠全清单' },
          { text: '大学四年时间轴', link: '/入学篇/大学四年全景时间轴' },
          { text: '了解你的专业', link: '/入学篇/摸清本专业与本科能力树' },
        ],
      },
      {
        text: '研学篇',
        link: '/研学篇/',
        collapsed: true,
        items: [
          { text: '课程的分类', link: '/研学篇/课程的分类' },
          { text: '转专业与辅修双学位', link: '/研学篇/转专业与辅修双学位' },
          { text: '2025级专业分流与辅修数据实录', link: '/研学篇/2025级专业分流与辅修数据实录' },
          { text: '旁听、辅修与选课进阶', link: '/研学篇/辅修、旁听与选课实战进阶' },
          { text: '学习的定位与自学目标', link: '/研学篇/学习的定位与自学目标' },
          { text: '教材与拓展阅读', link: '/研学篇/教材与拓展阅读' },
          { text: '规划你的时间', link: '/研学篇/规划你的时间' },
          { text: '记笔记是一种正反馈', link: '/研学篇/记笔记是一种正反馈' },
          { text: '图书馆与实证数据库', link: '/研学篇/图书馆与经管实证数据库指南' },
          { text: '毕业论文与毕业清查', link: '/研学篇/本科毕业论文与毕业清查全流程' },
          { text: '论文 AIGC 检测原理与降 AI 率', link: '/研学篇/论文AIGC检测原理与降AI率实操' },
          { text: '小组作业与带队', link: '/研学篇/小组作业、项目带队与进度控制' },
          { text: '专业体验与通识课评价共建', link: '/研学篇/专业体验与通识课评价共建' },
          { text: '当 AI 成为我的第二套认知系统', link: '/研学篇/当AI成为我的第二套认知系统' },
          { text: 'NotebookLM 与个人知识库', link: '/研学篇/NotebookLM与个人知识库实战' },
          {
            text: '竞赛与科研',
            link: '/研学篇/竞赛与科研/',
            collapsed: true,
            items: [
              { text: '识破竞赛真面目', link: '/研学篇/竞赛与科研/识破竞赛真面目' },
              { text: '认识竞赛的价值', link: '/研学篇/竞赛与科研/认识竞赛的价值' },
              { text: '推荐参与的竞赛', link: '/研学篇/竞赛与科研/推荐参与的竞赛' },
              { text: '为了什么而科研', link: '/研学篇/竞赛与科研/为了什么而科研' },
              { text: '科研节奏与选择', link: '/研学篇/竞赛与科研/科研节奏与选择' },
              { text: '选择导师与课题组', link: '/研学篇/竞赛与科研/如何选择导师与避开项目陷阱' },
              { text: '做真正的研究', link: '/研学篇/竞赛与科研/做真正的研究与拒绝学术灌水' },
              { text: '数模三天与专利软著', link: '/研学篇/竞赛与科研/数模三天实战节奏与专利软著申请指南' },
              { text: '整理你的作品集', link: '/研学篇/竞赛与科研/把成果变成看得见的作品集' },
              { text: '如何读论文', link: '/研学篇/竞赛与科研/如何读论文' },
            ],
          },
        ],
      },
      {
        text: '路线篇',
        link: '/路线篇/',
        collapsed: true,
        items: [
          {
            text: '财经会计与考证路线',
            link: '/路线篇/财经会计与考证路线/',
            collapsed: true,
            items: [
              { text: '专业核心基础', link: '/路线篇/财经会计与考证路线/专业核心基础' },
              { text: '考证与实务进阶', link: '/路线篇/财经会计与考证路线/考证与实务进阶' },
            ],
          },
          {
            text: '金融与数据分析路线',
            link: '/路线篇/金融与数据分析路线/',
            collapsed: true,
            items: [
              { text: '数理与计量基础', link: '/路线篇/金融与数据分析路线/数理与计量基础' },
              { text: '金融工具与量化入门', link: '/路线篇/金融与数据分析路线/金融工具与量化入门' },
            ],
          },
          {
            text: '人工智能与计算机跨界路线',
            link: '/路线篇/人工智能与计算机跨界路线/',
            collapsed: true,
            items: [
              { text: '数学与编程基础', link: '/路线篇/人工智能与计算机跨界路线/数学与编程基础' },
              { text: '深度学习与大模型实践', link: '/路线篇/人工智能与计算机跨界路线/深度学习与大模型实践' },
              { text: 'AI 应用开发与 Agent 工程入门', link: '/路线篇/人工智能与计算机跨界路线/Agent工程师入门指南' },
              { text: '计算机与数理专业自救指南', link: '/路线篇/人工智能与计算机跨界路线/计算机与数理专业自救指南' },
              { text: '软件工程、信息安全与新设工科', link: '/路线篇/人工智能与计算机跨界路线/软件工程、信息安全与新设专业实战' },
              { text: 'OpenAI Codex 实战入门', link: '/路线篇/人工智能与计算机跨界路线/Codex实战入门指南' },
              { text: 'Google Antigravity 实战入门', link: '/路线篇/人工智能与计算机跨界路线/Antigravity实战入门指南' },
              { text: 'AI Coding 经验沉淀与复盘', link: '/路线篇/人工智能与计算机跨界路线/AI编程经验沉淀与复盘' },
              { text: '非科班 Vibe Coding 与作品上线', link: '/路线篇/人工智能与计算机跨界路线/非科班VibeCoding与公开作品实战' },
            ],
          },
          {
            text: '就业与考公秋招路线',
            link: '/路线篇/就业与考公秋招路线/',
            collapsed: true,
            items: [
              { text: '实习与简历准备', link: '/路线篇/就业与考公秋招路线/实习与简历准备' },
              { text: '简历写法与分方向范例', link: '/路线篇/就业与考公秋招路线/简历写法与分方向范例' },
              { text: '面试拷打、进组转正与实务', link: '/路线篇/就业与考公秋招路线/面试拷打、进组转正与实务' },
              { text: '谈薪、五险一金与签三方避坑', link: '/路线篇/就业与考公秋招路线/谈薪、五险一金与签三方避坑' },
              { text: '秋招银行四大国企与考公', link: '/路线篇/就业与考公秋招路线/秋招银行四大国企与考公' },
              { text: '跨行产品、商分与咨询', link: '/路线篇/就业与考公秋招路线/互联网产品、商分与咨询跨行指南' },
              { text: '长三角就业、落户与应届生身份', link: '/路线篇/就业与考公秋招路线/长三角就业城市、落户与应届生身份指南' },
              { text: '法律红线与职场维权', link: '/路线篇/就业与考公秋招路线/大学生法律红线与职场维权底线' },
            ],
          },
          {
            text: '法学与法律职业路线',
            link: '/路线篇/法学与法律职业路线/',
            collapsed: true,
            items: [
              { text: '专业基础与法考路线', link: '/路线篇/法学与法律职业路线/专业基础与法考路线' },
              { text: '法学深造与就业出路', link: '/路线篇/法学与法律职业路线/法学深造与就业出路' },
            ],
          },
          {
            text: '文学院外语与新传路线',
            link: '/路线篇/文学院外语与新传路线/',
            collapsed: true,
            items: [
              { text: '商务英语与日语外语路线', link: '/路线篇/文学院外语与新传路线/商务英语与日语外语路线' },
              { text: '新闻广告与新媒体传播路线', link: '/路线篇/文学院外语与新传路线/新闻广告与新媒体传播路线' },
            ],
          },
          { text: '经管综合与人文艺术路线', link: '/路线篇/经管综合与人文艺术路线' },
          { text: '海外与港澳升学指南', link: '/路线篇/海外与港澳升学指南' },
          { text: '海外转学、国际交换与文科突围', link: '/路线篇/本科海外转学、国际交换与文科外语突围' },
        ],
      },
      {
        text: '保研篇',
        link: '/保研篇/',
        collapsed: true,
        items: [
          { text: '概念辨析', link: '/保研篇/概念辨析' },
          { text: '推免资格获取', link: '/保研篇/推免资格获取' },
          { text: '成绩是保研的基石', link: '/保研篇/成绩是保研的基石' },
          { text: '竞赛是加分的来源', link: '/保研篇/竞赛是加分的来源' },
          { text: '科研是核心竞争力', link: '/保研篇/科研是核心竞争力' },
          { text: '保研外校与夏令营', link: '/保研篇/保研外校与夏令营' },
          { text: '套磁邮件、文书与面试实操', link: '/保研篇/套磁邮件、文书与面试实操' },
          { text: '读研、直博还是直接工作', link: '/保研篇/读研、直博还是直接工作' },
        ],
      },
      {
        text: '考研篇',
        link: '/考研篇/',
        collapsed: true,
        items: [
          { text: '择校与专业选择', link: '/考研篇/择校与专业选择' },
          { text: '经管专硕与学硕备考节奏', link: '/考研篇/经管专硕与学硕备考节奏' },
          { text: '复试与调剂实操', link: '/考研篇/复试与调剂实操' },
        ],
      },
      {
        text: '备考篇',
        link: '/备考篇/',
        collapsed: true,
        items: [
          { text: '大学英语与四六级', link: '/备考篇/大学英语与四六级' },
          { text: '英语真听说与无字幕实战', link: '/备考篇/英语真听说与无字幕实战' },
          { text: '经管数学与专业核心课', link: '/备考篇/经管数学与专业核心课' },
          { text: '主流考证指南', link: '/备考篇/主流考证指南' },
          { text: '绩点算法与选课取舍', link: '/备考篇/看透绩点算法与选课收益风险' },
          { text: '期末突击备考与考后复盘', link: '/备考篇/期末突击备考与考后复盘' },
        ],
      },
      {
        text: '生活篇',
        link: '/生活篇/',
        collapsed: true,
        items: [
          { text: '选课与教务指南', link: '/生活篇/选课与教务指南' },
          { text: '食在安财', link: '/生活篇/食在安财' },
          { text: '龙湖周边与蚌埠出行', link: '/生活篇/龙湖周边与蚌埠出行' },
          { text: '校园地图与认路指南', link: '/生活篇/校园地图与认路指南' },
          { text: '宿舍与两校区生活', link: '/生活篇/宿舍与两校区生活' },
          { text: '校园办事与奖助指南', link: '/生活篇/校园办事与奖助指南' },
          { text: '体测、第二课堂与综测', link: '/生活篇/体测、第二课堂与综测防坑' },
          { text: '理财、反诈与校外租房', link: '/生活篇/个人理财、反诈与租房避坑' },
          { text: '健康、急救与账号安全', link: '/生活篇/健康、急救、用药与数字安全' },
          { text: '过日子与实用生活常识', link: '/生活篇/大学生过日子与实用生活常识' },
          { text: '看病就医、医保与成年人办事常识', link: '/生活篇/看病就医、医保与成年人办事常识' },
        ],
      },
      {
        text: '社团篇',
        link: '/社团篇/',
        collapsed: true,
        items: [
          { text: '学生组织与社团指南', link: '/社团篇/学生组织与社团指南' },
        ],
      },
      {
        text: '校友访谈',
        link: '/校友访谈/',
        collapsed: true,
        items: [
          { text: '期货分析师入行与工作实录', link: '/校友访谈/期货分析师入行与工作实录' },
          { text: '访谈投稿模板', link: '/校友访谈/访谈投稿模板' },
        ],
      },
    ],

    search: {
      provider: 'local',
      options: {
        miniSearch: localSearchMiniConfig,
        translations: {
          button: {
            buttonText: '搜索文档',
            buttonAriaLabel: '搜索文档',
          },
          modal: {
            noResultsText: '无法找到相关结果',
            resetButtonTitle: '清除查询条件',
            footer: {
              selectText: '选择',
              navigateText: '切换',
              closeText: '关闭',
            },
          },
        },
      },
    },

    editLink: {
      pattern: 'https://github.com/SurviveAUFE/SurviveAUFE.github.io/edit/main/docs/:path',
      text: '在 GitHub 上直接编辑此页（适合熟悉 Git）',
    },

    lastUpdated: {
      text: '最后更新于',
    },

    docFooter: {
      prev: '上一页',
      next: '下一页',
    },

    outline: {
      level: [2, 3],
      label: '页面导航',
    },

    returnToTopLabel: '回到顶部',
    sidebarMenuLabel: '菜单',
    darkModeSwitchLabel: '主题',
    lightModeSwitchTitle: '切换到浅色模式',
    darkModeSwitchTitle: '切换到深色模式',

    socialLinks: [
      { icon: 'github', link: 'https://github.com/SurviveAUFE/SurviveAUFE.github.io' },
    ],

    footer: {
      message: '基于 MIT 协议开源发布 · 欢迎安财师生共同维护',
      copyright: 'Copyright © 2026 SurviveAUFE Contributors',
    },
  },
})
