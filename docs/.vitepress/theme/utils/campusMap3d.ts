export type CampusId = 'east' | 'west'

export type BuildingCategory =
  | '教学科研'
  | '图书行政'
  | '生活服务'
  | '运动场馆'
  | '地标校门'

export type CategoryFilter = '全部' | BuildingCategory

export interface CampusBuilding {
  id: string
  campus: CampusId
  name: string
  alias: string
  category: BuildingCategory
  summary: string
  tips: string
  priority?: number
}

export interface CampusConfig {
  id: CampusId
  label: string
  shortLabel: string
  address: string
  previewWebp: string
  fallbackImage: string
  modelPath: string
}

export interface NewcomerRouteDef {
  id: string
  campus: CampusId
  name: string
  description: string
  color: string
  waypointIds: string[]
}

export interface Vec3Tuple {
  0: number
  1: number
  2: number
}

export interface NormalizedBuildingPose {
  center: [number, number, number]
  labelAnchor: [number, number, number]
  cameraPos: [number, number, number]
  cameraTarget: [number, number, number]
}

export interface NormalizedCameraPose {
  position: [number, number, number]
  target: [number, number, number]
  fov: number
}

export interface NormalizedRoute {
  id: string
  name: string
  description?: string
  color?: string
  points: [number, number, number][]
}

export interface NormalizedCampusMetadata {
  bounds?: {
    min: [number, number, number]
    max: [number, number, number]
    center: [number, number, number]
    size: [number, number, number]
  }
  cameras: {
    overview?: NormalizedCameraPose
    topdown?: NormalizedCameraPose
  }
  buildings: Record<string, NormalizedBuildingPose>
  routes: NormalizedRoute[]
}

export const BLDG_PREFIX = 'BLDG__'

export const BUILDING_CATEGORIES: readonly CategoryFilter[] = [
  '全部',
  '教学科研',
  '图书行政',
  '生活服务',
  '运动场馆',
  '地标校门',
]

export const CAMPUS_CONFIGS: Record<CampusId, CampusConfig> = {
  east: {
    id: 'east',
    label: '龙湖东校区 · 曹山路 962 号',
    shortLabel: '龙湖东校区',
    address: '曹山路 962 号',
    previewWebp: '/images/east_campus_3d.webp',
    fallbackImage: '/images/east_campus_map.jpg',
    modelPath: '/models/east_campus.glb',
  },
  west: {
    id: 'west',
    label: '龙湖西校区 · 宏业路 255 号',
    shortLabel: '龙湖西校区',
    address: '宏业路 255 号',
    previewWebp: '/images/west_campus_3d.webp',
    fallbackImage: '/images/west_campus_map_illustrated.jpg',
    modelPath: '/models/west_campus.glb',
  },
}

export const METADATA_PATH = '/models/campus_metadata.json'

