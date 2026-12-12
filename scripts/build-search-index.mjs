#!/usr/bin/env node
// 编译生成离线全站搜索索引与言语跳转轻索引。
// 用法：node scripts/build-search-index.mjs [--check]
//   --check  仅校验生成的 JSON 是否与 @xingce/core 产物一致，不写入；不一致时退出码 1。
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  ANALOGY_DRILLS,
  ANALOGY_SECONDARY_DRILLS,
  ARGUMENT_KILLSHOT_DRILLS,
  ARGUMENT_PK_MICRO_DRILLS,
  COMMON_SENSE_COMPARE_CARDS,
  COMMON_SENSE_DRILLS,
  COMMON_SENSE_TIMELINE_CARDS,
  COMMON_SENSE_V020_CARDS,
  CONFUSABLE_WORD_PAIRS,
  CORE_FORMULAS,
  DATA_FORMULA_REFLEX_DRILLS,
  DATA_3STEP_CHAIN_DRILLS,
  DATA_MENTAL_JUDGE_DRILLS,
  DATA_QUALITATIVE_DRILLS,
  DATA_QUICK_PITFALL_DRILLS,
  DEFINITION_COMPONENT_DRILLS,
  DEFINITION_DRILLS,
  DOC_FORMAT_QUIZ,
  EXAM_TRAPS,
  FIXED_DATA_ANALYSIS_MATERIALS,
  FORMAL_TERM_PAIRS,
  GRAPHIC_FEATURE_TRIGGER_DRILLS,
  GRAPHIC_TWIN_BRANCH_DRILLS,
  IDIOM_CONTEXT_DRILLS,
  IDIOM_LIBRARY,
  LAW_SCENARIO_DRILLS,
  LEGAL_NUMBERS_MICRO_DRILLS,
  LEGAL_NUMBERS_SUBJECTS_CARDS,
  LOGIC_BREAKTHROUGH_DRILLS,
  LOGIC_FALLACY_SET_DRILLS,
  LOGIC_TRANSLATION_MICRO_DRILLS,
  MARK_LECTURE_PARTS,
  MEGA_PRECISION_DRILLS,
  ONE_WORD_DIFF_DRILLS,
  POLITICAL_COMBO_DRILLS,
  POLITICAL_CONFUSABLE_DRILLS,
  POLITICAL_THEORY_CARDS,
  POL_ECON_QUIZZES,
  QUANT_EYE_DRILLS,
  QUANT_INSTANT_KILL_DRILLS,
  QUANT_TEMPLATE_TOPICS,
  STARTER_MEMORY_CARDS,
  READING_DISTRACTOR_DRILLS,
  READING_FRAGMENT_DRILLS,
  READING_STRUCTURE_DRILLS,
  READING_V020_MICRO_DRILLS,
  SHENLUN_16SET_HIGH_RISK_CASES,
  SHENLUN_DIALECTICAL_ESSAYS,
  SHENLUN_DOC_20_CHECKLIST,
  SHENLUN_DOC_BLOCK_CARDS,
  SHENLUN_EXAM_REDLINES,
  SHENLUN_FORMAT_BUG_CASES,
  SHENLUN_KEYWORDS_REWRITE_DRILLS,
  SHENLUN_HIGHLIGHT_TRANSLATE_DRILLS,
  SHENLUN_SUBHEADING_DRILLS,
  SHENLUN_SUPERORDINATE_DRILLS,
  SHENLUN_WORKSHOP_ITEMS,
  THEORY_RED_BLUE_CARDS,
  VERBAL_ORDER_ANCHOR_DRILLS,
  VERBAL_PAIR_NUANCE_DRILLS,
  VERBAL_WORD_FREQUENCIES,
} from '../packages/core/dist/esm/index.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const DATA_DIR = path.join(ROOT, 'apps', 'web', 'src', 'data');
const SEARCH_INDEX_PATH = path.join(DATA_DIR, 'searchIndex.generated.json');
const VERBAL_LINK_PATH = path.join(DATA_DIR, 'verbalLinkIndex.generated.json');
export const SEARCH_SHARD_SCOPES = ['verbal', 'judgment', 'common_sense', 'theory', 'shenlun', 'formula'];
export const VERBAL_SUB_SHARDS = ['verbal_words', 'verbal_context'];

function shardIndexPath(scope) {
  return path.join(DATA_DIR, `searchIndex.${scope}.generated.json`);
}

function normSpace(value) {
  return String(value ?? '').replace(/\s+/g, ' ').trim();
}

function clip(value, maxLen) {
  const s = normSpace(value);
  return s.length > maxLen ? `${s.slice(0, maxLen - 1)}…` : s;
}

function dedupHaystack(rawHay, title, snippet, maxLen = 78) {
  let clean = normSpace(rawHay).toLowerCase();
  const tLow = normSpace(title).toLowerCase();
  const nLow = normSpace(snippet).toLowerCase();
  if (!clean) return '';
  if (clean === tLow || clean === nLow || tLow.includes(clean) || nLow.includes(clean)) {
    return '';
  }
  if (tLow.length >= 4 && clean.includes(tLow)) {
    clean = clean.split(tLow).join(' ');
  }
  if (nLow.length >= 6 && clean.includes(nLow)) {
    clean = clean.split(nLow).join(' ');
  }
  clean = normSpace(clean);
  return clean ? clip(clean, maxLen) : '';
}

