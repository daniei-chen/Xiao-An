import assert from 'node:assert/strict';
import test from 'node:test';
import {
  STROOP_COLORS,
  createFlashMemoryTargets,
  createStroopTrial,
  createWordSpotPuzzle,
  generateDataAnalysisQuestion,
} from '../dist/esm/index.js';

/* ============================================================================
 * 生成器健壮性回归门禁
 * ----------------------------------------------------------------------------
 * 1. 资料分析：SUB_METRICS 四项全部以「其中」开头，而问句把年份直接贴在它前面，
 *    于是必然输出「问：2024年其中软件与信息服务业占…」——句子被年份截断，读不通。
 *    修复前 material 模式下 base_share 的问句 100% 带病，formula 题干
 *    「求 2024 年其中…」同样带病；frac_lt_one 的问句是跨句子悬空的「其中」。
 *    share_diff 的「与上年相比，其中…」是合法插入语，必须原样保留（反向夹具）。
 * 2. 文字找茬 size=0：total=0 → randInt(0,-1) 归一后返回 -1（targetIndex 落到
 *    cells[-1]，判分永远不可能命中）或 0（空棋盘不可玩），全部静默。
 * 3. 瞬间记忆 targetCount：slice(0,-1) 少给一个、17→16 少给一个，与请求数量不符且无提示。
 * 4. 斯特鲁普 options 曾直接返回 STROOP_COLORS 本体：任何一次原地排序/交换都会
 *    永久污染全局颜色表，后续所有试验跟着变。
 * 5. 反向夹具：只改问句措辞，答案必须仍可由表格/题干独立重算（容差 0.15 个百分点）。
 * ========================================================================== */

const YEAR = 2025; // 生成器固定 year=2025，基期问句里出现的是 2024

// 与生成器内部的 SUB_METRICS（去掉「其中」前缀）和 METRICS 独立维护：
// 这里写的是「人读得通」的那份名单，不复用源码常量，避免同源错误。
const SUB_METRIC_NAMES = [
  '软件与信息服务业',
  '新能源汽车出口',
  '线上实物商品零售',
  '专精特新企业产值',
];
const METRIC_NAMES = [
  '高技术制造业产值',
  '规上工业增加值',
  '社会消费品零售总额',
  '数字经济核心产业营收',
  '外贸进出口总额',
];
const DIFFICULTIES = ['easy', 'medium', 'hard'];

const BASE_SHARE_QUESTION = /问：(2024)年([^占]+)占([^的]+)的比重约为百分之几？/;
const BASE_SHARE_FORMULA = /^求 (2024) 年([^占]+)占([^的]+)的比重（%）$/;
const FRAC_LT_QUESTION = /问：([^占]+)占([^的]+)的比重约为百分之几？/;
const SHARE_DIFF_QUESTION =
  /问：与上年相比，其中([^占]+)占([^的]+)的比重变化了多少个百分点？（上升填正，下降填负）/;