export const CAMPUS_BUILDINGS: readonly CampusBuilding[] = [
  // ================= 龙湖东校区（23 个） =================
  {
    id: 'east_library',
    campus: 'east',
    name: '东校图书馆',
    alias: '共 8 层主馆',
    category: '图书行政',
    summary: '位于东校区中心地带，共 8 层主馆，是藏书借阅与 1~4 号自修室核心阵地。',
    tips: '从南门进经过礼仪广场和明湖后左手边即达；馆内设社科、自然、样本、特藏书库与外文书刊阅览室。',
    priority: 100,
  },
  {
    id: 'east_mingde',
    campus: 'east',
    name: '明德楼',
    alias: '综合教学主楼',
    category: '教学科研',
    summary: '东校区规模最大的综合教学楼，多数公共理论课与大课在此上课。',
    tips: '从南门进入后位于右手边，紧邻南苑宿舍区，南苑同学早八赶课步行距离最近。',
    priority: 95,
  },
  {
    id: 'east_guangxue',
    campus: 'east',
    name: '广学楼',
    alias: '东实验楼 2',
    category: '教学科研',
    summary: '含机房及管理科学与工程学院等教学科研用房。',
    tips: '紧邻东校图书馆，与慎思楼相望；从西门直走即可通往广学楼与明德楼。',
    priority: 80,
  },
  {
    id: 'east_shensi',
    campus: 'east',
    name: '慎思楼',
    alias: '综合教学楼',
    category: '教学科研',
    summary: '东校区主要综合教学楼之一，含公共课堂与开放自习教室。',
    tips: '以图书馆为中心面向南门顺时针分布的第三座核心教学楼，与广学楼相望。',
    priority: 75,
  },
  {
    id: 'east_boya',
    campus: 'east',
    name: '博雅楼',
    alias: '模拟法庭所在地',
    category: '教学科研',
    summary: '含开放教室、实训教室与模拟法庭等实践场所，工商管理学院、会计学院常驻于此。',
    tips: '靠近北苑食堂与北苑 9 栋，与博文楼相望。',
    priority: 82,
  },
  {
    id: 'east_bowen',
    campus: 'east',
    name: '博文楼',
    alias: '研究生教室与报告厅',
    category: '教学科研',
    summary: '含研究生教室、报告厅及部分学院办公用房，金融学院、财政与公共管理学院常驻于此。',
    tips: '毗邻北苑食堂与艺术楼，与博雅楼相望。',
    priority: 78,
  },
  {
    id: 'east_art',
    campus: 'east',
    name: '艺术楼',
    alias: '钢琴楼',
    category: '教学科研',
    summary: '俯瞰形似钢琴，为艺术学院所在地，内设全校最大报告厅，一楼西侧设咖啡吧。',
    tips: '毗邻运动场与博文楼，大型讲座、晚会或校级活动常在大报告厅举办。',
    priority: 88,
  },
  {
    id: 'east_lab',
    campus: 'east',
    name: '实验楼',
    alias: 'A~F 座（含求真楼、笃行楼周边楼群）',
    category: '教学科研',
    summary: '计算机机房、听力课堂与集中机考场所（求真楼、笃行楼亦有实训机房）。',
    tips: '计算机与信息工程学院常在求真楼及周边教学实验楼群；心理中心位于求真楼 5 楼。',
    priority: 85,
  },
  {
    id: 'east_training',
    campus: 'east',
    name: '实验实训中心大楼',
    alias: '逸夫实验实训中心',
    category: '教学科研',
    summary: '位于东校区西北角的集中实验与创新实践用房。',
    tips: '靠近西门与实验楼群方向，参与学科竞赛与跨学科实训时常需前往。',
    priority: 72,
  },
  {
    id: 'east_office1',
    campus: 'east',
    name: '1 号办公楼',
    alias: '一号行政楼',
    category: '图书行政',
    summary: '位于西门内侧，是学校行政中枢及教务处所在地。',
    tips: '从西门进右手边即是；线下办理教务、学籍证明或成绩相关业务重点找这栋楼。',
    priority: 90,
  },
  {
    id: 'east_office2',
    campus: 'east',
    name: '2 号办公楼',
    alias: '二号行政楼',
    category: '图书行政',
    summary: '位于东侧近北苑，一楼设校医院，四楼设学生处（414）与招生就业处。',
    tips: '经济学院、国际经济贸易学院也常在此楼办公，靠近北苑 14 栋。',
    priority: 90,
  },
  {
    id: 'east_gym',
    campus: 'east',
    name: '东校体育馆',
    alias: '弧顶体育馆（二楼含游泳池）',
    category: '运动场馆',
    summary: '东校区大型室内体育场馆，二楼设有校内游泳池。',
    tips: '从西门直走往广学楼与明德楼方向时左前方即见体育馆；两校区游泳课与游泳馆主要集中于此。',
    priority: 84,
  },
  {
    id: 'east_north_canteen',
    campus: 'east',
    name: '北苑食堂',
    alias: '北苑四餐厅（1~3F）',
    category: '生活服务',
    summary: '东校北苑生活区主力食堂，共有 1~3 层四个餐厅，菜品窗口选择丰富。',
    tips: '从东门直走或从南门沿诚信大道向东直走即可到达，紧邻北苑宿舍群。',
    priority: 86,
  },
  {
    id: 'east_south_canteen',
    campus: 'east',
    name: '南苑食堂',
    alias: '南苑餐厅（1~3F）',
    category: '生活服务',
    summary: '东校南苑生活区主要食堂，共 1~3 层，紧邻南苑宿舍与明德楼。',
    tips: '从东门向南沿道路可到南苑食堂与南苑宿舍；南苑旁另配有澡堂。',
    priority: 79,
  },
  {
    id: 'east_north_dorms',
    campus: 'east',
    name: '北苑宿舍群',
    alias: '北苑 1~20 栋',
    category: '生活服务',
    summary: '东校北苑学生宿舍区（含北组 15~20 栋加宿舍 3/4 栋、南组 5~14 栋加宿舍 1/2 栋与北门方向 1~4 栋）。',
    tips: '常见五人寝，床铺多约 2.0m × 0.9m；北苑 1 栋南侧设智能快递中心，旁有北苑澡堂。',
    priority: 83,
  },
  {
    id: 'east_south_dorms',
    campus: 'east',
    name: '南苑宿舍群',
    alias: '南苑 1~6 栋',
    category: '生活服务',
    summary: '位于东校区南侧的学生宿舍区（1~6 栋），与明德楼和南田径运动场距离较近。',
    tips: '常见五人寝，一楼配扫码洗衣机、烘干机与洗鞋机，每层配直饮与开水机。',
    priority: 77,
  },
  {
    id: 'east_track_north',
    campus: 'east',
    name: '北田径运动场',
    alias: '带看台田径场',
    category: '运动场馆',
    summary: '东校区建有看台的标准田径运动场，与东侧多片球场共同承担体育课、体测与日常锻炼。',
    tips: '大一 21 天军训常分东西两片操场组织，具体分组以当年武装部通知为准。',
    priority: 74,
  },
  {
    id: 'east_track_south',
    campus: 'east',
    name: '南田径运动场',
    alias: '南门内侧运动场',
    category: '运动场馆',
    summary: '位于南门内侧的田径运动场，紧邻南苑宿舍区与明德楼。',
    tips: '傍晚跑步、体能锻炼或军训集合都很方便。',
    priority: 73,
  },
  {
    id: 'east_minghu',
    campus: 'east',
    name: '明湖',
    alias: '东校中心水系',
    category: '地标校门',
    summary: '东校区标志性中心水系，与图书馆共同构成校园空间中心。',
    tips: '从南门进入后经过礼仪广场即可见到明湖，是新生认路辨向的核心参照点。',
    priority: 87,
  },
  {
    id: 'east_plaza',
    campus: 'east',
    name: '礼仪广场',
    alias: '南门内侧广场',
    category: '地标校门',
    summary: '南门正对的开阔迎宾广场，连接南门、明湖与图书馆中轴。',
    tips: '校内大型迎新报到、合影打卡与社团活动常在此周边展开。',
    priority: 76,
  },
  {
    id: 'east_gate_south',
    campus: 'east',
    name: '东校南门',
    alias: '汤和路主入口',
    category: '地标校门',
    summary: '东校区西南角最常用的主入口，邻接汤和路，门外即小吃街与龙湖春天商业街。',
    tips: '外卖取餐、外出觅食与前往商业街最常走此门。',
    priority: 92,
  },
  {
    id: 'east_gate_west',
    campus: 'east',
    name: '东校西门',
    alias: '迎宾路入口',
    category: '地标校门',
    summary: '位于西北角曹山路与迎宾路交口附近，门外面对龙子湖东岸，可乘 128 路公交。',
    tips: '进门右手边即 1 号办公楼，办事或去龙子湖公园散步最方便；注意东校区没有北门。',
    priority: 81,
  },
  {
    id: 'east_gate_east',
    campus: 'east',
    name: '东校东门',
    alias: '东海大道入口',
    category: '地标校门',
    summary: '位于东南角邻接东海大道，与蚌埠医科大学仅隔一条马路，117 路公交由此往返西校区。',
    tips: '去西校区或前往北苑食堂、北苑宿舍群走东门最近。',
    priority: 85,
  },

  // ================= 龙湖西校区（23 个） =================
  {
    id: 'west_tonghui',
    campus: 'west',
    name: '通慧楼',
    alias: '图例 C / 选课代码 XJTH（14 层）',
    category: '教学科研',
    summary: '共 14 层，是安财两校区最高教学楼，也是西校区最醒目的天际线地标。',
    tips: '从宏业路东门进门沿博学大道向西，左手边首先见到通慧楼；选课系统里 XJTH 即指西校通慧楼。',
    priority: 100,
  },
  {
    id: 'west_auditorium',
    campus: 'west',
    name: '学术报告厅',
    alias: '图例 F',
    category: '教学科研',
    summary: '位于博学大道南侧的西校区大型学术讲座与会议报告厅。',
    tips: '紧邻通慧楼西侧，从东门进博学大道左手边走几步即达。',
    priority: 78,
  },
  {
    id: 'west_library',
    campus: 'west',
    name: '西校图书馆',
    alias: '图例 A（南/北楼）',
    category: '图书行政',
    summary: '位于西校区北侧区域，分南北楼，内设南北楼大厅、3~5 楼社科书库与读书长廊。',
    tips: '从东门过博学大道往右侧（北侧）荷塘旁行走即可抵达。',
    priority: 92,
  },
  {
    id: 'west_siyuan',
    campus: 'west',
    name: '思源楼',
    alias: '图例 B',
    category: '教学科研',
    summary: '西校区核心教学楼之一，位于博学大道北侧靠里位置。',
    tips: '沿着保卫处、1 号和 2 号行政楼继续向西侧走即可看到思源楼。',
    priority: 84,
  },
  {
    id: 'west_zhiyuan',
    campus: 'west',
    name: '致远楼',
    alias: '图例 D',
    category: '教学科研',
    summary: '位于西校区南侧的教学楼，周边靠近第二学生食堂与荆园宿舍区。',
    tips: '从博学大道往左侧（南侧）走，经过第二食堂即可到达致远楼。',
    priority: 82,
  },
  {
    id: 'west_xingzhi',
    campus: 'west',
    name: '行知楼',
    alias: '图例 E',
    category: '教学科研',
    summary: '位于西校区北侧教学区，邻近西校图书馆与第一学生食堂。',
    tips: '西校区主要驻地学院包括法学院、统计与应用数学学院（明理楼，与马克思主义学院同楼）以及文学院。',
    priority: 80,
  },
  {
    id: 'west_office1',
    campus: 'west',
    name: '1 号行政楼',
    alias: '图例 G1',
    category: '图书行政',
    summary: '位于博学大道北侧（东门进门右手边沿道），承担西校区日常行政办公功能。',
    tips: '大多教务业务可线上 URP 办理，线下部分教务盖章需赴东校 1 号办公楼。',
    priority: 76,
  },
  {
    id: 'west_office2',
    campus: 'west',
    name: '2 号行政楼',
    alias: '图例 G2（文学院办公所在）',
    category: '图书行政',
    summary: '位于博学大道北侧、1 号行政楼西侧，文学院办公所在楼宇。',
    tips: '文学院同学找学院办公室、提交材料重点关注这栋楼。',
    priority: 83,
  },
  {
    id: 'west_guard',
    campus: 'west',
    name: '保卫处',
    alias: '图例 H',
    category: '图书行政',
    summary: '紧邻东门进门右手边（北侧），负责西校区校园安保与门禁相关事务。',
    tips: '东门进入后沿博学大道右手边第一座办公建筑即是保卫处。',
    priority: 72,
  },
  {
    id: 'west_canteen1',
    campus: 'west',
    name: '第一学生食堂',
    alias: '图例 I1 / 黄山大厦餐厅',
    category: '生活服务',
    summary: '西校区北侧主力食堂，又称黄山大厦餐厅。',
    tips: '靠近梅园宿舍、西校图书馆与浴池，下课或洗浴前后就餐十分顺路。',
    priority: 88,
  },
  {
    id: 'west_canteen2',
    campus: 'west',
    name: '第二学生食堂',
    alias: '图例 I2 / 梅花餐厅',
    category: '生活服务',
    summary: '西校区南侧主力食堂，又称梅花餐厅；内部设补办校园一卡通服务点，南侧设智能快递中心。',
    tips: '带身份证或学生证可在梅花餐厅服务点补办一卡通；取快递也在二食堂南侧。',
    priority: 90,
  },
  {
    id: 'west_supermarket',
    campus: 'west',
    name: '西校超市',
    alias: '图例 V3',
    category: '生活服务',
    summary: '位于博学大道南侧生活区，紧邻第二学生食堂与荆园宿舍。',
    tips: '采购日用品、零食饮料与军训物资很方便。',
    priority: 74,
  },
  {
    id: 'west_bath',
    campus: 'west',
    name: '西校浴池',
    alias: '图例 V5 / 梅园旁公共浴池',
    category: '生活服务',
    summary: '西校区公共浴池，位于北侧梅园生活区旁，常见开放参考时段约 14:30~22:30（21:00 后停进）。',
    tips: '冬夏换季期间开放与停进时间可能微调，洗浴前请留意澡堂门口最新公示。',
    priority: 79,
  },
  {
    id: 'west_meiyuan',
    campus: 'west',
    name: '梅园学生宿舍',
    alias: '图例 Q',
    category: '生活服务',
    summary: '位于西校区东北角的生活宿舍区，邻近宏业路、荷塘与第一食堂；心理一站式服务点在梅园 2~3 栋连廊。',
    tips: '西校宿舍常见四人寝，床铺多约 1.9m × 0.9m；一楼配洗衣机、烘干机与洗鞋机。',
    priority: 87,
  },
  {
    id: 'west_jingyuan',
    campus: 'west',
    name: '荆园学生宿舍',
    alias: '图例 R',
    category: '生活服务',
    summary: '位于西校区南侧的学生宿舍区，靠近第二学生食堂、超市与兰凌路。',
    tips: '从博学大道往南穿过二食堂与超市即可回到荆园宿舍。',
    priority: 86,
  },
  {
    id: 'west_faculty_dorms',
    campus: 'west',
    name: '教工宿舍区',
    alias: '西侧教工生活区',
    category: '生活服务',
    summary: '位于西校区西侧深处的教工居住区，邻近南湖路、医院与教工之家。',
    tips: '校区西侧整体绿荫茂密、环境安静。',
    priority: 65,
  },
  {
    id: 'west_faculty_home',
    campus: 'west',
    name: '教工之家',
    alias: '图例 O',
    category: '生活服务',
    summary: '位于博学大道西段北侧，靠近西校医院、田径运动场与体育馆。',
    tips: '沿博学大道一直向西侧深处走，右手边即可见教工之家与校医院。',
    priority: 68,
  },
  {
    id: 'west_hospital',
    campus: 'west',
    name: '西校医院',
    alias: '图例 J / 校医务所',
    category: '生活服务',
    summary: '西校区医疗服务点（平面图 J 处），位于校园西段北侧，邻近教工之家与田径运动场。',
    tips: '身体不适或军训期间需要开具医务证明可前往此处就诊。',
    priority: 85,
  },
  {
    id: 'west_gym',
    campus: 'west',
    name: '西校体育馆',
    alias: '图例 M',
    category: '运动场馆',
    summary: '位于西校区西北侧的室内体育馆，紧邻田径运动场与球类运动场。',
    tips: '室内体育课、社团活动场地在此；校内游泳池则集中设于东校体育馆二楼。',
    priority: 81,
  },
  {
    id: 'west_track',
    campus: 'west',
    name: '西校田径运动场',
    alias: '图例 N',
    category: '运动场馆',
    summary: '位于西校区西段北侧的标准田径运动场，承担西校体育课、体测与军训操练。',
    tips: '紧邻体育馆与球类运动场，从博学大道西段往北即可到达。',
    priority: 77,
  },
  {
    id: 'west_courts',
    campus: 'west',
    name: '球类运动场',
    alias: '图例 P（篮球、排球、网球场）',
    category: '运动场馆',
    summary: '集篮球、排球、网球场于一体的露天球场群，位于田径运动场与体育馆旁。',
    tips: '课后打球约场的热门去处。',
    priority: 73,
  },
  {
    id: 'west_lotus_pond',
    campus: 'west',
    name: '荷塘',
    alias: '西校水系景观',
    category: '地标校门',
    summary: '西校区北侧标志性水系景观，位于梅园宿舍与西校图书馆之间。',
    tips: '1983 年起使用的西校老树荫多，荷塘周边夏季荷花盛开，适合散步认路。',
    priority: 83,
  },
  {
    id: 'west_gate_east',
    campus: 'west',
    name: '西校东门',
    alias: '宏业路主入口',
    category: '地标校门',
    summary: '西校区位于东侧宏业路 255 号的主入口，邻近 117 路公交站点，正对博学大道中轴。',
    tips: '117 路公交可直达东校东门；进门沿博学大道向西即可分流前往全校各区域。',
    priority: 95,
  },
]