function stripClozeMarks(value) {
  return String(value ?? '').replace(/\{\{([^}]+)\}\}/g, '$1').replace(/^#{1,4}\s*/gm, '');
}

export function buildSearchIndexPayload() {
  const entries = [];

  for (const c of POLITICAL_THEORY_CARDS) {
    entries.push({
      k: `tc_${c.id}`,
      s: 'theory',
      b: `政治原文 · ${c.scope}`,
      t: c.title,
      n: clip(c.plainExplain, 96),
      h: clip(c.originalQuote, 140).toLowerCase(),
      a: { kind: 'route', route: { view: 'theory', initialCardId: c.id } },
    });
  }

  for (const q of POLITICAL_COMBO_DRILLS) {
    entries.push({
      k: `tq_${q.id}`,
      s: 'theory',
      b: `组合判断 · ${q.topicTag}`,
      t: q.title,
      n: clip(q.analysis, 96),
      h: clip(`${q.stem} ${q.statements.map((st) => st.text).join(' ')}`, 140).toLowerCase(),
      a: { kind: 'route', route: { view: 'theory', initialSection: 'combo' } },
    });
  }

  for (const part of MARK_LECTURE_PARTS) {
    for (const topic of part.topics) {
      const plainBlocks = topic.blocks.map(stripClozeMarks);
      const snippetSource =
        plainBlocks.find((b) => normSpace(b).length > 10 && !b.includes('：')) ||
        plainBlocks[0] ||
        topic.title;
      entries.push({
        k: `ml_${topic.id}`,
        s: 'theory',
        b: `政治讲义 · ${part.title}`,
        t: topic.title,
        n: clip(snippetSource, 90),
        h: clip(plainBlocks.join(' '), 220).toLowerCase(),
        a: { kind: 'route', route: { view: 'theory', initialLectureTopicId: topic.id } },
      });
    }
  }

  for (const p of CONFUSABLE_WORD_PAIRS) {
    entries.push({
      k: `cf_${p.id}`,
      s: 'verbal',
      b: '易混双胞胎',
      t: `${p.left} vs ${p.right}`,
      n: clip(`${p.focus} · ${p.quickTip}`, 96),
      h: clip(p.miniExample, 90).toLowerCase(),
      a: {
        kind: 'route',
        route: { view: 'idioms', initialMode: 'confusable', initialConfusableQuery: p.left },
      },
    });
  }

  for (const w of IDIOM_LIBRARY) {
    entries.push({
      k: `id_${w.id}`,
      s: 'verbal',
      b: `成语 · ${w.groupTitle}`,
      t: w.word,
      n: clip(`${w.explanation}${w.collocation ? ` · 搭配：${w.collocation}` : ''}`, 96),
      h: clip(w.distinction ?? '', 70).toLowerCase(),
      a: { kind: 'route', route: { view: 'idioms', initialMode: 'library', initialWordId: w.id } },
    });
  }

  for (const d of IDIOM_CONTEXT_DRILLS) {
    const answerText = d.options[d.answerIndex] ?? '';
    const words = answerText.split(/\s+/).filter(Boolean);
    entries.push({
      k: `ctx_${d.id}`,
      s: 'verbal',
      b: `逻辑填空 · ${d.tag}`,
      t: answerText || d.tag,
      n: clip(d.sentence, 96),
      h: clip(`${d.options.join(' ')} ${d.sentence.slice(95)}`, 140).toLowerCase(),
      a: {
        kind: 'route',
        route: { view: 'idioms', initialMode: 'context', initialContextWords: words },
      },
    });
  }

  for (const r of READING_FRAGMENT_DRILLS) {
    const title = r.passage.slice(0, 28) + (r.passage.length > 28 ? '…' : '');
    entries.push({
      k: `rd_${r.id}`,
      s: 'verbal',
      b: `片段阅读 · ${r.questionType}`,
      t: title,
      n: clip(r.analysis, 96),
      h: clip(`${r.passage.slice(28, 160)} ${r.options.join(' ')}`, 160).toLowerCase(),
      a: { kind: 'route', route: { view: 'idioms', initialMode: 'reading' } },
    });
  }

  for (const r of SHENLUN_EXAM_REDLINES) {
    entries.push({
      k: `rl_${r.id}`,
      s: 'shenlun',
      b: `申论红线 · ${r.code}`,
      t: r.title,
      n: clip(r.rule, 96),
      h: clip(`${r.badSample} ${r.goodSample}`, 120).toLowerCase(),
      a: { kind: 'route', route: { view: 'shenlun', initialTab: 'redlines' } },
    });
  }

  for (const ft of FORMAL_TERM_PAIRS) {
    entries.push({
      k: `ft_${ft.id}`,
      s: 'shenlun',
      b: `规范词 · ${ft.scene}`,
      t: `${ft.casual} → ${ft.formal}`,
      n: clip(ft.formal, 96),
      h: '',
      a: { kind: 'route', route: { view: 'shenlun', initialTab: 'anhui' } },
    });
  }

  for (const item of SHENLUN_WORKSHOP_ITEMS) {
    entries.push({
      k: `slw_${item.id}`,
      s: 'shenlun',
      b: `申论工坊 · ${item.type}`,
      t: item.title,
      n: clip(item.requirement, 96),
      h: clip(
        `${item.sourceTag} ${item.rubricPoints.map((p) => `${p.keyword} ${p.summary}`).join(' ')}`,
        160
      ).toLowerCase(),
      a: {
        kind: 'route',
        route: { view: 'shenlun', initialTab: 'workshop', initialWorkshopId: item.id },
      },
    });
  }

  for (const f of CORE_FORMULAS) {
    entries.push({
      k: `fm_${f.id}`,
      s: 'formula',
      b: `公式 · ${f.group}`,
      t: f.name,
      n: clip(`${f.formula} · ${f.trick}`, 96),
      h: '',
      a: { kind: 'cheatsheet' },
    });
  }

  for (const t of EXAM_TRAPS) {
    entries.push({
      k: `tr_${t.id}`,
      s: 'formula',
      b: `考场陷阱 · ${t.tag}`,
      t: t.title,
      n: clip(t.detail, 96),
      h: '',
      a: { kind: 'cheatsheet' },
    });
  }

  for (const a of ANALOGY_DRILLS) {
    entries.push({
      k: `ana_${a.id}`,
      s: 'judgment',
      b: `类比 · ${a.topic}`,
      t: a.stem,
      n: clip(`${a.rule} · ${a.options[a.answerIndex] ?? ''}`, 96),
      h: clip(a.analysis, 90).toLowerCase(),
      a: { kind: 'route', route: { view: 'judgment', initialMode: 'analogy' } },
    });
  }

  for (const d of DEFINITION_DRILLS) {
    entries.push({
      k: `def_${d.id}`,
      s: 'judgment',
      b: '定义判断',
      t: d.term,
      n: clip(d.keyElements, 96),
      h: clip(`${d.definition} ${d.analysis}`, 120).toLowerCase(),
      a: { kind: 'route', route: { view: 'judgment', initialMode: 'definition' } },
    });
  }

  for (const cs of COMMON_SENSE_DRILLS) {
    entries.push({
      k: `cs_${cs.id}`,
      s: 'common_sense',
      b: `常识 · ${cs.topic}`,
      t: cs.question,
      n: clip(`${cs.rule} · ${cs.options[cs.answerIndex] ?? ''}`, 96),
      h: clip(cs.analysis, 90).toLowerCase(),
      a: {
        kind: 'route',
        route: { view: 'common_sense', initialTopic: cs.topic, initialDetailId: cs.id },
      },
    });
  }

  for (const tl of COMMON_SENSE_TIMELINE_CARDS) {
    entries.push({
      k: `cstl_${tl.id}`,
      s: 'common_sense',
      b: `时间轴 · ${tl.era}`,
      t: `${tl.year} ${tl.event}`,
      n: clip(tl.significance, 96),
      h: clip(tl.examPoint, 90).toLowerCase(),
      a: { kind: 'route', route: { view: 'common_sense' } },
    });
  }

  for (const cmp of COMMON_SENSE_COMPARE_CARDS) {
    entries.push({
      k: `cscmp_${cmp.id}`,
      s: 'common_sense',
      b: `高频对比 · ${cmp.domain}`,
      t: cmp.title,
      n: clip(cmp.distinctionTip, 96),
      h: clip(`${cmp.leftLabel} ${cmp.rightLabel}`, 90).toLowerCase(),
      a: { kind: 'route', route: { view: 'common_sense' } },
    });
  }

  for (const card of COMMON_SENSE_V020_CARDS) {
    entries.push({
      k: `csv2_${card.id}`,
      s: 'common_sense',
      b: `常识速记 · ${card.domain}`,
      t: card.title,
      n: clip(card.coreRule, 96),
      h: clip(card.trapWarning, 90).toLowerCase(),
      a: { kind: 'route', route: { view: 'common_sense' } },
    });
  }

  for (const qt of QUANT_TEMPLATE_TOPICS) {
    entries.push({
      k: `qt_${qt.id}`,
      s: 'formula',
      b: '数量母题专项',
      t: qt.label,
      n: clip(`${qt.formula} · ${qt.trick}`, 96),
      h: `${qt.label} ${qt.formula} ${qt.trick}`.toLowerCase(),
      a: { kind: 'route', route: { view: 'quant_templates', initialTopic: qt.id } },
    });
  }

  for (const rb of THEORY_RED_BLUE_CARDS) {
    entries.push({
      k: `trb_${rb.id}`,
      s: 'theory',
      b: `红蓝辨析 · ${rb.topicTag}`,
      t: rb.concept,
      n: clip(rb.blueAccurate, 96),
      h: clip(`${rb.redTrap} ${rb.highlightDiff}`, 100).toLowerCase(),
      a: { kind: 'route', route: { view: 'theory', initialLectureTopicId: rb.lectureTopicId } },
    });
  }

  for (const rd of READING_V020_MICRO_DRILLS) {
    entries.push({
      k: `rd2_${rd.id}`,
      s: 'verbal',
      b: `阅读微技 · ${rd.skill}`,
      t: `${rd.signalWord}｜${clip(rd.coreSentence, 48)}`,
      n: clip(rd.options[rd.answerIndex] ?? '', 96),
      h: clip(`${rd.passage} ${rd.analysis}`, 100).toLowerCase(),
      a: { kind: 'route', route: { view: 'idioms', initialMode: 'reading' } },
    });
  }

  for (const vc of VERBAL_WORD_FREQUENCIES) {
    if (vc.questionCount < 3) continue;
    entries.push({
      k: `vc_${vc.word}`,
      s: 'verbal',
      b: `十年词频 · 共${vc.questionCount}题`,
      t: vc.word,
      n: `十年真题出现 ${vc.questionCount} 次（参考答案 ${vc.answerCount} 次 / 国考 ${vc.nationalCount} 次）`,
      h: vc.word.toLowerCase(),
      a: { kind: 'route', route: { view: 'idioms', initialMode: 'context' } },
    });
  }

  for (const sc of SHENLUN_16SET_HIGH_RISK_CASES) {
    entries.push({
      k: `slc_${sc.id}`,
      s: 'shenlun',
      b: `真题病历 · ${sc.rootCauseTag}`,
      t: `${sc.setCode} ${sc.paperName} ${sc.questionNo}`,
      n: clip(sc.symptomSummary, 96),
      h: clip(sc.fixRule, 90).toLowerCase(),
      a: { kind: 'route', route: { view: 'shenlun', initialTab: 'redlines' } },
    });
  }

  for (const sup of SHENLUN_SUPERORDINATE_DRILLS) {
    entries.push({
      k: `slsup_${sup.id}`,
      s: 'shenlun',
      b: `上位词 · ${sup.domain}`,
      t: `${sup.heading4to6} ← ${clip(sup.naiveCopy, 24)}`,
      n: clip(sup.materialCue, 96),
      h: clip(sup.reason, 90).toLowerCase(),
      a: { kind: 'route', route: { view: 'shenlun', initialTab: 'redlines' } },
    });
  }

  for (const doc20 of SHENLUN_DOC_20_CHECKLIST) {
    entries.push({
      k: `sldoc_${doc20.id}`,
      s: 'shenlun',
      b: `公文清单 · ${doc20.category}`,
      t: doc20.name,
      n: clip(doc20.redlineTrap, 96),
      h: doc20.name.toLowerCase(),
      a: { kind: 'route', route: { view: 'shenlun', initialTab: 'formats' } },
    });
  }

  for (const de of SHENLUN_DIALECTICAL_ESSAYS) {
    entries.push({
      k: `slde_${de.id}`,
      s: 'shenlun',
      b: '大作文辩证立意',
      t: de.title,
      n: clip(de.centralThesis, 96),
      h: clip(`${de.dim1} ${de.dim2} ${de.dim3}`, 120).toLowerCase(),
      a: { kind: 'route', route: { view: 'shenlun', initialTab: 'redlines' } },
    });
  }

  for (const d of VERBAL_PAIR_NUANCE_DRILLS) {
    entries.push({
      k: `vpn_${d.id}`,
      s: 'verbal',
      b: `双词微差 · ${d.nuanceKind}`,
      t: d.pairTitle,
      n: clip(d.oneLineVerdict, 96),
      h: clip(`${d.sentence} ${d.explanation}`, 120).toLowerCase(),
      a: { kind: 'route', route: { view: 'idioms', initialMode: 'pair_nuance' } },
    });
  }

  for (const d of READING_STRUCTURE_DRILLS) {
    entries.push({
      k: `rsd_${d.id}`,
      s: 'verbal',
      b: `主旨结构 · ${d.structure}`,
      t: `${d.structure}：${d.signalWord}`,
      n: clip(d.oneLineVerdict, 96),
      h: clip(`${d.prompt} ${d.explanation}`, 120).toLowerCase(),
      a: { kind: 'route', route: { view: 'idioms', initialMode: 'reading_structure' } },
    });
  }

  for (const d of GRAPHIC_FEATURE_TRIGGER_DRILLS) {
    entries.push({
      k: `gft_${d.id}`,
      s: 'judgment',
      b: '特征图 3 秒反应',
      t: d.triggerHint,
      n: clip(d.oneLineVerdict, 96),
      h: clip(`${d.prompt} ${d.explanation}`, 120).toLowerCase(),
      a: { kind: 'route', route: { view: 'judgment', initialMode: 'feature_trigger' } },
    });
  }

  for (const d of ANALOGY_SECONDARY_DRILLS) {
    entries.push({
      k: `asd_${d.id}`,
      s: 'judgment',
      b: `类比二级 · ${d.axis}`,
      t: d.stem,
      n: clip(d.oneLineVerdict, 96),
      h: clip(`${d.primaryRelation} ${d.explanation}`, 120).toLowerCase(),
      a: { kind: 'route', route: { view: 'judgment', initialMode: 'analogy_secondary' } },
    });
  }

  for (const d of DEFINITION_COMPONENT_DRILLS) {
    entries.push({
      k: `dcd_${d.id}`,
      s: 'judgment',
      b: '定义成分高亮',
      t: d.term,
      n: clip(d.oneLineVerdict, 96),
      h: clip(`${d.prompt} ${d.explanation}`, 120).toLowerCase(),
      a: { kind: 'route', route: { view: 'judgment', initialMode: 'def_component' } },
    });
  }

  for (const d of DATA_QUICK_PITFALL_DRILLS) {
    entries.push({
      k: `dqp_${d.id}`,
      s: 'formula',
      b: `资料排雷 · ${d.kind}`,
      t: clip(d.prompt, 44),
      n: clip(d.oneLineVerdict, 96),
      h: clip(`${d.prompt} ${d.explanation}`, 120).toLowerCase(),
      a: { kind: 'route', route: { view: 'data_analysis' } },
    });
  }

  for (const d of QUANT_EYE_DRILLS) {
    entries.push({
      k: `qed_${d.id}`,
      s: 'formula',
      b: `数量题眼 · ${d.method}`,
      t: clip(d.prompt, 44),
      n: clip(d.oneLineVerdict, 96),
      h: clip(`${d.prompt} ${d.explanation}`, 120).toLowerCase(),
      a: { kind: 'route', route: { view: 'quant_templates' } },
    });
  }

  for (const d of ONE_WORD_DIFF_DRILLS) {
    entries.push({
      k: `owd_${d.id}`,
      s: d.domain === '政治提法' ? 'theory' : 'common_sense',
      b: `${d.domain} · 一字之差`,
      t: d.point,
      n: clip(d.oneLineVerdict, 96),
      h: clip(`${d.prompt} ${d.explanation}`, 120).toLowerCase(),
      a: {
        kind: 'route',
        route:
          d.domain === '政治提法'
            ? { view: 'theory', initialSection: 'redblue' }
            : { view: 'common_sense', initialTopic: 'all' },
      },
    });
  }

  for (const fb of SHENLUN_FORMAT_BUG_CASES) {
    entries.push({
      k: `sfb_${fb.id}`,
      s: 'shenlun',
      b: `公文格式找茬 · ${fb.docType}`,
      t: fb.title,
      n: clip(fb.sceneHint, 96),
      h: clip(fb.segments.map((sg) => `${sg.label} ${sg.text}`).join(' '), 120).toLowerCase(),
      a: { kind: 'route', route: { view: 'shenlun', initialTab: 'formats' } },
    });
  }

  for (const d of LOGIC_TRANSLATION_MICRO_DRILLS) {
    entries.push({
      k: `ltm_${d.id}`,
      s: 'judgment',
      b: `逻辑翻译 · ${d.ruleKind}`,
      t: clip(d.prompt, 44),
      n: clip(d.oneLineVerdict, 96),
      h: clip(`${d.prompt} ${d.explanation}`, 120).toLowerCase(),
      a: { kind: 'route', route: { view: 'judgment', initialMode: 'logic_translation' } },
    });
  }

  for (const d of ARGUMENT_PK_MICRO_DRILLS) {
    entries.push({
      k: `apk_${d.id}`,
      s: 'judgment',
      b: `力度 PK · ${d.pkKind}`,
      t: clip(d.prompt, 44),
      n: clip(d.oneLineVerdict, 96),
      h: clip(`${d.prompt} ${d.explanation}`, 120).toLowerCase(),
      a: { kind: 'route', route: { view: 'judgment', initialMode: 'argument_pk' } },
    });
  }

  for (const d of DATA_MENTAL_JUDGE_DRILLS) {
    entries.push({
      k: `dmj_${d.id}`,
      s: 'formula',
      b: `不动笔速判 · ${d.judgeKind}`,
      t: clip(d.prompt, 44),
      n: clip(d.oneLineVerdict, 96),
      h: clip(`${d.prompt} ${d.explanation}`, 120).toLowerCase(),
      a: { kind: 'route', route: { view: 'data_analysis' } },
    });
  }

  for (const d of DATA_FORMULA_REFLEX_DRILLS) {
    entries.push({
      k: `dfr_${d.id}`,
      s: 'formula',
      b: `公式瞬识 · ${d.tagLabel}`,
      t: clip(d.prompt, 44),
      n: clip(d.oneLineVerdict, 96),
      h: clip(`${d.prompt} ${d.detailExplanation}`, 120).toLowerCase(),
      a: { kind: 'route', route: { view: 'data_analysis' } },
    });
  }

  for (const d of VERBAL_ORDER_ANCHOR_DRILLS) {
    entries.push({
      k: `voa_${d.id}`,
      s: 'verbal',
      b: `语句排序 · ${d.tagLabel}`,
      t: clip(d.prompt, 44),
      n: clip(d.oneLineVerdict, 96),
      h: clip(`${d.prompt} ${d.detailExplanation}`, 120).toLowerCase(),
      a: { kind: 'route', route: { view: 'idioms', initialMode: 'order_anchor' } },
    });
  }

  for (const d of LOGIC_BREAKTHROUGH_DRILLS) {
    entries.push({
      k: `lbd_${d.id}`,
      s: 'judgment',
      b: `朴素突破 · ${d.tagLabel}`,
      t: clip(d.prompt, 44),
      n: clip(d.oneLineVerdict, 96),
      h: clip(`${d.prompt} ${d.detailExplanation}`, 120).toLowerCase(),
      a: { kind: 'route', route: { view: 'judgment', initialMode: 'logic_breakthrough' } },
    });
  }

  for (const d of SHENLUN_SUBHEADING_DRILLS) {
    entries.push({
      k: `shs_${d.id}`,
      s: 'shenlun',
      b: `申论小标题 · ${d.theme}`,
      t: clip(d.prompt, 44),
      n: clip(d.oneLineVerdict, 96),
      h: clip(`${d.prompt} ${d.explanation}`, 120).toLowerCase(),
      a: { kind: 'route', route: { view: 'shenlun', initialTab: 'anhui' } },
    });
  }

  for (const d of DATA_QUALITATIVE_DRILLS) {
    entries.push({
      k: `dqd_${d.id}`,
      s: 'formula',
      b: `定性快判 · ${d.tagLabel}`,
      t: clip(d.prompt, 44),
      n: clip(d.oneLineVerdict, 96),
      h: clip(`${d.prompt} ${d.detailExplanation}`, 120).toLowerCase(),
      a: { kind: 'route', route: { view: 'data_analysis' } },
    });
  }

  for (const d of ARGUMENT_KILLSHOT_DRILLS) {
    entries.push({
      k: `akd_${d.id}`,
      s: 'judgment',
      b: `论证杀招 · ${d.tagLabel}`,
      t: clip(d.prompt, 44),
      n: clip(d.oneLineVerdict, 96),
      h: clip(`${d.prompt} ${d.detailExplanation}`, 120).toLowerCase(),
      a: { kind: 'route', route: { view: 'judgment', initialMode: 'argument_killshot' } },
    });
  }

  for (const d of LOGIC_FALLACY_SET_DRILLS) {
    entries.push({
      k: `lfd_${d.id}`,
      s: 'judgment',
      b: `集合谬误 · ${d.tagLabel}`,
      t: clip(d.prompt, 44),
      n: clip(d.oneLineVerdict, 96),
      h: clip(`${d.prompt} ${d.detailExplanation}`, 120).toLowerCase(),
      a: { kind: 'route', route: { view: 'judgment', initialMode: 'logic_fallacy' } },
    });
  }

  for (const d of READING_DISTRACTOR_DRILLS) {
    entries.push({
      k: `rdd_${d.id}`,
      s: 'verbal',
      b: `干扰项排雷 · ${d.tagLabel}`,
      t: clip(d.prompt, 44),
      n: clip(d.oneLineVerdict, 96),
      h: clip(`${d.prompt} ${d.detailExplanation}`, 120).toLowerCase(),
      a: { kind: 'route', route: { view: 'idioms', initialMode: 'reading_distractor' } },
    });
  }

  for (const d of SHENLUN_KEYWORDS_REWRITE_DRILLS) {
    entries.push({
      k: `srw_${d.id}`,
      s: 'shenlun',
      b: `采分词改写 · ${d.tagLabel}`,
      t: clip(d.prompt, 44),
      n: clip(d.oneLineVerdict, 96),
      h: clip(`${d.prompt} ${d.detailExplanation}`, 120).toLowerCase(),
      a: { kind: 'route', route: { view: 'shenlun', initialTab: 'anhui' } },
    });
  }

  for (const c of SHENLUN_DOC_BLOCK_CARDS) {
    entries.push({
      k: `sbc_${c.id}`,
      s: 'shenlun',
      b: `公文积木 · ${c.stage}`,
      t: clip(`${c.scene}｜${c.front}`, 44),
      n: clip(c.back, 96),
      h: clip(`${c.back} ${c.exampleSentence}`, 120).toLowerCase(),
      a: { kind: 'route', route: { view: 'shenlun', initialTab: 'anhui' } },
    });
  }

  for (const c of LEGAL_NUMBERS_SUBJECTS_CARDS) {
    entries.push({
      k: `lnc_${c.id}`,
      s: 'common_sense',
      b: `法条卡 · ${c.domain}`,
      t: clip(c.front, 44),
      n: clip(`${c.back}（${c.lawSource}）`, 96),
      h: clip(`${c.back} ${c.lawSource} ${c.trapNote ?? ''}`, 120).toLowerCase(),
      a: { kind: 'route', route: { view: 'common_sense' } },
    });
  }

  for (const d of LEGAL_NUMBERS_MICRO_DRILLS) {
    entries.push({
      k: `lnd_${d.id}`,
      s: 'common_sense',
      b: `法条快判 · ${d.tagLabel}`,
      t: clip(d.prompt, 44),
      n: clip(d.oneLineVerdict, 96),
      h: clip(`${d.prompt} ${d.detailExplanation}`, 120).toLowerCase(),
      a: { kind: 'route', route: { view: 'common_sense' } },
    });
  }

  for (const d of DATA_3STEP_CHAIN_DRILLS) {
    entries.push({
      k: `da3_${d.id}`,
      s: 'formula',
      b: `资料三步连环 · ${d.topic}`,
      t: clip(d.question, 44),
      n: clip(d.oneLineVerdict, 96),
      h: clip(`${d.material} ${d.detailExplanation}`, 120).toLowerCase(),
      a: { kind: 'route', route: { view: 'data_analysis' } },
    });
  }

  for (const d of GRAPHIC_TWIN_BRANCH_DRILLS) {
    entries.push({
      k: `gtb_${d.id}`,
      s: 'judgment',
      b: `双图分流树 · ${d.pairTitle}`,
      t: clip(d.triggerCue, 44),
      n: clip(d.oneLineVerdict, 96),
      h: clip(`${d.panelAHint} ${d.panelBHint} ${d.detailExplanation}`, 120).toLowerCase(),
      a: { kind: 'route', route: { view: 'judgment' } },
    });
  }

  for (const d of SHENLUN_HIGHLIGHT_TRANSLATE_DRILLS) {
    entries.push({
      k: `slht_${d.id}`,
      s: 'shenlun',
      b: `划词转译 · ${d.theme}`,
      t: clip(`${d.colloquialPhrase} → ${d.normativeTerm}`, 44),
      n: clip(d.scoringSentence, 96),
      h: clip(`${d.colloquialPhrase} ${d.normativeTerm} ${d.detailExplanation}`, 120).toLowerCase(),
      a: { kind: 'route', route: { view: 'shenlun', initialTab: 'anhui' } },
    });
  }

  for (const m of FIXED_DATA_ANALYSIS_MATERIALS) {
    const rowWords = Array.isArray(m.rows) ? m.rows.map((r) => r[0]).join(' ') : '';
    entries.push({
      k: `fdm_${m.id}`,
      s: 'formula',
      b: `资料真题材料 · 36 套`,
      t: clip(m.title, 44),
      n: clip(`${m.unit ? `单位：${m.unit} · ` : ''}${rowWords}`, 96),
      h: clip(`${m.title} ${rowWords}`, 120).toLowerCase(),
      a: { kind: 'route', route: { view: 'data_analysis', initialMode: 'full_set' } },
    });
  }

  for (const s of STARTER_MEMORY_CARDS) {
    const scope = s.tag.includes('法') ? 'common_sense' : s.tag.includes('申论') ? 'shenlun' : s.tag.includes('资') ? 'formula' : 'theory';
    entries.push({
      k: `smc_${s.id}`,
      s: scope,
      b: `入门速记 · ${s.tag}`,
      t: clip(s.front, 44),
      n: clip(s.back, 96),
      h: clip(`${s.front} ${s.back} ${s.mnemonic ?? ''}`, 120).toLowerCase(),
      a: { kind: 'route', route: { view: 'genesis_lab' } },
    });
  }

  for (const d of LAW_SCENARIO_DRILLS) {
    entries.push({
      k: `law_${d.id}`,
      s: 'common_sense',
      b: `法条实务 · ${d.lawTag}`,
      t: clip(d.scenario, 44),
      n: clip(`${d.legalBasis}：${d.options[d.answerIndex]}`, 96),
      h: clip(`${d.legalBasis} ${d.analysis}`, 120).toLowerCase(),
      a: { kind: 'route', route: { view: 'genesis_lab' } },
    });
  }

  for (const d of QUANT_INSTANT_KILL_DRILLS) {
    entries.push({
      k: `qik_${d.id}`,
      s: 'formula',
      b: `数量秒杀 · ${d.methodTag}`,
      t: clip(d.prompt, 44),
      n: clip(d.instantTrick, 96),
      h: clip(`${d.instantTrick} ${d.explanation}`, 120).toLowerCase(),
      a: { kind: 'route', route: { view: 'genesis_lab' } },
    });
  }

  for (const d of POLITICAL_CONFUSABLE_DRILLS) {
    entries.push({
      k: `pcf_${d.id}`,
      s: 'theory',
      b: '政治找茬 · 易混正误',
      t: clip(d.statement, 44),
      n: clip(d.rightText, 96),
      h: clip(`${d.rightText} ${d.trapPoint}`, 120).toLowerCase(),
      a: { kind: 'route', route: { view: 'genesis_lab' } },
    });
  }

  for (const d of POL_ECON_QUIZZES) {
    entries.push({
      k: `peq_${d.id}`,
      s: 'theory',
      b: '政经专题小测',
      t: clip(d.question, 44),
      n: clip(d.explanation, 96),
      h: clip(`${d.options.join(' ')} ${d.explanation}`, 120).toLowerCase(),
      a: { kind: 'route', route: { view: 'theory', initialSection: 'lecture' } },
    });
  }

  for (const d of DOC_FORMAT_QUIZ) {
    entries.push({
      k: `dfq_${d.id}`,
      s: 'shenlun',
      b: '公文格式速判',
      t: clip(d.question, 44),
      n: clip(d.explanation, 96),
      h: clip(`${d.options[d.answerIndex] ?? ''} ${d.explanation}`, 120).toLowerCase(),
      a: { kind: 'route', route: { view: 'shenlun', initialTab: 'formats' } },
    });
  }

  for (const d of MEGA_PRECISION_DRILLS) {
    const scope =
      d.subject === 'verbal'
        ? 'verbal'
        : d.subject === 'data'
          ? 'formula'
          : d.subject === 'judgment'
            ? 'judgment'
            : 'theory';
    entries.push({
      k: d.id,
      s: scope,
      b: `精题特训 · ${d.topic}`,
      t: clip(d.prompt, 44),
      n: clip(d.oneLineVerdict, 96),
      h: clip(`${d.options[d.answerIndex] ?? ''} ${d.detailExplanation}`, 120).toLowerCase(),
      a: { kind: 'route', route: { view: 'genesis_lab' } },
    });
  }

  for (const e of entries) {
    e.n = clip(e.n, 72);
    e.h = dedupHaystack(e.h, e.t, e.n, 78);
  }

  return {
    version: 1,
    total: entries.length,
    entries,
  };
}

