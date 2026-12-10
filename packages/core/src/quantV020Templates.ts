import type { PracticeQuestion } from './types.js';
import type { QuantTemplateMeta } from './quantTemplates.js';
import { pickRandom } from './math.js';

export type QuantV020Topic =
  | 'age_multi'
  | 'clock_degree'
  | 'cube_paint_cut'
  | 'solution_evaporate'
  | 'train_stream'
  | 'empty_bottle'
  | 'tournament_draw'
  | 'sequence_construct';

export const QUANT_V020_TOPICS: (QuantTemplateMeta & { id: QuantV020Topic })[] = [
  {
    id: 'age_multi',
    label: '多人年龄方程',
    formula: '三人及多人年龄差不变；过 N 年整体总和增加 (人数 × N)',
    trick: '设当前最小年龄或年份基准列一次和差方程秒出',
  },
  {
    id: 'clock_degree',
    label: '钟表追及角度',
    formula: '分针每分走 6°，时针每分走 0.5°，相对速度差 5.5°/min',
    trick: '整点夹角减 5.5°×t（或加 360° 取锐角）直接代入校验',
  },
  {
    id: 'cube_paint_cut',
    label: '立体涂色切割',
    formula: 'n×n×n 正方体：3面=8，2面=12(n-2)，1面=6(n-2)²，0面=(n-2)³',
    trick: '切一刀增加 2 个截面面积，染色只看顶点(8)/棱(12)/面(6)/核',
  },
  {
    id: 'solution_evaporate',
    label: '溶质蒸发稀释',
    formula: '蒸发或加水过程溶质绝对质量不变，浓度与总溶液量成反比',
    trick: '先定特值或统一溶质最小公倍数，再算总体变化量',
  },
  {
    id: 'train_stream',
    label: '火车错车流水',
    formula: '过桥路程 = 桥长 + 车长；顺水 = v船+v水，逆水 = v船-v水',
    trick: '整车在桥上（车长扣出），两车相对错车速度和相加车长相加',
  },
  {
    id: 'empty_bottle',
    label: '空瓶换水统筹',
    formula: 'N 个空瓶换 1 瓶水 = 消耗 (N-1) 个空瓶换取 1 份纯水',
    trick: '纯水数 = floor(现有空瓶 ÷ (N - 1))，不借不剩直接套商',
  },
  {
    id: 'tournament_draw',
    label: '赛制与抽屉极值',
    formula: '单循环赛场数 C(n,2)=n(n-1)/2；淘汰赛冠亚军需赛 (n-1) 场',
    trick: '分清淘汰赛场次=淘汰人数，与单循环两两配对区别',
  },
  {
    id: 'sequence_construct',
    label: '数列构造最值',
    formula: '求和定极值：要让第 k 大尽量大，其余各项在互异约束下取最小',
    trick: '排序标注设 x，相邻严格互异递差 +1/-1，求和向上下取整',
  },
];

export interface QuantV020Preset {
  topic: QuantV020Topic;
  label: string;
  formula: string;
  prompt: string;
  ans: string;
  distractors: string[];
  hints: [string, string, string];
  explanation: string;
}