export const NEWCOMER_ROUTES: readonly NewcomerRouteDef[] = [
  {
    id: 'east_south',
    campus: 'east',
    name: '南门入校线',
    description: '经礼仪广场与明湖，沿诚信大道到北苑生活区。',
    color: '#D86844',
    waypointIds: [
      'east_gate_south',
      'east_plaza',
      'east_minghu',
      'east_library',
      'east_mingde',
      'east_north_canteen',
      'east_north_dorms',
    ],
  },
  {
    id: 'east_east',
    campus: 'east',
    name: '东门入校线',
    description: '由北苑宿舍与食堂沿南段环路前往南苑。',
    color: '#257D84',
    waypointIds: [
      'east_gate_east',
      'east_north_canteen',
      'east_north_dorms',
      'east_south_canteen',
      'east_south_dorms',
    ],
  },
  {
    id: 'east_west',
    campus: 'east',
    name: '西门入校线',
    description: '从办公楼旁进入，经广学楼、明德楼与图书馆，转向体育馆。',
    color: '#9062A2',
    waypointIds: [
      'east_gate_west',
      'east_office1',
      'east_guangxue',
      'east_mingde',
      'east_library',
      'east_gym',
    ],
  },
  {
    id: 'west_main',
    campus: 'west',
    name: '东门入校主线',
    description: '沿博学大道经过教学行政区，到教工之家、医院和运动区。',
    color: '#D86844',
    waypointIds: [
      'west_gate_east',
      'west_tonghui',
      'west_guard',
      'west_office1',
      'west_office2',
      'west_siyuan',
      'west_faculty_home',
      'west_hospital',
      'west_track',
      'west_gym',
    ],
  },
  {
    id: 'west_life',
    campus: 'west',
    name: '东西校生活圈线',
    description: '从荆园和超市旁经过致远楼与二食堂，穿过中轴到梅园、荷塘与一食堂。',
    color: '#257D84',
    waypointIds: [
      'west_jingyuan',
      'west_supermarket',
      'west_zhiyuan',
      'west_canteen2',
      'west_meiyuan',
      'west_lotus_pond',
      'west_canteen1',
    ],
  },
]