test('资料分析：base_share / frac_lt_one 问句不再有「年其中」，share_diff 保持原样', () => {
  const counts = {
    'base_share/material': 0,
    'base_share/formula': 0,
    'frac_lt_one/material': 0,
    'frac_lt_one/formula': 0,
  };

  for (const presentation of ['material', 'formula']) {
    for (let i = 0; i < 2000; i += 1) {
      const difficulty = DIFFICULTIES[i % DIFFICULTIES.length];

      // ---- base_share：年份 + 子项名问句 ----
      const bs = generateDataAnalysisQuestion('base_share', difficulty, presentation);
      counts[`base_share/${presentation}`] += 1;
      const bsText = bs.materialText ?? '';
      assert.ok(
        !/年\s*其中/.test(bs.prompt),
        `base_share/${presentation} 题干出现「年」+「其中」黏连：${bs.prompt}`
      );
      assert.ok(
        !/年\s*其中/.test(bsText),
        `base_share/${presentation} 正文出现「年」+「其中」黏连：${bsText}`
      );
      if (presentation === 'material') {
        // 正文里的「；其中 X 完成…」是合法插入语，不能被顺手一起删掉
        assert.ok(/；其中/.test(bsText), `base_share 正文的子项插入语被误改：${bsText}`);
        const m = BASE_SHARE_QUESTION.exec(bsText);
        assert.ok(m, `base_share 正文问句结构不对：${bsText}`);
        assert.equal(m[1], String(YEAR - 1), `问句年份必须是基期年：${bsText}`);
        assert.ok(
          SUB_METRIC_NAMES.includes(m[2]),
          `问句里的子项名必须是去掉「其中」的四项之一，实际「${m[2]}」：${bsText}`
        );
        assert.ok(
          METRIC_NAMES.includes(m[3]),
          `问句里的整体指标必须是五项之一，实际「${m[3]}」：${bsText}`
        );
        // material 模式的 prompt 同样是带年份的问句（原实现写作「求 2024 年其中…」）
        const mp = BASE_SHARE_FORMULA.exec(bs.prompt);
        assert.ok(mp, `base_share material 题干结构不对：${bs.prompt}`);
        assert.equal(mp[1], String(YEAR - 1), `题干年份必须是基期年：${bs.prompt}`);
        assert.ok(
          SUB_METRIC_NAMES.includes(mp[2]),
          `题干里的子项名必须是去掉「其中」的四项之一，实际「${mp[2]}」：${bs.prompt}`
        );
        assert.ok(
          METRIC_NAMES.includes(mp[3]),
          `题干里的整体指标必须是五项之一，实际「${mp[3]}」：${bs.prompt}`
        );
      } else {
        // formula 模式题干只给 A/B/r，不含年份与子项名（反向夹具：不要把问句塞进来）
        assert.ok(
          /^A=\d+\(r₁=-?[\d.]+%\)\s+B=\d+\(r₂=-?[\d.]+%\)$/.test(bs.prompt),
          `base_share formula 题干结构变了：${bs.prompt}`
        );
        assert.equal(bs.materialText, undefined, 'formula 模式不应带材料正文');
      }

      // ---- frac_lt_one：同一份 SUB_METRICS，问句同样不能带「其中」 ----
      const lt = generateDataAnalysisQuestion('frac_lt_one', difficulty, presentation);
      counts[`frac_lt_one/${presentation}`] += 1;
      const ltText = lt.materialText ?? '';
      assert.ok(
        !/年\s*其中/.test(lt.prompt),
        `frac_lt_one/${presentation} 题干出现「年」+「其中」黏连：${lt.prompt}`
      );
      assert.ok(
        !/年\s*其中/.test(ltText),
        `frac_lt_one/${presentation} 正文出现「年」+「其中」黏连：${ltText}`
      );
      assert.ok(
        !/问：其中/.test(ltText),
        `frac_lt_one 问句不得以「其中」开头（跨句悬空）：${ltText}`
      );
      if (presentation === 'material') {
        assert.ok(/，其中/.test(ltText), `frac_lt_one 正文的子项插入语被误改：${ltText}`);
        const m = FRAC_LT_QUESTION.exec(ltText);
        assert.ok(m, `frac_lt_one 问句结构不对：${ltText}`);
        assert.ok(
          SUB_METRIC_NAMES.includes(m[1]),
          `问句里的子项名必须是去掉「其中」的四项之一，实际「${m[1]}」：${ltText}`
        );
        assert.ok(
          METRIC_NAMES.includes(m[2]),
          `问句里的整体指标必须是五项之一，实际「${m[2]}」：${ltText}`
        );
        assert.equal(lt.prompt, '求所占比重（%）', 'material 模式题干不得变动');
      } else {
        assert.ok(
          /^\d+ \/ \d+ =$/.test(lt.prompt),
          `frac_lt_one formula 题干结构变了：${lt.prompt}`
        );
        assert.equal(lt.materialText, undefined, 'formula 模式不应带材料正文');
      }
    }
  }

  for (const [key, value] of Object.entries(counts)) {
    assert.equal(value, 2000, `${key} 采样量必须 ≥ 2000，实际 ${value}`);
  }

  // ---- 反向夹具：share_diff 的「与上年相比，其中…」是合法插入语，改动不得波及 ----
  const shareDiffChecked = 1200;
  for (let i = 0; i < shareDiffChecked; i += 1) {
    const q = generateDataAnalysisQuestion('share_diff', DIFFICULTIES[i % 3], 'material');
    const text = q.materialText ?? '';
    const m = SHARE_DIFF_QUESTION.exec(text);
    assert.ok(m, `share_diff 问句必须原样保留「与上年相比，其中…」：${text}`);
    assert.ok(
      SUB_METRIC_NAMES.includes(m[1]),
      `share_diff 的问句子项名不对，实际「${m[1]}」：${text}`
    );
    assert.ok(METRIC_NAMES.includes(m[2]), `share_diff 的问句整体指标不对：${text}`);
    assert.ok(!/年\s*其中/.test(text), `share_diff 正文出现「年」+「其中」黏连：${text}`);
    assert.equal(q.prompt, '求两期比重变化（个百分点）', 'share_diff 的公式题干不得变动');
  }
});

