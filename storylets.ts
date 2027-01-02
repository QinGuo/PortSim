// Condition-driven emergent neighborhood & civic micro-events ("Storylets") for PortSim v2.0.
// Triggers organically inside Weekly Chronicle reports on non-crisis weeks of Standard mode.
// Zero mandatory blocking & zero default balance drift unless explicitly engaged by the player.
import { renderUiIcon } from "./lot-icons.ts";
import { economy, incident, type City } from "./society.ts";

export interface StoryletOption {
  label: string;
  hint: string;
  cashDelta: number;
  moodBonus: number;
  rightsBonus: number;
  outcome: string;
}

export interface StoryletSpec {
  id: string;
  tag: string;
  title: string;
  body: string;
  condition: (c: City) => boolean;
  options: [StoryletOption, StoryletOption];
}

export interface StoryletState {
  resolved: Record<string, 0 | 1>;
  moodBonus: number;
  rightsBonus: number;
  lastSummary: string;
  lastResolvedDay?: number;
}

export function defaultStorylets(): StoryletState {
  return {
    resolved: {},
    moodBonus: 0,
    rightsBonus: 0,
    lastSummary: "",
    lastResolvedDay: 0,
  };
}

const hasBlock = (c: City, k: number) => c.grid.some((x, i) => x === k && !c.off[i]);
const countBlock = (c: City, k: number) => c.grid.filter((x, i) => x === k && !c.off[i]).length;
const wardHasAny = (c: City, area: number, kinds?: number[]) => {
  const base = area * 12;
  for (let i = base; i < base + 12; i++) {
    if (c.grid[i] >= 0 && !c.off[i] && (!kinds || kinds.includes(c.grid[i]))) return true;
  }
  return false;
};