export function buildSearchIndexShards(searchPayload) {
  const map = new Map(SEARCH_SHARD_SCOPES.map((sc) => [sc, []]));
  for (const entry of searchPayload.entries) {
    const bucket = map.get(entry.s);
    if (bucket) bucket.push(entry);
  }
  const shards = {};
  for (const sc of SEARCH_SHARD_SCOPES) {
    const list = map.get(sc) ?? [];
    shards[sc] = {
      version: 1,
      scope: sc,
      total: list.length,
      entries: list,
    };
  }
  const verbalAll = map.get('verbal') ?? [];
  const verbalWords = [];
  const verbalContext = [];
  const VERBAL_CONTEXT_PREFIXES = ['vc_', 'ctx_', 'rd_', 'rd2_', 'rf_', 'rdd_', 'rsd_', 'vpn_', 'voa_', 'mvp_v'];
  for (const e of verbalAll) {
    const key = String(e.k);
    if (VERBAL_CONTEXT_PREFIXES.some((prefix) => key.startsWith(prefix))) {
      verbalContext.push(e);
    } else {
      verbalWords.push(e);
    }
  }
  shards.verbal_words = {
    version: 1,
    scope: 'verbal_words',
    total: verbalWords.length,
    entries: verbalWords,
  };
  shards.verbal_context = {
    version: 1,
    scope: 'verbal_context',
    total: verbalContext.length,
    entries: verbalContext,
  };
  return shards;
}