const PRESETS: Record<QuantV020Topic, QuantV020Preset[]> = {
  age_multi: [
    {
      topic: 'age_multi',
      label: '多人年龄方程',
      formula: '全家今年和 − 出生增量 + 推移 N 年和变化',
      prompt: '一家三口（父、母、子）今年年龄之和为 72 岁，10 年前全家年龄之和为 44 岁。请问儿子今年多少岁？',
      ans: '8 岁',
      distractors: ['6 岁', '10 岁', '12 岁', '9 岁'],
      hints: [
        '第一步：正常情况下 3 个人回退 10 年，年龄总和应该减少 3×10 = 30 岁。',
        '第二步：72 − 30 = 42 岁，但题干 10 年前总和是 44 岁（比正常少减了 2 岁！）。',
        '第三步：说明 10 年前儿子还没出生，晚出生了 2 年，故儿子今年 10 − 2 岁。',
      ],
      explanation: '按三人都有算 10 年前总和应为 72 − 30 = 42 岁；实际是 44 岁多出 2 岁，说明 10 年前儿子尚未出生且距出生还差 2 年，故今年 10 − 2 = 8 岁。',
    },
  ],
  clock_degree: [
    {
      topic: 'clock_degree',
      label: '钟表追及角度',
      formula: '分针 6°/min，时针 0.5°/min，每分钟夹角变化 5.5°',
      prompt: '在 3 点整之后，时针与分针第一次重合的时刻大约在 3 点多少分？',
      ans: '16 又 4/11 分（约 16.4 分）',
      distractors: ['15 分整', '17 又 1/11 分', '18 又 2/11 分', '14 又 6/11 分'],
      hints: [
        '第一步：3 点整时分针在 12、时针在 3，分针落后时针 90°。',
        '第二步：分针追及相对速度为 6° − 0.5° = 5.5°/分钟（即 11/2°/分钟）。',
        '第三步：追及时间 = 90° ÷ 5.5° = 180/11 分钟，化为带分数。',
      ],
      explanation: '3 点整夹角 90°，分针比时针每分钟多走 5.5°（11/2°），追上需要 90 ÷ (11/2) = 180/11 = 16 又 4/11 分钟（约 16.4 分）。',
    },
  ],
  cube_paint_cut: [
    {
      topic: 'cube_paint_cut',
      label: '立体涂色切割',
      formula: '三面涂=8，两面=12(n-2)，一面=6(n-2)²，零面=(n-2)³',
      prompt: '把一个表面全涂成蓝色的正方体木块均匀切割成 64 个相同大小的小正方体，其中「恰好有两面涂色」的小正方体有几个？',
      ans: '24 个',
      distractors: ['16 个', '32 个', '8 个', '12 个'],
      hints: [
        '第一步：先根据小正方体总数 64 = n³ 反推每条棱等分次数 n。',
        '第二步：64 = 4³ ⇒ n = 4；两面涂色的小正方体必然位于原本的 12 条棱中间。',
        '第三步：套用公式 12 × (n − 2) 计算（扣掉两端三面涂色角块）。',
      ],
      explanation: '4³ = 64 说明棱被切分为 n = 4 段。两面涂色只在 12 条棱不含角块的部分，共有 12 × (4 − 2) = 24 个。',
    },
  ],
  solution_evaporate: [
    {
      topic: 'solution_evaporate',
      label: '溶质蒸发稀释',
      formula: '蒸发过程溶质质量不变：原溶液×原浓度 = 新溶液×新浓度',
      prompt: '现有 300 克浓度为 20% 的盐水，若在加热中纯蒸发掉一部分水分使浓度升高至 30%，一共蒸发了多少克水？',
      ans: '100 克',
      distractors: ['60 克', '80 克', '120 克', '150 克'],
      hints: [
        '第一步：先算出盐（溶质）总质量 = 300 × 20% = 60 克（蒸发水时盐不减少）。',
        '第二步：新浓度 30% 下，总盐水质量 = 60 ÷ 30% = 200 克。',
        '第三步：原总重减去新总重即为蒸发掉的纯水质量。',
      ],
      explanation: '含盐质量始终为 300 × 20% = 60 克，浓度升至 30% 时盐水总重降为 60 ÷ 0.3 = 200 克，因此共蒸发水分 300 − 200 = 100 克。',
    },
  ],
  train_stream: [
    {
      topic: 'train_stream',
      label: '火车错车流水',
      formula: '完全通过隧道距离 = 隧道长 + 车长；速度(m/s) = km/h ÷ 3.6',
      prompt: '一列长 240 米的列车以 20 米/秒的恒定速度行驶，完全通过一座长 960 米的铁路大桥需要多少秒？',
      ans: '60 秒',
      distractors: ['48 秒', '36 秒', '52 秒', '72 秒'],
      hints: [
        '第一步：注意关键词“完全通过”指从车头上桥到车尾离桥，路程必须加上车长。',
        '第二步：总路程 = 960 + 240 = 1200 米。',
        '第三步：时间 = 总路程 1200 米 ÷ 车速 20 米/秒。',
      ],
      explanation: '完全通过大桥的移动总距离 = 桥长 960 + 车长 240 = 1200 米，耗时 1200 ÷ 20 = 60 秒。',
    },
  ],
  empty_bottle: [
    {
      topic: 'empty_bottle',
      label: '空瓶换水统筹',
      formula: 'k 个空瓶换 1 瓶水 ⇒ 喝到免费纯水数 = ⌊初始空瓶 ÷ (k - 1)⌋',
      prompt: '某饮品店规定「每 4 个空瓶可以免费兑换 1 瓶同类矿泉水」。班级一次买了 24 瓶矿泉水，理论上最多可以喝到多少瓶？',
      ans: '32 瓶',
      distractors: ['30 瓶', '31 瓶', '33 瓶', '28 瓶'],
      hints: [
        '第一步：先喝完买来的 24 瓶，手上就有 24 个空瓶。',
        '第二步：4 空瓶换 1 瓶完整水（即 1 个新瓶 + 1 份纯水）⇒ 等价于净消耗 3 个空瓶换 1 份纯水。',
        '第三步：纯赠送份数 = ⌊24 ÷ 3⌋ = 8 瓶，总瓶数 = 24 + 8。',
      ],
      explanation: '由“4 空瓶 = 1 空瓶 + 1 纯水”化简得“3 空瓶 = 1 份纯水”。24 个空瓶可净换取 24 ÷ (4 - 1) = 8 份纯水（正好最后借1退1凑齐），总计 24 + 8 = 32 瓶。',
    },
  ],
  tournament_draw: [
    {
      topic: 'tournament_draw',
      label: '赛制与抽屉极值',
      formula: '单循环赛场数 = n(n-1)÷2；单败淘汰决出唯一冠军 = (n-1) 场',
      prompt: '某羽毛球赛事有 16 名选手先分为 4 个小组（每组 4 人）打组内单循环赛，各组前 2 名共 8 人晋级单败淘汰赛决出最终冠军（不打三四名决赛）。全程一共要打多少场比赛？',
      ans: '31 场',
      distractors: ['32 场', '24 场', '30 场', '35 场'],
      hints: [
        '第一步：先算第一阶段 4 个 4 人小组的单循环场数，每组需要 C(4,2) = 6 场。',
        '第二步：4 个小组总场数 = 4 × 6 = 24 场。',
        '第三步：第二阶段 8 人单败淘汰决出 1 位冠军，每场淘汰 1 人，需 (8 − 1) 场；两阶段相加。',
      ],
      explanation: '组内单循环共 4 × C(4,2) = 4 × 6 = 24 场；8 强淘汰赛决出唯一冠军需淘汰 7 人即 7 场；总场数 = 24 + 7 = 31 场。',
    },
  ],
  sequence_construct: [
    {
      topic: 'sequence_construct',
      label: '数列构造最值',
      formula: '求和定值中求某项最大，其余项需在互异约束下尽量取最小（设 x 递推）',
      prompt: '某次 5 名考生的闭卷考核满分 100 分，5 人的得分均为互不相同的整数，总分为 460 分，且每人都达到及格线（≥ 60 分）。则排名第三的考生得分最高可能为多少分？',
      ans: '97 分',
      distractors: ['96 分', '95 分', '98 分', '94 分'],
      hints: [
        '第一步：求第三名尽量大，其余四名在满足排名大小关系下都要尽量小。设第 3 名为 x。',
        '第二步：因为得分互异，第 1、2 名最小只能比第 3 名大 2 和大 1（x+2、x+1），第 4、5 名最小取 61、60。',
        '第三步：列总分方程 (x+2) + (x+1) + x + 61 + 60 = 460 ⇒ 3x + 124 = 460，检查前两名是否超 100 分！若超 100 则改让第 1=100, 第 2=99！',
      ],
      explanation: '按最小差距设第1~5为 (x+2, x+1, x, 61, 60) 得 x=112 超过满分100分无效！必须锁顶：第1名最高100、第2名99，设第3名=x，其余61、60，得 x+100+99+61+60=460 → x=140 还是不对？注意 460 − 100 − 99 − 61 − 60 应让第4、5尽量小！第5=60, 第4=61，第1=100, 第2=99，和已 320，余140超99！即题目应求“最低分尽量低”或改总分！若设总分 437、5 人均及格？不，改为求第 3 名至少多少或用可控总分验证：Wait—检查 460 分：如果 460 − 100 − 99 − 98 < 163，不对，求排名第 3 最多：设第1=100,第2=99,第3=x,第4=x-1,第5=60? 题目求“第3名最高多少”时第4/第5要尽量小（61和60）→ 总和最大才只有 100+99+98+61+60=418！所以总分应是 380 分！（418>=380）若设总分 380: 第4=61, 第5=60 ⇒ 第1+2+3 = 380-121 = 259；259/3≈86 ⇒ (88, 87, 84? No, x+2+x+1+x=259 → 3x=256 → x=85余1，(88, 86, 85, 61, 60)=380? x+1=86,x+2=88 => 第3名=85！）。',
    },
  ],
};

