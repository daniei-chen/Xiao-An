import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  GRAPHIC_RULE_LABELS,
  LOGIC_PRO_TOPICS,
  SPATIAL_FACE_SYMBOLS,
  SPATIAL_NET_TYPES,
  TRANSFER_SKILL_SUMMARY,
  generateGraphicReasoningBatch,
  generateLogicProBatch,
  generateLogicProQuestion,
  generateOrthographicViewQuestion,
  generateProceduralTransferQuestion,
  generateSpatialBatch,
  generateSpatialCubeQuestion,
  gradeAnswer,
  isValidCubeCorner,
  spatialQuestionToPracticeQuestion,
} from '../dist/esm/index.js';

const REPO_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const FORBIDDEN_OPTION_LETTERS = /(?:[A-D]项|选[A-D]|^[A-D]\.)/m;

test('v0.2.0 Wave 2：6 类逻辑进阶程序化引擎全部可生成且零选项字母泄露', () => {
  assert.equal(LOGIC_PRO_TOPICS.length, 6);
  assert.deepEqual(generateLogicProBatch('all', 0), []);
  assert.throws(() => generateLogicProBatch('all', -1), /整数/);

  for (const meta of LOGIC_PRO_TOPICS) {
    const single = generateLogicProQuestion(meta.id, 3);
    assert.equal(single.options?.length, 4);
    assert.equal(gradeAnswer(single, String(single.expectedValue)).correct, true);
    assert.ok(!FORBIDDEN_OPTION_LETTERS.test(single.explanation), `${meta.id} 解析不得泄露选项字母`);

    const batch = generateLogicProBatch(meta.id, 4);
    assert.equal(batch.length, 4);
    for (const q of batch) {
      assert.equal(new Set(q.options?.map((o) => o.label)).size, 4, `${meta.id} 选项必须互异`);
      assert.equal(gradeAnswer(q, String(q.expectedValue)).correct, true);
    }
  }
});

test('v0.2.0 Wave 2：6 种 3D 六面体展开图严格满足右手定则与相对面互斥', () => {
  assert.equal(SPATIAL_NET_TYPES.length, 6);
  assert.equal(SPATIAL_FACE_SYMBOLS.length, 6);
  assert.deepEqual(generateSpatialBatch('all', 0), []);
  assert.throws(() => generateSpatialBatch('all', 1.2), /整数/);

  // 检验右手定则校验函数本身
  assert.equal(
    isValidCubeCorner(
      { index: 0, row: 0, col: 0, symbol: SPATIAL_FACE_SYMBOLS[0], normal: [0, 1, 0], u: [1, 0, 0], v: [0, 0, 1] },
      { index: 1, row: 1, col: 0, symbol: SPATIAL_FACE_SYMBOLS[1], normal: [0, 0, 1], u: [1, 0, 0], v: [0, -1, 0] },
      { index: 2, row: 1, col: 1, symbol: SPATIAL_FACE_SYMBOLS[2], normal: [1, 0, 0], u: [0, 0, -1], v: [0, -1, 0] }
    ),
    true
  );
  // 时针反序必判 false
  assert.equal(
    isValidCubeCorner(
      { index: 0, row: 0, col: 0, symbol: SPATIAL_FACE_SYMBOLS[0], normal: [0, 1, 0], u: [1, 0, 0], v: [0, 0, 1] },
      { index: 2, row: 1, col: 1, symbol: SPATIAL_FACE_SYMBOLS[2], normal: [1, 0, 0], u: [0, 0, -1], v: [0, -1, 0] },
      { index: 1, row: 1, col: 0, symbol: SPATIAL_FACE_SYMBOLS[1], normal: [0, 0, 1], u: [1, 0, 0], v: [0, -1, 0] }
    ),
    false
  );

  for (const net of SPATIAL_NET_TYPES) {
    const sq = generateSpatialCubeQuestion(net.id, 7);
    assert.equal(sq.netCells?.length, 6);
    assert.equal(sq.oppositePairs?.length, 3);
    assert.equal(sq.cubeOptions?.length, 4);
    assert.equal(sq.cubeOptions?.filter((o) => o.isCorrect).length, 1);
    const serialized = (sq.cubeOptions ?? []).map((o) => o.faces.map((f) => f.id).join(','));
    assert.equal(new Set(serialized).size, 4, `${net.id} 四个立体选项必须互异`);

    const pq = spatialQuestionToPracticeQuestion(sq);
    assert.ok(pq.spatialQuestion);
    assert.equal(gradeAnswer(pq, String(pq.expectedValue)).correct, true);
  }

  const ortho = generateOrthographicViewQuestion(5);
  assert.equal(ortho.mode, 'ortho_view');
  assert.equal(ortho.orthoData?.optionViews.length, 4);
  const orthoPq = spatialQuestionToPracticeQuestion(ortho);
  assert.equal(gradeAnswer(orthoPq, String(orthoPq.expectedValue)).correct, true);
});

test('v0.2.0 Wave 2：24 条图推规律 + TransferEngine v3 突破 200+ 全科迁移考点', () => {
  assert.equal(Object.keys(GRAPHIC_RULE_LABELS).length, 24);
  const mixed = generateGraphicReasoningBatch(24, 'all');
  assert.equal(new Set(mixed.map((q) => q.ruleKind)).size, 24);

  const svgSource = fs.readFileSync(
    path.join(REPO_DIR, 'apps', 'web', 'src', 'components', 'GraphicReasoningSvg.tsx'),
    'utf8'
  );
  for (const q of mixed) {
    const k = q.panels[0]?.kind ?? q.groupA?.[0]?.kind;
    assert.ok(k && svgSource.includes(`descriptor.kind === '${k}'`), `缺少 SVG 分支 ${k}`);
  }

  assert.ok(TRANSFER_SKILL_SUMMARY.total >= 200, `期望 >= 200 考点，实测 ${TRANSFER_SKILL_SUMMARY.total}`);
  const sampleSkills = [
    'graphic_one_stroke',
    'graphic_func_marker',
    'logic_pro_truth_teller',
    'spatial_net_stairs_222',
    'spatial_ortho_view',
    'calc_two_mul_11',
    'trap_unit_trap',
    'ns_periodic',
  ];
  for (const sid of sampleSkills) {
    const pq = generateProceduralTransferQuestion(sid, `proc:${sid}:w0:v1`);
    assert.equal(gradeAnswer(pq, String(pq.expectedValue)).correct, true, `${sid} 迁移题必须可判对`);
  }
});