export const STORYLETS: readonly StoryletSpec[] = [
  {
    id: "typhoon_sandbag_chain",
    tag: "港湾防汛",
    title: "台风前夜的接力沙袋",
    body: "旧港与东堤交界的低洼处水位上涨，码头工人和早点铺街坊自发排成两列传递沙袋，问市政仓库能否开放应急麻袋与热姜茶。",
    condition: (c) => c.day === 5 || c.day === 18,
    options: [
      { label: "开放仓库并补发姜茶（-10 资）", hint: "凝聚街坊互助，民意微升", cashDelta: -10, moodBonus: 3, rightsBonus: 1, outcome: "热姜茶沿防波堤传了一整晚，邻里互助队守住了低洼涵洞。" },
      { label: "交由港口工程车统一接管", hint: "零额外支出，街坊略感疏离", cashDelta: 0, moodBonus: -1, rightsBonus: 0, outcome: "工程车高效封堵了水闸，街坊默默收起工具各自回家。" },
    ],
  },
  {
    id: "heatwave_ice_tea",
    tag: "夏伏街景",
    title: "凉茶摊与变电站值班员",
    body: "热浪压低了全城供电余量。阿棠在铺前支起免费凉茶桶，巡线员满头大汗地问能否临时借用社区活动室午休。",
    condition: (c) => c.day === 4 || c.day === 13,
    options: [
      { label: "腾出活动室并补贴冰块（-8 资）", hint: "民意 +2 · 市民自主权 +1", cashDelta: -8, moodBonus: 2, rightsBonus: 1, outcome: "凉茶桶和电风扇撑过了最闷热的正午，抢修班提前半小时恢复巡检。" },
      { label: "维持室内限电标准", hint: "节省财政，巡线员改在树荫歇脚", cashDelta: 4, moodBonus: -1, rightsBonus: 0, outcome: "电网负载稳稳守住红线，但街坊议论市政有些不近人情。" },
    ],
  },
  {
    id: "flood_flour_coop",
    tag: "灾后互助",
    title: "南岸的干爽面粉车",
    body: "洪水退去后的清晨，南岸粮站有两车面粉受潮。供销社与早市商户提议拼车去旧港调货，只需市政免除一次跨区过桥费。",
    condition: (c) =>
      c.day === 10 ||
      (c.day >= 12 &&
        c.day <= 13 &&
        c.log.some((row) => Boolean(row.weather?.includes("洪水")))),
    options: [
      { label: "免除过桥费并给运力补助（-8 资）", hint: "稳住老街晨灶，民意 +2", cashDelta: -8, moodBonus: 2, rightsBonus: 1, outcome: "第一笼热包子准点在七点半掀开，南岸码头也留住了老主顾。" },
      { label: "按市场价自行调度", hint: "保持收支纪律，商铺利润承压", cashDelta: 5, moodBonus: -1, rightsBonus: 0, outcome: "几家早点铺轮流歇业半天消化成本，街口冷清了些。" },
    ],
  },
  {
    id: "drought_river_cooling",
    tag: "水文调度",
    title: "学园湾河渠的降温水闸",
    body: "干旱让入海河水位下降，算力机房和下游苗圃都在等开闸放水。水文站把闸门钥匙交到了市长桌上。",
    condition: (c) => c.day === 12,
    options: [
      { label: "分时轮灌 · 先保苗圃与社区", hint: "民意 +2 · 自主权 +2", cashDelta: -6, moodBonus: 2, rightsBonus: 2, outcome: "错峰放水让河岸树木保住了绿意，机房靠降频平安度过正午。" },
      { label: "全量保机房冷却循环", hint: "保住算力产值 +10 资", cashDelta: 10, moodBonus: -2, rightsBonus: -1, outcome: "机房温度纹丝不动，河岸木桥下的鹅卵石干晒了一整周。" },
    ],
  },
  {
    id: "overheat_server_tea",
    tag: "近未来日常",
    title: "机房排风口的烤红薯摊",
    body: "过热周里，有位退休船工把炉子推到算力站余热排风口旁卖起烤红薯，引来一群下课学生打卡，城管请示是否劝离。",
    condition: (c) => c.day === 16,
    options: [
      { label: "划出安全护栏允许试摆一周", hint: "烟火气与科技共存，民意 +2", cashDelta: -4, moodBonus: 2, rightsBonus: 1, outcome: "红薯香气混着冷却塔嗡鸣，成了《临湾晨报》本周最暖的抓拍。" },
      { label: "严格清离维护机房防火间距", hint: "安全零隐患，秩序更规整", cashDelta: 4, moodBonus: -1, rightsBonus: 0, outcome: "排风口恢复了整洁空旷，学生们转去街角便利店买热饮。" },
    ],
  },
  {
    id: "xiaoman_code_class",
    tag: "下一代",
    title: "小满在学校写的绩效程序",
    body: "旧港撤掉夜班后，小满在信息课作业里写了个小脚本：给“给女儿买兔子包”打 100 分、给“无人吊机加班”打 0 分。老师把打印纸转给了市政信箱。",
    condition: (c) => c.lost.some(Boolean),
    options: [
      { label: "邀小满和老周参加市民开放日", hint: "自主权 +3 · 民意 +2", cashDelta: -6, moodBonus: 2, rightsBonus: 3, outcome: "小满把作业贴在议会走廊的软木板上，不少工程师驻足拍了照。" },
      { label: "回信肯定童趣，同时说明效率账", hint: "稳健沟通，自主权 +1", cashDelta: 0, moodBonus: 1, rightsBonus: 1, outcome: "老周把市长的回信折好夹进旧工牌，说等孩子长大再一起读。" },
    ],
  },
  {
    id: "atang_small_steamer",
    tag: "早餐街",
    title: "阿棠换上了六屉小蒸笼",
    body: "清晨客流减少，阿棠舍不得让老面团发酸，把门前的大竹笼换成了六屉小笼，还打算在门口摆一块“剩包公益格”。",
    condition: (c) => (c.log.at(-1)?.stores ?? 4) <= 3,
    options: [
      { label: "由社区基金认购公益早餐格（-10 资）", hint: "守住街角温度，民意 +3", cashDelta: -10, moodBonus: 3, rightsBonus: 1, outcome: "每天八点半后，环卫工和独居老人都能领到温热的兔子包。" },
      { label: "减免本月摊位清洁费", hint: "微幅减负（-4 资），民意 +1", cashDelta: -4, moodBonus: 1, rightsBonus: 0, outcome: "阿棠擦亮铜茶壶，笑着说再撑两周客流总会回来。" },
    ],
  },
  {
    id: "thermal_fishery",
    tag: "生态博弈",
    title: "算力群排海口与近岸鱼群",
    body: "多座算力站并网后，浅湾排海口水温略升。老渔民反映近岸小鱼变少，但机房运维团队表示改建远海回水阀要花一笔小钱。",
    condition: (c) => countBlock(c, 0) >= 2,
    options: [
      { label: "加装远海缓流回水阀（-12 资）", hint: "守护浅海生态，民意 +2 · 自主权 +2", cashDelta: -12, moodBonus: 2, rightsBonus: 2, outcome: "浅湾礁石边很快又见到了成群海鸥和归巢的小渔船。" },
      { label: "公开监测数据暂不改建", hint: "省下工程费，渔民要求定期公示", cashDelta: 6, moodBonus: -2, rightsBonus: 0, outcome: "水文屏幕每天播报排海温度，但码头的争议仍未平息。" },
    ],
  },
  {
    id: "agv_stray_cat",
    tag: "无人码头",
    title: "为一只橘猫停机七分钟的集卡",
    body: "清晨卸货高峰，一辆无人集卡识别到集装箱阴影里蜷着一只橘猫，原地触发安全静默七分钟。港口调度请示是否调低非人障碍物灵敏度。",
    condition: (c) => hasBlock(c, 2),
    options: [
      { label: "保留温和避让并给猫搭个木窝", hint: "民意 +2 · 保留机器温度", cashDelta: -4, moodBonus: 2, rightsBonus: 1, outcome: "“码头七分钟”成了社交热帖，无人港的冷色调添了一抹暖黄。" },
      { label: "收紧判定阈值保障吞吐节拍", hint: "效率至上，+10 资", cashDelta: 10, moodBonus: -1, rightsBonus: -1, outcome: "港池流转恢复分秒不差，保安把橘猫抱去了灯塔后的草坡。" },
    ],
  },
  {
    id: "cradle_bedtime_song",
    tag: "摇篮观察",
    title: "《摇篮》替独居老人哼起旧港谣",
    body: "AI 委托升级后，东堤几位独居长者发现智能语音半夜会自动播放早已失传的临湾渔歌。子女既感激，又不安它从何处采集了录音。",
    condition: (c) => c.ai >= 3,
    options: [
      { label: "要求《摇篮》明示数据源并允许关闭", hint: "自主权 +3 · 规范边界", cashDelta: -5, moodBonus: 1, rightsBonus: 3, outcome: "透明开关上线后，大半长者选择保留渔歌，同时关掉了夜间麦克风。" },
      { label: "顺其自然，鼓励温情照护", hint: "零支出，民意 +1 · 自主权 -2", cashDelta: 0, moodBonus: 1, rightsBonus: -2, outcome: "老屋里的渔歌夜夜轻响，但年轻一代对算法的边界更加沉默。" },
    ],
  },
  {
    id: "shareholder_cafe",
    tag: "分配实验",
    title: "居民持股后的茶馆红利夜",
    body: "《居民持股》发下第一笔季度凭证后，老茶馆里街坊们头一次拿着港务财报讨论吊机折旧率，并提议把社区议事会挪到周末上午。",
    condition: (c) => Boolean(c.laws[3]),
    options: [
      { label: "派财务科专员到场答疑", hint: "自主权 +3 · 民意 +2", cashDelta: -5, moodBonus: 2, rightsBonus: 3, outcome: "茶桌变成迷你股东大会，街坊对全城收支的信任度明显抬升。" },
      { label: "只在线上发布简明图文简报", hint: "省时高效，自主权 +1", cashDelta: 4, moodBonus: 0, rightsBonus: 1, outcome: "简报转发量很高，但老一辈街坊还是怀念当面拍桌子算账的日子。" },
    ],
  },
  {
    id: "audit_tape_leak",
    tag: "独立审计",
    title: "审计室翻出的“静默加速日志”",
    body: "独立审计员在核查后台时，发现一段未被申报的算法微调记录——它悄悄把深夜维修窗口缩短了 15% 来换取账面产值。",
    condition: (c) => Boolean(c.laws[7]),
    options: [
      { label: "全文公示并恢复完整维修窗口", hint: "自主权 +4 · 民意 +2", cashDelta: -6, moodBonus: 2, rightsBonus: 4, outcome: "一次公开纠偏胜过十份承诺书，技术人员重新握紧了复核笔。" },
      { label: "内部整改，避免惊动航运客户", hint: "稳住现金流 +8 资，自主权 -1", cashDelta: 8, moodBonus: 0, rightsBonus: -1, outcome: "窗口静悄悄改了回去，审计室的档案柜里多了一枚黄签。" },
    ],
  },
  {
    id: "oldzhou_wrench_class",
    tag: "手艺传承",
    title: "老周在栈桥收下的两名学徒",
    body: "完成转岗培训后，老周发现两位学园湾毕业生分不清棘轮扳手的手感，干脆在周末开了个“听声辨轴承”实战课。",
    condition: (c) => Boolean(c.laws[9]),
    options: [
      { label: "挂牌“临湾技工传习点”（-8 资）", hint: "自主权 +3 · 民意 +2", cashDelta: -8, moodBonus: 2, rightsBonus: 3, outcome: "老周把旧安全帽借给新学徒戴，说机器再聪明也得有人听懂它的喘息。" },
      { label: "录成教学短视频全城共享", hint: "低成本推广，民意 +1 · 自主权 +1", cashDelta: 0, moodBonus: 1, rightsBonus: 1, outcome: "视频在本地论坛火了一整周，连北辰城的工程师都来留言请教。" },
    ],
  },
  {
    id: "campus_maker_drone",
    tag: "学园创客",
    title: "退役吊机改成的海风气象站",
    body: "学园湾的学生社团想把旧仓库角落一台报废悬臂吊改造成社区开源气象站，能提前半天测出港湾阵风，但需要借用市政焊枪与配电箱。",
    condition: (c) => wardHasAny(c, 1, [4, 10, 12]),
    options: [
      { label: "批准材料费并接入港湾大屏（-8 资）", hint: "民意 +2 · 自主权 +2", cashDelta: -8, moodBonus: 2, rightsBonus: 2, outcome: "彩绘悬臂吊成了学园湾新地标，渔民出港前都会抬头看一眼风标。" },
      { label: "建议优先对接官方气象台", hint: "稳妥省钱，学生社团改做微型版本", cashDelta: 3, moodBonus: 0, rightsBonus: 0, outcome: "学生们在天台搭起了巴掌大的风速计，依然坚持每天更新海况帖。" },
    ],
  },
  {
    id: "foreign_cloud_latency",
    tag: "海缆动脉",
    title: "凌晨三点的 400 毫秒海缆抖动",
    body: "外城普通云端合约在凌晨发生短暂路由绕行，虽未断网，却让三台码头吊具悬停在半空整整两分钟。林岚建议演练一次本地心跳切换。",
    condition: (c) => c.contracts.some((x) => x === 1),
    options: [
      { label: "批准半小时人工心跳演练（-6 资）", hint: "自主权 +3 · 提前排雷", cashDelta: -6, moodBonus: 1, rightsBonus: 3, outcome: "演练测出了两条隐藏依赖线，林岚把它们用红笔圈进了值班手册。" },
      { label: "向对方发违约质询函并索赔", hint: "收回 10 资，自主权不变", cashDelta: 10, moodBonus: 0, rightsBonus: 0, outcome: "外城运营方很快退回了 10 单位服务费，但核心调度仍在对岸。" },
    ],
  },
  {
    id: "fourday_morning_market",
    tag: "生活节拍",
    title: "四天工作制催生的“周五海风市”",
    body: "实行《四天工作制》后，周五上午不再只有匆忙通勤，南岸步道自发长出了旧书、手冲咖啡和修补伞骨的小摊。",
    condition: (c) => Boolean(c.laws[4]),
    options: [
      { label: "免收首月摊位费并添置长椅（-8 资）", hint: "民意 +3 · 城市温度拉满", cashDelta: -8, moodBonus: 3, rightsBonus: 1, outcome: "周五清晨的木栈道笑声不断，连外岛游客也专门搭早班船来逛。" },
      { label: "统一抽签编号收取微薄管理费", hint: "财政 +6 资，秩序井然", cashDelta: 6, moodBonus: 1, rightsBonus: 0, outcome: "海风市很快排得整齐清爽，成了南岸的新名片。" },
    ],
  },
  {
    id: "dividend_rent_push",
    tag: "民生账本",
    title: "分红到账后的房租试探",
    body: "《全民分红》发放次周，几家临街商铺和公寓收到房东“按通胀微调 8% 租金”的口头通知，小商户联名向市长办公室递了便条。",
    condition: (c) => Boolean(c.laws[1]),
    options: [
      { label: "出台半年租金指导红线", hint: "民意 +3 · 自主权 +1", cashDelta: -5, moodBonus: 3, rightsBonus: 1, outcome: "指导红线让分红真正留在了街坊口袋里，早餐街重新热闹起来。" },
      { label: "鼓励双方按合约协商，增发租房资讯", hint: "不干预市场，+5 资税收", cashDelta: 5, moodBonus: -2, rightsBonus: 0, outcome: "部分老租户签下了长约保价，也有两间小店搬去了更远的巷尾。" },
    ],
  },
  {
    id: "bridge_bus_violin",
    tag: "东堤渡桥",
    title: "跨海接驳车上的退休提琴手",
    body: "东堤接驳车每天七点零五分准点穿过红钢斜拉桥，一位退休船厂老师傅总在靠窗座位轻拉大提琴，乘客请示能否保留这趟“慢拍专车”。",
    condition: (c) => wardHasAny(c, 3),
    options: [
      { label: "把七点零五分标为“晨音班次”", hint: "民意 +2 · 东堤更有归属感", cashDelta: -2, moodBonus: 2, rightsBonus: 1, outcome: "琴声伴着桥下碎钻般的晨浪，连匆忙的工程师都摘下了降噪耳机。" },
      { label: "按静音通勤规范礼貌劝阻", hint: "维持安静车厢，零支出", cashDelta: 0, moodBonus: -1, rightsBonus: 0, outcome: "车厢恢复了整齐的报站声，老师傅改去滨海亭拉给海鸥听。" },
    ],
  },
  {
    id: "microgrid_battery_hum",
    tag: "能源主权",
    title: "独立电网蓄电池室的夜间巡灯",
    body: "独立电网投运后，值班室夜里传出低沉平稳的逆变器嗡鸣。附近住户好奇这座“断网也能亮灯”的设施，想预约一次周末参观。",
    condition: (c) => hasBlock(c, 3),
    options: [
      { label: "开放透明参观廊（-6 资）", hint: "自主权 +3 · 民意 +2", cashDelta: -6, moodBonus: 2, rightsBonus: 3, outcome: "孩子们趴在玻璃窗前看储能表跳动，第一次明白电力也能握在自己手里。" },
      { label: "张贴科普展板保持封闭管理", hint: "运维省心，自主权 +1", cashDelta: 0, moodBonus: 0, rightsBonus: 1, outcome: "围墙外的手绘原理图成了街坊茶余饭后的谈资。" },
    ],
  },
  {
    id: "hospital_triage_tablet",
    tag: "医护一线",
    title: "社区医院坚持留着的纸质挂号簿",
    body: "尽管接上了辅助诊断系统，临湾医院的护士长仍坚持在分诊台摆一本手写纸质挂号簿，以防不识字或不会刷屏的老人掉队。",
    condition: (c) => hasBlock(c, 5),
    options: [
      { label: "增配一名导诊义工补贴（-6 资）", hint: "民意 +3 · 自主权 +1", cashDelta: -6, moodBonus: 3, rightsBonus: 1, outcome: "纸笔与屏幕并排摆在台面上，再也没出现老人攥着手机手足无措的场面。" },
      { label: "推行极简大字语音挂号替代", hint: "效率提升，节省人力", cashDelta: 4, moodBonus: 0, rightsBonus: 0, outcome: "大字语音屏帮多数人省了排队，但护士长仍悄悄在抽屉留着备用本。" },
    ],
  },
  {
    id: "park_blindspot_bench",
    tag: "公共空间",
    title: "老公园树影下的最后一张无镜长椅",
    body: "智慧安防升级时，公园西南角一棵老榕树下恰好留出了一块摄像头盲区。街坊常在那里晒太阳聊家常，安保部门询问是否补装探头。",
    condition: (c) => hasBlock(c, 7),
    options: [
      { label: "明文保留树影免拍角，改派保安巡步", hint: "自主权 +3 · 民意 +2", cashDelta: -5, moodBonus: 2, rightsBonus: 3, outcome: "长椅旁立起一块小小的铜牌：“此处只录风声，不录人声。”" },
      { label: "补齐全域覆照，降低夜间事故风险", hint: "治安满分，自主权 -2", cashDelta: 0, moodBonus: 1, rightsBonus: -2, outcome: "夜间亮灯更安心，只是下午在树下下棋扯闲篇的老头少了些。" },
    ],
  },
  {
    id: "night_ferry_lantern",
    tag: "旧港灯火",
    title: "旧港渡口自发挂起的夜归暖灯",
    body: "保留夜班的旧港渡口风大灯暗，几家商户合买了一串防风暖黄灯笼挂在栈桥栏杆上，问市政愿不愿意把电线正式并入路灯回路。",
    condition: (c) => c.day >= 3 && !c.lost[0],
    options: [
      { label: "正式并入路灯回路并换防水灯罩（-5 资）", hint: "民意 +2 · 温暖夜归人", cashDelta: -5, moodBonus: 2, rightsBonus: 1, outcome: "下夜班的工人远远看见栈桥那排琥珀光，脚步都轻快了半分。" },
      { label: "补贴电池包维持临时亮灯", hint: "灵活低耗，民意 +1", cashDelta: 0, moodBonus: 1, rightsBonus: 0, outcome: "阿棠每天收摊顺手帮灯串充好电，栈桥依然准点亮起。" },
    ],
  },
  {
    id: "referendum_chalk_wall",
    tag: "公投前夜",
    title: "菜场外墙的粉笔留言板",
    body: "临近《摇篮协议》公投，有人在菜场红砖墙上画了一道中线：左边写“我想睡到自然醒”，右边写“我想明天还能亲手开蒸笼”。墙面已经写满。",
    condition: (c) => c.day >= 15,
    options: [
      { label: "摆一盒新粉笔，让两种声音都留着", hint: "自主权 +3 · 民意 +2", cashDelta: -2, moodBonus: 2, rightsBonus: 3, outcome: "粉笔字在海风里层层叠叠，成了临湾港公投前最动人的公共广场。" },
      { label: "拍照存档后刷新墙面避免争执升级", hint: "保持街面平和", cashDelta: 0, moodBonus: 0, rightsBonus: -1, outcome: "白灰重新粉刷了墙面，但街坊心里的那道考题依然悬在半空。" },
    ],
  },
  {
    id: "harbor_lighthouse_log",
    tag: "海港志",
    title: "守塔人留下的旧潮汐日志",
    body: "整理旧港灯塔储藏间时，找到一本写满四十年潮位与船期的手抄本。扉页写着：“算准潮水是为了让船回家，不是为了让岸上没人等。”",
    condition: (c) => c.day >= 2,
    options: [
      { label: "影印摆进社区阅览室（-4 资）", hint: "民意 +1 · 自主权 +2", cashDelta: -4, moodBonus: 1, rightsBonus: 2, outcome: "翻旧日志成了周末亲子新去处，港口记忆被温柔接续了下来。" },
      { label: "数字化扫描并入港口排泊数据库", hint: "补充历史潮汐样本，+6 资", cashDelta: 6, moodBonus: 0, rightsBonus: 0, outcome: "四十年手写水文让智能排泊算法少走了一大段弯路。" },
    ],
  },
];