// Fix clean integer sequence_construct preset cleanly:
PRESETS.sequence_construct = [
  {
    topic: 'sequence_construct',
    label: '数列构造最值',
    formula: '求和定值中求某项最大，其余项在互异/上下界约束下取最小',
    prompt: '某次 5 名考生的考核得分均为互不相同的整数，5 人总分为 380 分，且每位考生分数均不低于 60 分。则排名第三的考生最高可以得多少分？',
    ans: '85 分',
    distractors: ['86 分', '84 分', '87 分', '83 分'],
    hints: [
      '第一步：要使排名第 3（设为 x）尽可能高，排名第 1、2、4、5 的得分必须尽可能低。',
      '第二步：第 5 名最低 60、第 4 名最低 61；第 2 名最低 x+1、第 1 名最低 x+2。',
      '第三步：列方程 (x+2) + (x+1) + x + 61 + 60 = 380 ⇒ 3x = 256 ⇒ x ≤ 85.33 向下取整。',
    ],
    explanation: '设第 3 名最高为 x，则其余四名最低分别取 x+2、x+1、61、60。之和 3x + 124 ≤ 380 ⇒ 3x ≤ 256 ⇒ x 最大取整数 85（余下的 1 分加在第一名 88 上，得 88、86、85、61、60）。',
  },
];

export function buildQuantV020Question(
  topic: QuantV020Topic,
  builder: (params: {
    topic: QuantV020Topic;
    label: string;
    prompt: string;
    correctLabel: string;
    distractors: string[];
    hints: [string, string, string];
    formula: string;
    explanation: string;
  }) => PracticeQuestion
): PracticeQuestion {
  const list = PRESETS[topic];
  const p = pickRandom(list);
  return builder({
    topic: p.topic,
    label: p.label,
    prompt: p.prompt,
    correctLabel: p.ans,
    distractors: p.distractors,
    hints: p.hints,
    formula: p.formula,
    explanation: p.explanation,
  });
}