const BUILDING_BY_ID = new Map<string, CampusBuilding>(
  CAMPUS_BUILDINGS.map((b) => [b.id, b])
)

export function getBuildingById(id: string | null | undefined): CampusBuilding | null {
  if (!id) return null
  return BUILDING_BY_ID.get(id) ?? null
}

export function filterCampusBuildings(
  buildings: readonly CampusBuilding[],
  campus: CampusId,
  category: CategoryFilter = '全部',
  keyword = ''
): CampusBuilding[] {
  const normalizedKeyword = keyword.trim().toLowerCase()
  return buildings.filter((item) => {
    if (item.campus !== campus) return false
    if (category !== '全部' && item.category !== category) return false
    if (!normalizedKeyword) return true
    const haystack = `${item.name} ${item.alias} ${item.category} ${item.summary} ${item.tips} ${item.id}`.toLowerCase()
    return haystack.includes(normalizedKeyword)
  })
}

export interface NamedObjectLike {
  name?: string | null
  parent?: NamedObjectLike | null
}

export function findBuildingIdFromObject(
  object: NamedObjectLike | null | undefined
): string | null {
  let current: NamedObjectLike | null | undefined = object
  const visited = new Set<NamedObjectLike>()
  while (current && !visited.has(current)) {
    visited.add(current)
    const name = typeof current.name === 'string' ? current.name : ''
    if (name.startsWith(BLDG_PREFIX)) {
      const candidate = name.slice(BLDG_PREFIX.length).trim()
      if (BUILDING_BY_ID.has(candidate)) {
        return candidate
      }
    }
    current = current.parent
  }
  return null
}