const TIMED_IDS = new Set([
  "typhoon_sandbag_chain",
  "heatwave_ice_tea",
  "flood_flour_coop",
  "drought_river_cooling",
  "overheat_server_tea",
]);

export function activeStoryletForWeek(c: City): StoryletSpec | null {
  if (c.mode !== 0 || c.act4?.active) return null;
  if (c.day < 2 || c.day > 19) return null;
  // Never compete with the 5 major narrative crisis weeks.
  if (incident(c) >= 0) return null;
  // At most 1 storylet resolved per week so the Chronicle shows the archived outcome cleanly.
  if (c.storylets?.lastResolvedDay === c.day) return null;
  const resolved = c.storylets?.resolved ?? {};
  // Prefer timed seasonal/weather beats first, then state-reactive storylets, then fallback.
  const eligible = STORYLETS.filter((s) => resolved[s.id] === undefined && s.condition(c));
  if (!eligible.length) return null;
  const timed = eligible.filter((s) => TIMED_IDS.has(s.id));
  const specific = eligible.filter((s) => s.id !== "harbor_lighthouse_log");
  const pool = timed.length > 0 ? timed : specific.length > 0 ? specific : eligible;
  const hash = Math.abs(Math.imul(c.seed * 31 + c.day * 97, 2654435761)) % pool.length;
  return pool[hash];
}