export function buildVerbalLinkIndexPayload() {
  const contextWordsSet = new Set();
  for (const drill of IDIOM_CONTEXT_DRILLS) {
    for (const opt of drill.options) {
      for (const word of String(opt).split(/\s+/)) {
        const w = word.trim();
        if (w) contextWordsSet.add(w);
      }
    }
  }
  const confusableWordsSet = new Set();
  for (const pair of CONFUSABLE_WORD_PAIRS) {
    if (pair.left?.trim()) confusableWordsSet.add(pair.left.trim());
    if (pair.right?.trim()) confusableWordsSet.add(pair.right.trim());
  }
  return {
    version: 1,
    contextWords: [...contextWordsSet].sort(),
    confusableWords: [...confusableWordsSet].sort(),
  };
}

function readNorm(filePath) {
  return fs.existsSync(filePath) ? fs.readFileSync(filePath, 'utf8').replace(/\r\n/g, '\n') : null;
}

function main() {
  const checkOnly = process.argv.includes('--check');
  const searchPayload = buildSearchIndexPayload();
  const shards = buildSearchIndexShards(searchPayload);
  const verbalLinkPayload = buildVerbalLinkIndexPayload();

  const nextSearchJson = `${JSON.stringify(searchPayload)}\n`;
  const nextVerbalLinkJson = `${JSON.stringify(verbalLinkPayload)}\n`;

  const curSearch = readNorm(SEARCH_INDEX_PATH);
  const curVerbalLink = readNorm(VERBAL_LINK_PATH);

  if (checkOnly) {
    if (curSearch !== nextSearchJson) {
      console.error(
        `[build-search-index] ❌ ${path.relative(ROOT, SEARCH_INDEX_PATH)} 已过期，请运行 npm run build:search-index`
      );
      process.exit(1);
    }
    if (curVerbalLink !== nextVerbalLinkJson) {
      console.error(
        `[build-search-index] ❌ ${path.relative(ROOT, VERBAL_LINK_PATH)} 已过期，请运行 npm run build:search-index`
      );
      process.exit(1);
    }
    for (const sc of [...SEARCH_SHARD_SCOPES, ...VERBAL_SUB_SHARDS]) {
      const p = shardIndexPath(sc);
      const expected = `${JSON.stringify(shards[sc])}\n`;
      if (readNorm(p) !== expected) {
        console.error(
          `[build-search-index] ❌ ${path.relative(ROOT, p)} 已过期，请运行 npm run build:search-index`
        );
        process.exit(1);
      }
    }
    console.log(
      `[build-search-index] ✅ 索引一致（${searchPayload.total} 条全站索引 / ${SEARCH_SHARD_SCOPES.length} 主分片 + ${VERBAL_SUB_SHARDS.length} 言语子片，${verbalLinkPayload.contextWords.length} 语境关联词，${verbalLinkPayload.confusableWords.length} 易混词）`
    );
    process.exit(0);
  }

  fs.mkdirSync(DATA_DIR, { recursive: true });
  let updated = 0;
  if (curSearch !== nextSearchJson) {
    fs.writeFileSync(SEARCH_INDEX_PATH, nextSearchJson, 'utf8');
    updated += 1;
  }
  if (curVerbalLink !== nextVerbalLinkJson) {
    fs.writeFileSync(VERBAL_LINK_PATH, nextVerbalLinkJson, 'utf8');
    updated += 1;
  }
  for (const sc of [...SEARCH_SHARD_SCOPES, ...VERBAL_SUB_SHARDS]) {
    const p = shardIndexPath(sc);
    const nextShardJson = `${JSON.stringify(shards[sc])}\n`;
    if (readNorm(p) !== nextShardJson) {
      fs.writeFileSync(p, nextShardJson, 'utf8');
      updated += 1;
    }
  }
  const searchBytes = Buffer.byteLength(nextSearchJson, 'utf8');
  const linkBytes = Buffer.byteLength(nextVerbalLinkJson, 'utf8');
  console.log(
    `[build-search-index] ✅ 完成（${updated > 0 ? '已更新' : '无变化'}）：${searchPayload.total} 条（${(
      searchBytes / 1024
    ).toFixed(1)} KB / ${SEARCH_SHARD_SCOPES.length} 分片），关联词索引 ${(linkBytes / 1024).toFixed(1)} KB`
  );
}

const isEntry =
  process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));
if (isEntry) {
  main();
}
