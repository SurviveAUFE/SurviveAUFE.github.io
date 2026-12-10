import contributeMeta, { type ContributeMeta } from './contributeMeta'

export interface ContributePageOption {
  title: string
  path: string
}

export interface ContributeSection {
  id: string
  title: string
  basePath: string
  pages: ContributePageOption[]
}

export interface FlattenedContributePage extends ContributePageOption {
  section: string
}

export interface ContributeConfig extends ContributeMeta {
  sections: ContributeSection[]
  pages: FlattenedContributePage[]
}

const sections: ContributeSection[] = [
  {
    id: 'preface',
    title: '前言',
    basePath: '/前言/',
    pages: [
      { title: '前言导读', path: '/前言/' },
      { title: '笔者的话', path: '/前言/笔者的话' },
      { title: '创作者说', path: '/前言/创作者说' },
      { title: '贡献指南', path: '/前言/贡献指南' },
      { title: '内容征集', path: '/前言/征集' },
    ],
  },
  {
    id: 'life-philosophy',
    title: '人生篇',
    basePath: '/人生篇/',
    pages: [
      { title: '人生篇概览', path: '/人生篇/' },
      { title: '关于安财', path: '/人生篇/关于安财' },
      { title: '你想要成为什么样的人', path: '/人生篇/你想要成为什么样的人' },
      { title: '种一棵树', path: '/人生篇/种一棵树' },
      { title: '接受失败', path: '/人生篇/接受失败' },
      { title: '开源精神', path: '/人生篇/开源精神' },
      { title: '提问的智慧', path: '/人生篇/提问的智慧' },
      { title: '恋爱指南', path: '/人生篇/恋爱指南' },
      { title: '孤独、标签与勇敢', path: '/人生篇/孤独与勇敢' },
      { title: '关于宿舍集体生活对个人的影响', path: '/人生篇/关于宿舍集体生活对个人的影响' },
      { title: '学问之外与身边人', path: '/人生篇/学问之外与身边人' },
      { title: '跳出高考思维', path: '/人生篇/跳出高考思维' },
      { title: '关于内耗与假努力', path: '/人生篇/反内耗、拒PUA与高质量休息' },
      { title: '社交边界与沟通', path: '/人生篇/社交边界、人情分寸与向上沟通' },
      { title: '大学生信息差与破局心法', path: '/人生篇/大学生信息差与破局心法' },
    ],
  },
  {
    id: 'admission',
    title: '入学篇',
    basePath: '/入学篇/',
    pages: [
      { title: '入学篇概览', path: '/入学篇/' },
      { title: '学生群', path: '/入学篇/学生群' },
      { title: '开学携带的东西', path: '/入学篇/开学携带的东西' },
      { title: '报到相关', path: '/入学篇/报到相关' },
      { title: '推荐与不推荐做的事情', path: '/入学篇/推荐与不推荐做的事情' },
      { title: '入学摸底与分班', path: '/入学篇/入学摸底与分班' },
      { title: '安财百科快查（快问快答）', path: '/入学篇/快问快答' },
      { title: '认识信息素养', path: '/入学篇/认识信息素养' },
      { title: '电脑、软件与工具箱', path: '/入学篇/新生数码装备与工具箱' },
      { title: '学生身份与教育优惠全清单', path: '/入学篇/学生身份与教育优惠全清单' },
      { title: '大学四年时间轴', path: '/入学篇/大学四年全景时间轴' },
      { title: '了解你的专业', path: '/入学篇/摸清本专业与本科能力树' },
    ],
  },
  {
    id: 'study',
    title: '研学篇',
    basePath: '/研学篇/',
    pages: [
      { title: '研学篇概览', path: '/研学篇/' },
      { title: '课程的分类', path: '/研学篇/课程的分类' },
      { title: '转专业与辅修双学位', path: '/研学篇/转专业与辅修双学位' },
      { title: '2025级专业分流与辅修数据实录', path: '/研学篇/2025级专业分流与辅修数据实录' },
      { title: '旁听、辅修与选课进阶', path: '/研学篇/辅修、旁听与选课实战进阶' },
      { title: '学习的定位与自学目标', path: '/研学篇/学习的定位与自学目标' },
      { title: '教材与拓展阅读', path: '/研学篇/教材与拓展阅读' },
      { title: '规划你的时间', path: '/研学篇/规划你的时间' },
      { title: '记笔记是一种正反馈', path: '/研学篇/记笔记是一种正反馈' },
      { title: '图书馆与实证数据库', path: '/研学篇/图书馆与经管实证数据库指南' },
      { title: '毕业论文与毕业清查', path: '/研学篇/本科毕业论文与毕业清查全流程' },
      { title: '论文 AIGC 检测原理与降 AI 率', path: '/研学篇/论文AIGC检测原理与降AI率实操' },
      { title: '小组作业与带队', path: '/研学篇/小组作业、项目带队与进度控制' },
      { title: '专业体验与通识课评价共建', path: '/研学篇/专业体验与通识课评价共建' },
      { title: '当 AI 成为我的第二套认知系统', path: '/研学篇/当AI成为我的第二套认知系统' },
      { title: 'NotebookLM 与个人知识库', path: '/研学篇/NotebookLM与个人知识库实战' },
      { title: '竞赛与科研概览', path: '/研学篇/竞赛与科研/' },
      { title: '识破竞赛真面目', path: '/研学篇/竞赛与科研/识破竞赛真面目' },
      { title: '认识竞赛的价值', path: '/研学篇/竞赛与科研/认识竞赛的价值' },
      { title: '推荐参与的竞赛', path: '/研学篇/竞赛与科研/推荐参与的竞赛' },
      { title: '为了什么而科研', path: '/研学篇/竞赛与科研/为了什么而科研' },
      { title: '科研节奏与选择', path: '/研学篇/竞赛与科研/科研节奏与选择' },
      { title: '选择导师与课题组', path: '/研学篇/竞赛与科研/如何选择导师与避开项目陷阱' },
      { title: '做真正的研究', path: '/研学篇/竞赛与科研/做真正的研究与拒绝学术灌水' },
      { title: '数模三天与专利软著', path: '/研学篇/竞赛与科研/数模三天实战节奏与专利软著申请指南' },
      { title: '整理你的作品集', path: '/研学篇/竞赛与科研/把成果变成看得见的作品集' },
      { title: '如何读论文', path: '/研学篇/竞赛与科研/如何读论文' },
    ],
  },
  {
    id: 'routes',
    title: '路线篇',
    basePath: '/路线篇/',
    pages: [
      { title: '路线篇概览', path: '/路线篇/' },
      { title: '财经会计与考证路线', path: '/路线篇/财经会计与考证路线/' },
      { title: '财经会计 · 专业核心基础', path: '/路线篇/财经会计与考证路线/专业核心基础' },
      { title: '财经会计 · 考证与实务进阶', path: '/路线篇/财经会计与考证路线/考证与实务进阶' },
      { title: '金融与数据分析路线', path: '/路线篇/金融与数据分析路线/' },
      { title: '金融数据 · 数理与计量基础', path: '/路线篇/金融与数据分析路线/数理与计量基础' },
      { title: '金融数据 · 金融工具与量化入门', path: '/路线篇/金融与数据分析路线/金融工具与量化入门' },
      { title: '人工智能与计算机跨界路线', path: '/路线篇/人工智能与计算机跨界路线/' },
      { title: 'AI 跨界 · 数学与编程基础', path: '/路线篇/人工智能与计算机跨界路线/数学与编程基础' },
      { title: 'AI 跨界 · 深度学习与大模型实践', path: '/路线篇/人工智能与计算机跨界路线/深度学习与大模型实践' },
      { title: 'AI 跨界 · AI 应用开发与 Agent 工程入门', path: '/路线篇/人工智能与计算机跨界路线/Agent工程师入门指南' },
      { title: 'AI 跨界 · 计算机与数理专业自救指南', path: '/路线篇/人工智能与计算机跨界路线/计算机与数理专业自救指南' },
      { title: 'AI 跨界 · 软件工程、信息安全与新设工科', path: '/路线篇/人工智能与计算机跨界路线/软件工程、信息安全与新设专业实战' },
      { title: 'AI 跨界 · OpenAI Codex 实战入门', path: '/路线篇/人工智能与计算机跨界路线/Codex实战入门指南' },
      { title: 'AI 跨界 · Google Antigravity 实战入门', path: '/路线篇/人工智能与计算机跨界路线/Antigravity实战入门指南' },
      { title: 'AI 跨界 · AI Coding 经验沉淀与复盘', path: '/路线篇/人工智能与计算机跨界路线/AI编程经验沉淀与复盘' },
      { title: 'AI 跨界 · 非科班 Vibe Coding 与作品上线', path: '/路线篇/人工智能与计算机跨界路线/非科班VibeCoding与公开作品实战' },
      { title: '就业与考公秋招路线', path: '/路线篇/就业与考公秋招路线/' },
      { title: '求职 · 实习与简历准备', path: '/路线篇/就业与考公秋招路线/实习与简历准备' },
      { title: '求职 · 简历写法与分方向范例', path: '/路线篇/就业与考公秋招路线/简历写法与分方向范例' },
      { title: '求职 · 面试拷打、进组转正与实务', path: '/路线篇/就业与考公秋招路线/面试拷打、进组转正与实务' },
      { title: '求职 · 谈薪、五险一金与签三方避坑', path: '/路线篇/就业与考公秋招路线/谈薪、五险一金与签三方避坑' },
      { title: '求职 · 秋招银行四大国企与考公', path: '/路线篇/就业与考公秋招路线/秋招银行四大国企与考公' },
      { title: '求职 · 跨行产品、商分与咨询', path: '/路线篇/就业与考公秋招路线/互联网产品、商分与咨询跨行指南' },
      { title: '求职 · 长三角就业、落户与应届生身份', path: '/路线篇/就业与考公秋招路线/长三角就业城市、落户与应届生身份指南' },
      { title: '求职 · 法律红线与职场维权', path: '/路线篇/就业与考公秋招路线/大学生法律红线与职场维权底线' },
      { title: '法学与法律职业路线', path: '/路线篇/法学与法律职业路线/' },
      { title: '法学 · 专业基础与法考路线', path: '/路线篇/法学与法律职业路线/专业基础与法考路线' },
      { title: '法学 · 法学深造与就业出路', path: '/路线篇/法学与法律职业路线/法学深造与就业出路' },
      { title: '文学院外语与新传路线', path: '/路线篇/文学院外语与新传路线/' },
      { title: '文学院 · 商务英语与日语外语路线', path: '/路线篇/文学院外语与新传路线/商务英语与日语外语路线' },
      { title: '文学院 · 新闻广告与新媒体传播路线', path: '/路线篇/文学院外语与新传路线/新闻广告与新媒体传播路线' },
      { title: '经管综合与人文艺术路线', path: '/路线篇/经管综合与人文艺术路线' },
      { title: '海外与港澳升学指南', path: '/路线篇/海外与港澳升学指南' },
      { title: '海外转学、国际交换与文科突围', path: '/路线篇/本科海外转学、国际交换与文科外语突围' },
    ],
  },
  {
    id: 'baoyan',
    title: '保研篇',
    basePath: '/保研篇/',
    pages: [
      { title: '保研篇概览', path: '/保研篇/' },
      { title: '概念辨析', path: '/保研篇/概念辨析' },
      { title: '推免资格获取', path: '/保研篇/推免资格获取' },
      { title: '成绩是保研的基石', path: '/保研篇/成绩是保研的基石' },
      { title: '竞赛是加分的来源', path: '/保研篇/竞赛是加分的来源' },
      { title: '科研是核心竞争力', path: '/保研篇/科研是核心竞争力' },
      { title: '保研外校与夏令营', path: '/保研篇/保研外校与夏令营' },
      { title: '套磁邮件、文书与面试实操', path: '/保研篇/套磁邮件、文书与面试实操' },
      { title: '读研、直博还是直接工作', path: '/保研篇/读研、直博还是直接工作' },
    ],
  },
  {
    id: 'kaoyan',
    title: '考研篇',
    basePath: '/考研篇/',
    pages: [
      { title: '考研篇概览', path: '/考研篇/' },
      { title: '择校与专业选择', path: '/考研篇/择校与专业选择' },
      { title: '经管专硕与学硕备考节奏', path: '/考研篇/经管专硕与学硕备考节奏' },
      { title: '复试与调剂实操', path: '/考研篇/复试与调剂实操' },
    ],
  },
  {
    id: 'exams',
    title: '备考篇',
    basePath: '/备考篇/',
    pages: [
      { title: '备考篇概览', path: '/备考篇/' },
      { title: '大学英语与四六级', path: '/备考篇/大学英语与四六级' },
      { title: '英语真听说与无字幕实战', path: '/备考篇/英语真听说与无字幕实战' },
      { title: '经管数学与专业核心课', path: '/备考篇/经管数学与专业核心课' },
      { title: '主流考证指南', path: '/备考篇/主流考证指南' },
      { title: '绩点算法与选课取舍', path: '/备考篇/看透绩点算法与选课收益风险' },
      { title: '期末突击备考与考后复盘', path: '/备考篇/期末突击备考与考后复盘' },
    ],
  },
  {
    id: 'campus-life',
    title: '生活篇',
    basePath: '/生活篇/',
    pages: [
      { title: '生活篇概览', path: '/生活篇/' },
      { title: '选课与教务指南', path: '/生活篇/选课与教务指南' },
      { title: '食在安财', path: '/生活篇/食在安财' },
      { title: '龙湖周边与蚌埠出行', path: '/生活篇/龙湖周边与蚌埠出行' },
      { title: '校园地图与认路指南', path: '/生活篇/校园地图与认路指南' },
      { title: '宿舍与两校区生活', path: '/生活篇/宿舍与两校区生活' },
      { title: '校园办事与奖助指南', path: '/生活篇/校园办事与奖助指南' },
      { title: '体测、第二课堂与综测', path: '/生活篇/体测、第二课堂与综测防坑' },
      { title: '理财、反诈与校外租房', path: '/生活篇/个人理财、反诈与租房避坑' },
      { title: '健康、急救与账号安全', path: '/生活篇/健康、急救、用药与数字安全' },
      { title: '过日子与实用生活常识', path: '/生活篇/大学生过日子与实用生活常识' },
      { title: '看病就医、医保与成年人办事常识', path: '/生活篇/看病就医、医保与成年人办事常识' },
    ],
  },
  {
    id: 'clubs',
    title: '社团篇',
    basePath: '/社团篇/',
    pages: [
      { title: '社团篇概览', path: '/社团篇/' },
      { title: '学生组织与社团指南', path: '/社团篇/学生组织与社团指南' },
    ],
  },
  {
    id: 'alumni-interviews',
    title: '校友访谈',
    basePath: '/校友访谈/',
    pages: [
      { title: '校友访谈概览', path: '/校友访谈/' },
      { title: '期货分析师入行与工作实录', path: '/校友访谈/期货分析师入行与工作实录' },
      { title: '访谈投稿模板', path: '/校友访谈/访谈投稿模板' },
    ],
  },
]

const pages: FlattenedContributePage[] = sections.flatMap((section) =>
  section.pages.map((page) => ({
    section: section.title,
    title: page.title,
    path: page.path,
  }))
)

export const contributeConfig: ContributeConfig = {
  ...contributeMeta,
  sections,
  pages,
}

export default contributeConfig