test('文字找茬：size 非 1..20 整数必抛错，合法尺寸仍恰好 1 个 target', () => {
  for (const bad of [0, -1, 2.5, Number.NaN, 21, 1.2]) {
    assert.throws(
      () => createWordSpotPuzzle(bad),
      /createWordSpotPuzzle: size 必须是 1 到 20 的整数/,
      `createWordSpotPuzzle(${bad}) 必须抛错并写明收到的值与合法范围`
    );
  }

  for (const size of [5, 6, 7]) {
    for (let i = 0; i < 100; i += 1) {
      const puzzle = createWordSpotPuzzle(size);
      const total = size * size;
      assert.equal(puzzle.size, size);
      assert.equal(puzzle.cells.length, total);
      assert.ok(
        Number.isInteger(puzzle.targetIndex),
        `targetIndex 必须是整数，实际 ${puzzle.targetIndex}`
      );
      assert.ok(
        puzzle.targetIndex >= 0 && puzzle.targetIndex < total,
        `targetIndex 越界：${puzzle.targetIndex}（棋盘 ${size}×${size}）`
      );
      assert.equal(puzzle.cells[puzzle.targetIndex], puzzle.target, 'targetIndex 必须真的指向 target');
      assert.equal(
        puzzle.cells.filter((cell) => cell === puzzle.target).length,
        1,
        'target 必须恰好出现一次'
      );
      assert.equal(puzzle.cells.filter((cell) => cell === puzzle.normal).length, total - 1);
      assert.notEqual(puzzle.normal, puzzle.target);
    }
  }

  // 上下边界：1 与 20 也必须可用（上限不能卡死在 UI 用到的 7）
  for (const size of [1, 20]) {
    const puzzle = createWordSpotPuzzle(size);
    assert.equal(puzzle.cells.length, size * size);
    assert.equal(puzzle.cells[puzzle.targetIndex], puzzle.target);
  }
});

test('瞬间记忆：targetCount 越界/非整数必抛错，(4,5) 仍返回 5 个互异索引', () => {
  for (const bad of [-1, 17, 2.5, Number.NaN, 16.5]) {
    assert.throws(
      () => createFlashMemoryTargets(4, bad),
      /createFlashMemoryTargets: targetCount 必须是 0 到 16 的整数/,
      `createFlashMemoryTargets(4, ${bad}) 必须抛错并写明收到的值与合法范围`
    );
  }
  // 上限随棋盘总格数变化：26 在 5×5 才非法，17 在 4×4 非法但在 5×5 合法
  assert.throws(
    () => createFlashMemoryTargets(5, 26),
    /createFlashMemoryTargets: targetCount 必须是 0 到 25 的整数/,
    '5×5 棋盘的合法上限必须是 25'
  );
  assert.equal(createFlashMemoryTargets(5, 25).length, 25, '取满整盘是合法的');
  assert.equal(createFlashMemoryTargets(5, 17).length, 17, '17 在 5×5 棋盘必须合法');
  assert.equal(createFlashMemoryTargets(4, 16).length, 16, '取满整盘是合法的');
  assert.deepEqual(createFlashMemoryTargets(4, 0), [], 'targetCount=0 是合法下限，返回空数组');

  for (let i = 0; i < 200; i += 1) {
    const targets = createFlashMemoryTargets(4, 5);
    assert.equal(targets.length, 5, '合法调用必须返回请求的数量');
    assert.equal(new Set(targets).size, 5, '5 个目标必须互异');
    for (const idx of targets) {
      assert.ok(Number.isInteger(idx) && idx >= 0 && idx < 16, `目标索引越界：${idx}`);
    }
  }

  // UI 真实取值：4×4 取 3~7、5×5 取 3~9，全部照旧
  for (const gridSize of [4, 5]) {
    for (let count = 3; count <= Math.min(9, gridSize * gridSize); count += 1) {
      const targets = createFlashMemoryTargets(gridSize, count);
      assert.equal(targets.length, count, `${gridSize}×${gridSize} 取 ${count} 个`);
      assert.equal(new Set(targets).size, count);
      assert.ok(
        targets.every((idx) => Number.isInteger(idx) && idx >= 0 && idx < gridSize * gridSize)
      );
    }
  }
});