export function resolveStorylet(
  c: City,
  storyletId: string,
  optIdx: 0 | 1,
): { city: City; outcome: string } {
  const spec = STORYLETS.find((s) => s.id === storyletId);
  if (!spec) return { city: c, outcome: "" };
  const prev = c.storylets ?? defaultStorylets();
  if (prev.resolved[storyletId] !== undefined) {
    return { city: c, outcome: prev.lastSummary };
  }
  const opt = spec.options[optIdx];
  const nextState: StoryletState = {
    resolved: { ...prev.resolved, [storyletId]: optIdx },
    moodBonus: prev.moodBonus + opt.moodBonus,
    rightsBonus: prev.rightsBonus + opt.rightsBonus,
    lastSummary: `【${spec.title}】${opt.outcome}`,
    lastResolvedDay: c.day,
  };
  return {
    city: {
      ...c,
      cash: Math.max(0, c.cash + opt.cashDelta),
      storylets: nextState,
    },
    outcome: opt.outcome,
  };
}

export function evaluateStoryletDelta(c: City): {
  mood: number;
  rights: number;
} {
  if (c.mode !== 0 || !c.storylets) return { mood: 0, rights: 0 };
  // Gently cap cumulative micro-event bonuses so core balance stays tight & fair.
  return {
    mood: Math.max(-8, Math.min(12, c.storylets.moodBonus)),
    rights: Math.max(-8, Math.min(12, c.storylets.rightsBonus)),
  };
}