export interface ViewportPoint {
  x: number
  y: number
  visible: boolean
}

export function projectPointToViewport(
  ndcX: number,
  ndcY: number,
  ndcZ: number,
  width: number,
  height: number
): ViewportPoint {
  if (
    !Number.isFinite(ndcX) ||
    !Number.isFinite(ndcY) ||
    !Number.isFinite(ndcZ) ||
    width <= 0 ||
    height <= 0
  ) {
    return { x: -9999, y: -9999, visible: false }
  }
  const inDepth = ndcZ >= -1 && ndcZ <= 1
  const x = (ndcX * 0.5 + 0.5) * width
  const y = (-ndcY * 0.5 + 0.5) * height
  const inBounds = x >= 24 && x <= width - 24 && y >= 20 && y <= height - 20
  return {
    x,
    y,
    visible: inDepth && inBounds,
  }
}

export interface ScreenLabelCandidate {
  id: string
  name: string
  x: number
  y: number
  priority: number
  selected?: boolean
}

export function resolveLabelCollisions<T extends ScreenLabelCandidate>(
  candidates: readonly T[],
  minGapX = 88,
  minGapY = 26,
  maxLabels = 14
): T[] {
  const sorted = [...candidates].sort((a, b) => {
    if (Boolean(a.selected) !== Boolean(b.selected)) {
      return a.selected ? -1 : 1
    }
    return b.priority - a.priority
  })

  const accepted: T[] = []
  for (const item of sorted) {
    if (accepted.length >= maxLabels && !item.selected) {
      continue
    }
    const overlaps = accepted.some(
      (other) =>
        Math.abs(other.x - item.x) < minGapX &&
        Math.abs(other.y - item.y) < minGapY
    )
    if (!overlaps || item.selected) {
      accepted.push(item)
    }
  }
  return accepted
}