test('斯特鲁普：options 是独立副本，单次试验的原地修改不污染全局颜色表', () => {
  const snapshot = JSON.stringify(STROOP_COLORS);

  for (let i = 0; i < 50; i += 1) {
    const trial = createStroopTrial();
    assert.notEqual(trial.options, STROOP_COLORS, 'options 不能直接返回 STROOP_COLORS 本体');
    assert.deepEqual(trial.options, STROOP_COLORS, '副本内容必须与颜色表一致');
    assert.ok(trial.options.includes(trial.inkColor), '正确选项必须出现在 options 里');
    assert.equal(trial.options[0], STROOP_COLORS[0], '浅拷贝即可：元素仍共享同一批只读对象');
  }

  // 模拟粗心消费方：倒序 + 原地交换 + 删除
  const vandal = createStroopTrial();
  vandal.options.reverse();
  [vandal.options[0], vandal.options[1]] = [vandal.options[1], vandal.options[0]];
  vandal.options.pop();

  const after = createStroopTrial();
  assert.equal(after.options.length, STROOP_COLORS.length, '全局颜色表长度被污染');
  assert.deepEqual(after.options, STROOP_COLORS, '全局颜色表内容被污染');
  assert.equal(JSON.stringify(STROOP_COLORS), snapshot, 'STROOP_COLORS 本体必须保持不变');
});

test('反向夹具：base_share 答案仍可由 materialTable / prompt 独立重算（±0.15pp）', () => {
  const parseRate = (cell) => Number.parseFloat(String(cell).replace('%', ''));
  let materialChecked = 0;
  let formulaChecked = 0;

  for (let i = 0; i < 2000; i += 1) {
    const difficulty = DIFFICULTIES[i % 3];

    const qm = generateDataAnalysisQuestion('base_share', difficulty, 'material');
    const rows = qm.materialTable?.rows;
    assert.equal(rows?.length, 2, 'material 模式必须给出两行数据表');
    // 表格标签仍是带「其中」的原名：只改问句措辞，不动表格
    assert.ok(
      String(rows[0][0]).startsWith('其中'),
      `表格子项标签应保留「其中」前缀：${rows[0][0]}`
    );
    assert.ok(METRIC_NAMES.includes(String(rows[1][0])), `表格整体指标名不对：${rows[1][0]}`);
    const A = Number(rows[0][1]);
    const r1 = parseRate(rows[0][2]);
    const B = Number(rows[1][1]);
    const r2 = parseRate(rows[1][2]);
    const recomputedMaterial = (A / B) * ((1 + r2 / 100) / (1 + r1 / 100)) * 100;
    assert.ok(
      Math.abs(qm.expectedValue - recomputedMaterial) <= 0.15,
      `material: expectedValue=${qm.expectedValue} 与独立重算 ${recomputedMaterial.toFixed(3)} 相差超过 0.15pp`
    );
    assert.equal(qm.unit, '%', '基期比重单位必须仍是 %');
    assert.equal(qm.tolerancePercent, 4, '基期比重容差必须仍是 ±4%');
    materialChecked += 1;

    const qf = generateDataAnalysisQuestion('base_share', difficulty, 'formula');
    const m = /A=(\d+)\(r₁=(-?[\d.]+)%\)\s+B=(\d+)\(r₂=(-?[\d.]+)%\)/.exec(qf.prompt);
    assert.ok(m, `无法从公式题干解析 A/B/r：${qf.prompt}`);
    const recomputedFormula =
      (Number(m[1]) / Number(m[3])) *
      ((1 + Number(m[4]) / 100) / (1 + Number(m[2]) / 100)) *
      100;
    assert.ok(
      Math.abs(qf.expectedValue - recomputedFormula) <= 0.15,
      `formula: expectedValue=${qf.expectedValue} 与独立重算 ${recomputedFormula.toFixed(3)} 相差超过 0.15pp`
    );
    formulaChecked += 1;
  }

  assert.equal(materialChecked, 2000);
  assert.equal(formulaChecked, 2000);

  // frac_lt_one 的答案同样必须与正文里的分子/分母一致（问句措辞改动不得影响数值）
  let ltChecked = 0;
  for (let i = 0; i < 1000; i += 1) {
    const q = generateDataAnalysisQuestion('frac_lt_one', DIFFICULTIES[i % 3], 'material');
    const m = /为(\d+)亿元，其中[^为]+为(\d+)亿元/.exec(q.materialText);
    assert.ok(m, `frac_lt_one 正文结构变了：${q.materialText}`);
    const den = Number(m[1]);
    const num = Number(m[2]);
    assert.ok(num < den, `frac_lt_one 的分子必须小于分母：${q.materialText}`);
    assert.ok(
      Math.abs(q.expectedValue - (num / den) * 100) <= 0.051,
      `frac_lt_one: expectedValue=${q.expectedValue} 与 ${((num / den) * 100).toFixed(3)}% 不符`
    );
    assert.equal(q.unit, '%');
    ltChecked += 1;
  }
  assert.equal(ltChecked, 1000);
});