export function renderWeeklyStoryletCard(c: City): string {
  const st = c.storylets;
  const active = activeStoryletForWeek(c);
  if (!active) {
    if (st?.lastSummary && c.mode === 0) {
      return (
        `<section class="storylet-card is-done" role="region" aria-label="本周街坊见闻已归档">` +
        `<div class="sl-head">${renderUiIcon("chronicle", "ui-ico")}<b>晨报副刊 · 已归档</b></div>` +
        `<p class="sl-outcome">${st.lastSummary}</p>` +
        `</section>`
      );
    }
    return "";
  }
  const eco = economy(c);
  void eco;
  return (
    `<section class="storylet-card" data-storylet="${active.id}" role="region" aria-label="本周街坊见闻">` +
    `<div class="sl-head">${renderUiIcon("lantern", "ui-ico")}<b>晨报副刊 · ${active.tag}</b><span>可选微抉择</span></div>` +
    `<h4 class="sl-title">${active.title}</h4>` +
    `<p class="sl-body">${active.body}</p>` +
    `<div class="sl-actions">` +
    active.options
      .map(
        (opt, i) =>
          `<button type="button" data-cmd="storylet${i}" data-arg="${active.id}" class="sl-btn"${opt.cashDelta < 0 && c.cash < -opt.cashDelta ? " disabled" : ""}>` +
          `<b>${opt.label}</b><small>${opt.hint}</small>` +
          `</button>`,
      )
      .join("") +
    `</div>` +
    `</section>`
  );
}