function toVec3Tuple(val: unknown): [number, number, number] | null {
  if (Array.isArray(val) && val.length >= 3) {
    const x = Number(val[0])
    const y = Number(val[1])
    const z = Number(val[2])
    if (Number.isFinite(x) && Number.isFinite(y) && Number.isFinite(z)) {
      return [x, y, z]
    }
    return null
  }
  if (val && typeof val === 'object') {
    const obj = val as Record<string, unknown>
    const x = Number(obj.x)
    const y = Number(obj.y)
    const z = Number(obj.z)
    if (Number.isFinite(x) && Number.isFinite(y) && Number.isFinite(z)) {
      return [x, y, z]
    }
  }
  return null
}

function normalizeCameraPose(val: unknown): NormalizedCameraPose | undefined {
  if (!val || typeof val !== 'object') return undefined
  const obj = val as Record<string, unknown>
  const position = toVec3Tuple(obj.position ?? obj.pos)
  const target = toVec3Tuple(obj.target)
  if (!position || !target) return undefined
  const fov = obj.fov
  return { position, target, fov: typeof fov === 'number' && fov > 0 && fov < 180 ? fov : 42 }
}

export function normalizeCampusMetadata(
  raw: unknown,
  campus: CampusId
): NormalizedCampusMetadata {
  const empty: NormalizedCampusMetadata = {
    cameras: {},
    buildings: {},
    routes: [],
  }
  if (!raw || typeof raw !== 'object') return empty
  const root = raw as Record<string, unknown>
  const campusBlock =
    (root[campus] as Record<string, unknown> | undefined) ??
    ((root.campuses as Record<string, unknown> | undefined)?.[campus] as
      | Record<string, unknown>
      | undefined)
  if (!campusBlock || typeof campusBlock !== 'object') return empty

  const result: NormalizedCampusMetadata = {
    cameras: {},
    buildings: {},
    routes: [],
  }

  const rawBounds = campusBlock.bounds as Record<string, unknown> | undefined
  if (rawBounds && typeof rawBounds === 'object') {
    const min = toVec3Tuple(rawBounds.min)
    const max = toVec3Tuple(rawBounds.max)
    const center = toVec3Tuple(rawBounds.center)
    const size = toVec3Tuple(rawBounds.size)
    if (min && max && center && size) {
      result.bounds = { min, max, center, size }
    }
  }

  const rawCameras = campusBlock.cameras as Record<string, unknown> | undefined
  if (rawCameras && typeof rawCameras === 'object') {
    result.cameras.overview = normalizeCameraPose(rawCameras.overview)
    result.cameras.topdown = normalizeCameraPose(rawCameras.topdown)
  }

  const rawBuildings = campusBlock.buildings as Record<string, unknown> | undefined
  if (rawBuildings && typeof rawBuildings === 'object') {
    for (const [id, entry] of Object.entries(rawBuildings)) {
      if (!entry || typeof entry !== 'object') continue
      const item = entry as Record<string, unknown>
      const center = toVec3Tuple(item.center)
      if (!center) continue
      const labelAnchor =
        toVec3Tuple(item.labelAnchor) ?? [center[0], center[1] + 2, center[2]]
      const cameraTarget = toVec3Tuple(item.cameraTarget) ?? center
      const cameraPos =
        toVec3Tuple(item.cameraPos) ?? [
          center[0] + 18,
          center[1] + 14,
          center[2] + 18,
        ]
      result.buildings[id] = {
        center,
        labelAnchor,
        cameraPos,
        cameraTarget,
      }
    }
  }

  const rawRoutes = campusBlock.routes
  if (Array.isArray(rawRoutes)) {
    for (const r of rawRoutes) {
      if (!r || typeof r !== 'object') continue
      const obj = r as Record<string, unknown>
      const ptsRaw = Array.isArray(obj.points) ? obj.points : []
      const points = ptsRaw
        .map((p) => toVec3Tuple(p))
        .filter((p): p is [number, number, number] => p !== null)
      if (points.length >= 2) {
        result.routes.push({
          id: String(obj.id ?? obj.name ?? `route_${result.routes.length}`),
          name: String(obj.name ?? obj.id ?? '认路线'),
          description:
            typeof obj.description === 'string' ? obj.description : undefined,
          color: typeof obj.color === 'string' ? obj.color : undefined,
          points,
        })
      }
    }
  } else if (rawRoutes && typeof rawRoutes === 'object') {
    for (const [key, val] of Object.entries(rawRoutes)) {
      if (Array.isArray(val)) {
        const points = val
          .map((p) => toVec3Tuple(p))
          .filter((p): p is [number, number, number] => p !== null)
        if (points.length >= 2) {
          result.routes.push({ id: key, name: key, points })
        }
      } else if (val && typeof val === 'object') {
        const obj = val as Record<string, unknown>
        const ptsRaw = Array.isArray(obj.points) ? obj.points : []
        const points = ptsRaw
          .map((p) => toVec3Tuple(p))
          .filter((p): p is [number, number, number] => p !== null)
        if (points.length >= 2) {
          result.routes.push({
            id: String(obj.id ?? key),
            name: String(obj.name ?? key),
            description:
              typeof obj.description === 'string' ? obj.description : undefined,
            points,
          })
        }
      }
    }
  }

  return result
}
