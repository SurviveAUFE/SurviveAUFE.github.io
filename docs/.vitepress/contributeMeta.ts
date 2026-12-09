export interface ContributeMeta {
  repo: string
  email: string
  externalFormUrl: string
  issueTemplateEdit: string
  issueTemplateNew: string
  campuses: readonly string[]
  submissionTypes: readonly ('纠错勘误' | '补充校内信息' | '新增攻略')[]
}

export const contributeMeta: ContributeMeta = {
  repo: 'SurviveAUFE/SurviveAUFE.github.io',
  email: 'ljylikezmn999@gmail.com',
  externalFormUrl: '',
  issueTemplateEdit: 'content-edit.yml',
  issueTemplateNew: 'new-article.yml',
  campuses: ['通用', '龙湖东校区', '龙湖西校区', '合肥高等研究院'],
  submissionTypes: ['纠错勘误', '补充校内信息', '新增攻略'],
}

export default contributeMeta
