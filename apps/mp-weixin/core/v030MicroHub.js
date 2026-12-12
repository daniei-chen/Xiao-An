"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.buildReflexSprintPool = buildReflexSprintPool;
exports.buildFragmentMixBatch = buildFragmentMixBatch;
exports.recommendTargetedMicroDrill = recommendTargetedMicroDrill;
/* ============================================================================
 * v0.3.0 碎片混刷 & 错题对症闭环中枢（Unified Micro Hub）
 * ----------------------------------------------------------------------------
 * 将言语、判断、资料、数量、政治/常识共 9 类细颗粒度题库统一成同构微专练视图，
 * 服务于：
 *   1) FSRS 雷达页「3 分钟全科碎片混刷」
 *   2) 复盘错题本「错题对症一键补漏」
 * ========================================================================== */
const cognitive_js_1 = require("./cognitive.js");
const v030VerbalJudgmentMicro_js_1 = require("./v030VerbalJudgmentMicro.js");
const v030ScienceHumanitiesMicro_js_1 = require("./v030ScienceHumanitiesMicro.js");
const v040ExamMicro_js_1 = require("./v040ExamMicro.js");
const v060ReflexMicro_js_1 = require("./v060ReflexMicro.js");
const v070ReflexScience_js_1 = require("./v070ReflexScience.js");
const v070ReflexHumanities_js_1 = require("./v070ReflexHumanities.js");
const v080AdvancedDrills_js_1 = require("./v080AdvancedDrills.js");
const genesisDrills_js_1 = require("./genesisDrills.js");
const shenlun_js_1 = require("./shenlun.js");
const v100MegaContent_js_1 = require("./v100MegaContent.js");
function fromVerbalPair(perCount) {
    return (0, v030VerbalJudgmentMicro_js_1.buildVerbalPairNuanceBatch)('all', perCount).map((d) => ({
        id: d.id,
        sourceModule: '双词微差快判',
        category: 'idioms',
        tagLabel: `${d.nuanceKind} · ${d.pairTitle}`,
        prompt: d.sentence,
        options: d.options,
        answerIndex: d.answerIndex,
        oneLineVerdict: d.oneLineVerdict,
        detailExplanation: d.explanation,
    }));
}
function fromReadingStruct(perCount) {
    return (0, v030VerbalJudgmentMicro_js_1.buildReadingStructureBatch)('all', perCount).map((d) => ({
        id: d.id,
        sourceModule: '主旨结构快刷',
        category: 'idioms',
        tagLabel: `${d.structure} · 标志「${d.signalWord}」`,
        prompt: d.prompt,
        highlightSegments: d.segments,
        options: d.options,
        answerIndex: d.answerIndex,
        oneLineVerdict: d.oneLineVerdict,
        detailExplanation: d.explanation,
    }));
}
function fromGraphicFeature(perCount) {
    return (0, v030VerbalJudgmentMicro_js_1.buildGraphicFeatureTriggerBatch)(perCount).map((d) => ({
        id: d.id,
        sourceModule: '特征图 3 秒反应',
        category: 'judgment',
        tagLabel: `特征图 · ${d.triggerHint}`,
        prompt: d.prompt,
        graphicPanels: d.panels,
        options: d.options,
        answerIndex: d.answerIndex,
        oneLineVerdict: d.oneLineVerdict,
        detailExplanation: d.explanation,
    }));
}
function fromAnalogySecondary(perCount) {
    return (0, v030VerbalJudgmentMicro_js_1.buildAnalogySecondaryBatch)('all', perCount).map((d) => ({
        id: d.id,
        sourceModule: '类比二级辨析',
        category: 'judgment',
        tagLabel: `${d.axis} · ${d.primaryRelation}`,
        prompt: `题干：${d.stem}`,
        options: d.options,
        answerIndex: d.answerIndex,
        oneLineVerdict: d.oneLineVerdict,
        detailExplanation: d.explanation,
    }));
}
function fromDefComponent(perCount) {
    return (0, v030VerbalJudgmentMicro_js_1.buildDefinitionComponentBatch)(perCount).map((d) => ({
        id: d.id,
        sourceModule: '定义成分高亮',
        category: 'judgment',
        tagLabel: `成分拆解 · ${d.term}`,
        prompt: d.prompt,
        highlightSegments: d.components,
        options: d.options,
        answerIndex: d.answerIndex,
        oneLineVerdict: d.oneLineVerdict,
        detailExplanation: d.explanation,
    }));
}
function fromDataPitfall(perCount) {
    return (0, v030ScienceHumanitiesMicro_js_1.buildDataQuickPitfallBatch)('all', perCount).map((d) => ({
        id: d.id,
        sourceModule: '5 秒微表找坑',
        category: 'data_analysis',
        tagLabel: `资料 · ${d.kind}`,
        prompt: d.prompt,
        miniTable: d.miniTable,
        options: d.options,
        answerIndex: d.answerIndex,
        oneLineVerdict: d.oneLineVerdict,
        detailExplanation: d.explanation,
    }));
}
function fromTruncation(perCount) {
    return (0, v030ScienceHumanitiesMicro_js_1.generateTruncationStrategyBatch)('all', perCount).map((d) => ({
        id: d.id,
        sourceModule: '截位策略',
        category: 'data_analysis',
        tagLabel: d.tier === 'wide' ? '宽差 >10%' : '窄差 <3%',
        prompt: d.prompt,
        options: d.options,
        answerIndex: d.answerIndex,
        oneLineVerdict: d.oneLineVerdict,
        detailExplanation: d.explanation,
    }));
}
function fromQuantEye(perCount) {
    return (0, v030ScienceHumanitiesMicro_js_1.buildQuantEyeBatch)('all', perCount).map((d) => ({
        id: d.id,
        sourceModule: '秒杀题眼 5 法',
        category: 'basic_calc',
        tagLabel: `数量 · ${d.method}`,
        prompt: d.prompt,
        highlightSegments: d.eyeSegments,
        options: d.options,
        answerIndex: d.answerIndex,
        oneLineVerdict: d.oneLineVerdict,
        detailExplanation: d.explanation,
    }));
}
function fromOneWordDiff(domain, perCount) {
    return (0, v030ScienceHumanitiesMicro_js_1.buildOneWordDiffBatch)(domain, perCount).map((d) => ({
        id: d.id,
        sourceModule: d.domain === '政治提法' ? '政治一字之差' : '常识一字之差',
        category: d.domain === '政治提法' ? 'theory' : 'common_sense',
        tagLabel: `${d.domain} · ${d.point}`,
        prompt: d.prompt,
        options: d.options,
        answerIndex: d.answerIndex,
        oneLineVerdict: d.oneLineVerdict,
        detailExplanation: d.explanation,
    }));
}
function fromLogicTranslation(perCount) {
    return (0, v040ExamMicro_js_1.buildLogicTranslationMicroBatch)('all', perCount).map((d) => ({
        id: d.id,
        sourceModule: '翻译推理 3 秒换算',
        category: 'judgment',
        tagLabel: d.ruleKind,
        prompt: d.prompt,
        highlightSegments: d.segments,
        options: d.options,
        answerIndex: d.answerIndex,
        oneLineVerdict: d.oneLineVerdict,
        detailExplanation: d.explanation,
    }));
}
function fromArgumentPk(perCount) {
    return (0, v040ExamMicro_js_1.buildArgumentPkMicroBatch)('all', perCount).map((d) => ({
        id: d.id,
        sourceModule: '削弱加强力度 PK',
        category: 'judgment',
        tagLabel: d.pkKind,
        prompt: d.prompt,
        highlightSegments: d.segments,
        options: d.options,
        answerIndex: d.answerIndex,
        oneLineVerdict: d.oneLineVerdict,
        detailExplanation: d.explanation,
    }));
}
function fromDataMentalJudge(perCount) {
    return (0, v040ExamMicro_js_1.buildDataMentalJudgeBatch)('all', perCount).map((d) => ({
        id: d.id,
        sourceModule: '不动笔 10 秒速判',
        category: 'data_analysis',
        tagLabel: `资料 · ${d.judgeKind}`,
        prompt: d.prompt,
        miniTable: d.miniTable,
        options: d.options,
        answerIndex: d.answerIndex,
        oneLineVerdict: d.oneLineVerdict,
        detailExplanation: d.explanation,
    }));
}
function fromShenlunSubheading(perCount) {
    return (0, v040ExamMicro_js_1.buildShenlunSubheadingBatch)('all', perCount).map((d) => ({
        id: d.id,
        sourceModule: '材料提炼小标题',
        category: 'shenlun',
        tagLabel: `申论 · ${d.theme}`,
        prompt: d.prompt,
        highlightSegments: d.segments,
        options: d.options,
        answerIndex: d.answerIndex,
        oneLineVerdict: d.oneLineVerdict,
        detailExplanation: d.explanation,
    }));
}
function fromReflexPool(pool, sourceModule, category, perCount) {
    return (0, cognitive_js_1.shuffleArray)(pool)
        .slice(0, perCount)
        .map((d) => ({
        id: d.id,
        sourceModule,
        category,
        tagLabel: d.tagLabel,
        prompt: d.prompt,
        highlightSegments: d.highlightSegments,
        options: d.options,
        answerIndex: d.answerIndex,
        oneLineVerdict: d.oneLineVerdict,
        detailExplanation: d.detailExplanation,
    }));
}
function fromData3Step(perCount) {
    return (0, cognitive_js_1.shuffleArray)(v080AdvancedDrills_js_1.DATA_3STEP_CHAIN_DRILLS)
        .slice(0, perCount)
        .map((d) => {
        const shuffled = (0, v080AdvancedDrills_js_1.shuffleDrillOptions)(d.step2Formula.options, d.step2Formula.answerIndex);
        return {
            id: d.id,
            sourceModule: '资料三步连环',
            category: 'data_analysis',
            tagLabel: `3步快判 · ${d.topic}`,
            prompt: `${d.material}\n${d.question}\n${d.step2Formula.prompt}`,
            options: shuffled.options,
            answerIndex: shuffled.answerIndex,
            oneLineVerdict: d.oneLineVerdict,
            detailExplanation: d.detailExplanation,
        };
    });
}
function fromGraphicTwin(perCount) {
    return (0, cognitive_js_1.shuffleArray)(v080AdvancedDrills_js_1.GRAPHIC_TWIN_BRANCH_DRILLS)
        .slice(0, perCount)
        .map((d) => {
        const shuffled = (0, v080AdvancedDrills_js_1.shuffleDrillOptions)(d.options, d.answerIndex);
        return {
            id: d.id,
            sourceModule: '双图分流树',
            category: 'judgment',
            tagLabel: d.pairTitle,
            prompt: d.prompt,
            graphicPanels: [d.panelA, d.panelB],
            options: shuffled.options,
            answerIndex: shuffled.answerIndex,
            oneLineVerdict: d.oneLineVerdict,
            detailExplanation: d.detailExplanation,
        };
    });
}
function fromShenlunTranslate(perCount) {
    return (0, cognitive_js_1.shuffleArray)(v080AdvancedDrills_js_1.SHENLUN_HIGHLIGHT_TRANSLATE_DRILLS)
        .slice(0, perCount)
        .map((d) => {
        const shuffled = (0, v080AdvancedDrills_js_1.shuffleDrillOptions)(d.options, d.answerIndex);
        return {
            id: d.id,
            sourceModule: '申论划词转译',
            category: 'shenlun',
            tagLabel: `划词转译 · ${d.theme}`,
            prompt: `口语现象「${d.colloquialPhrase}」对应申论规范词？`,
            highlightSegments: d.segments.map((seg) => ({
                text: seg.text,
                role: seg.isTarget ? 'trap' : 'plain',
            })),
            options: shuffled.options,
            answerIndex: shuffled.answerIndex,
            oneLineVerdict: d.oneLineVerdict,
            detailExplanation: d.detailExplanation,
        };
    });
}
function fromLawScenario(perCount) {
    return (0, cognitive_js_1.shuffleArray)(genesisDrills_js_1.LAW_SCENARIO_DRILLS)
        .slice(0, perCount)
        .map((d) => {
        const shuffled = (0, v080AdvancedDrills_js_1.shuffleDrillOptions)(d.options, d.answerIndex);
        return {
            id: d.id,
            sourceModule: '法条实务情景',
            category: 'common_sense',
            tagLabel: `${d.lawTag} · ${d.legalBasis}`,
            prompt: d.scenario,
            options: shuffled.options,
            answerIndex: shuffled.answerIndex,
            oneLineVerdict: `${d.legalBasis}：${d.options[d.answerIndex]}`,
            detailExplanation: d.analysis,
        };
    });
}
function fromQuantKill(perCount) {
    return (0, cognitive_js_1.shuffleArray)(genesisDrills_js_1.QUANT_INSTANT_KILL_DRILLS)
        .slice(0, perCount)
        .map((d) => {
        const shuffled = (0, v080AdvancedDrills_js_1.shuffleDrillOptions)(d.options, d.answerIndex);
        return {
            id: d.id,
            sourceModule: '数量 5 秒秒杀',
            category: 'basic_calc',
            tagLabel: d.methodTag,
            prompt: d.prompt,
            options: shuffled.options,
            answerIndex: shuffled.answerIndex,
            oneLineVerdict: d.instantTrick,
            detailExplanation: d.explanation,
        };
    });
}
function fromDocFormat(perCount) {
    return (0, cognitive_js_1.shuffleArray)(shenlun_js_1.DOC_FORMAT_QUIZ.filter((d) => d.options.length === 4))
        .slice(0, perCount)
        .map((d) => {
        const shuffled = (0, v080AdvancedDrills_js_1.shuffleDrillOptions)(d.options, d.answerIndex);
        return {
            id: d.id,
            sourceModule: '公文格式速判',
            category: 'shenlun',
            tagLabel: '公文格式 GB/T 9704',
            prompt: d.question,
            options: shuffled.options,
            answerIndex: shuffled.answerIndex,
            oneLineVerdict: `规范答案：${d.options[d.answerIndex]}`,
            detailExplanation: d.explanation,
        };
    });
}
function megaSubjectToCategory(subject) {
    if (subject === 'verbal')
        return 'idioms';
    if (subject === 'data')
        return 'data_analysis';
    if (subject === 'judgment')
        return 'judgment';
    return 'theory';
}
function megaSubjectLabel(subject) {
    if (subject === 'verbal')
        return '精准言语 40';
    if (subject === 'data')
        return '精准资料 40';
    if (subject === 'judgment')
        return '精准判断 40';
    return '政法红线 40';
}
function fromMegaPrecision(subject, perCount) {
    const safeCount = Math.max(0, Math.min(perCount, 40));
    return (0, v100MegaContent_js_1.buildMegaPrecisionBatch)(subject, safeCount).map((d) => ({
        id: d.id,
        sourceModule: megaSubjectLabel(d.subject),
        category: megaSubjectToCategory(d.subject),
        tagLabel: d.topic,
        prompt: d.prompt,
        options: d.options,
        answerIndex: d.answerIndex,
        oneLineVerdict: d.oneLineVerdict,
        detailExplanation: d.detailExplanation,
        optionAudit: [...d.optionAudit],
    }));
}
/**
 * 构建 60 秒条件反射极限冲刺题池（优先高区分度 4 选 1 精题 + 混刷微专练）。
 */
function buildReflexSprintPool(count = 60) {
    if (!Number.isInteger(count) || count < 0) {
        throw new Error(`buildReflexSprintPool: count 必须是 ≥0 的整数，收到 ${String(count)}`);
    }
    if (count === 0)
        return [];
    const megaPart = fromMegaPrecision('all', Math.min(40, count));
    const mixNeed = Math.max(0, count - megaPart.length);
    const mixPart = mixNeed > 0 ? buildFragmentMixBatch(mixNeed) : [];
    const seen = new Set();
    const combined = [];
    for (const item of (0, cognitive_js_1.shuffleArray)([...megaPart, ...mixPart])) {
        if (seen.has(item.id) || item.options.length < 2 || item.prompt.length > 180)
            continue;
        seen.add(item.id);
        combined.push(item);
    }
    // 补齐如果因为短题干筛选略少
    if (combined.length < count) {
        for (const d of (0, cognitive_js_1.shuffleArray)([...v100MegaContent_js_1.MEGA_PRECISION_DRILLS])) {
            if (combined.length >= count)
                break;
            if (seen.has(d.id))
                continue;
            seen.add(d.id);
            const batch = (0, v100MegaContent_js_1.buildMegaPrecisionBatch)(d.subject, 1);
            const one = batch[0];
            if (one) {
                combined.push({
                    id: one.id,
                    sourceModule: megaSubjectLabel(one.subject),
                    category: megaSubjectToCategory(one.subject),
                    tagLabel: one.topic,
                    prompt: one.prompt,
                    options: one.options,
                    answerIndex: one.answerIndex,
                    oneLineVerdict: one.oneLineVerdict,
                    detailExplanation: one.detailExplanation,
                    optionAudit: [...one.optionAudit],
                });
            }
        }
    }
    const safeCount = Math.max(0, Math.min(count, combined.length));
    return combined.slice(0, safeCount);
}
function buildFragmentMixBatch(count = 10) {
    if (!Number.isInteger(count) || count < 0) {
        throw new Error(`buildFragmentMixBatch: count 必须是 ≥0 的整数，实际收到 ${count}`);
    }
    if (count === 0)
        return [];
    const sliceEach = Math.max(2, Math.ceil(count / 4) + 1);
    const buckets = (0, cognitive_js_1.shuffleArray)([
        fromVerbalPair(sliceEach),
        fromReadingStruct(sliceEach),
        fromGraphicFeature(sliceEach),
        fromAnalogySecondary(sliceEach),
        fromDefComponent(sliceEach),
        fromDataPitfall(sliceEach),
        fromTruncation(sliceEach),
        fromQuantEye(sliceEach),
        fromOneWordDiff('all', sliceEach),
        fromLogicTranslation(sliceEach),
        fromArgumentPk(sliceEach),
        fromDataMentalJudge(sliceEach),
        fromShenlunSubheading(sliceEach),
        fromReflexPool(v060ReflexMicro_js_1.DATA_FORMULA_REFLEX_DRILLS, '5秒公式瞬识', 'data_analysis', sliceEach),
        fromReflexPool(v060ReflexMicro_js_1.VERBAL_ORDER_ANCHOR_DRILLS, '语句排序·首句与捆绑', 'idioms', sliceEach),
        fromReflexPool(v060ReflexMicro_js_1.LOGIC_BREAKTHROUGH_DRILLS, '朴素逻辑·突破口', 'judgment', sliceEach),
        fromReflexPool(v070ReflexScience_js_1.DATA_QUALITATIVE_DRILLS, '3秒定性快判', 'data_analysis', sliceEach),
        fromReflexPool(v070ReflexScience_js_1.ARGUMENT_KILLSHOT_DRILLS, '论证杀招秒判', 'judgment', sliceEach),
        fromReflexPool(v070ReflexScience_js_1.LOGIC_FALLACY_SET_DRILLS, '集合推理与谬误', 'judgment', sliceEach),
        fromReflexPool(v070ReflexHumanities_js_1.READING_DISTRACTOR_DRILLS, '干扰项5秒排雷', 'idioms', sliceEach),
        fromReflexPool(v070ReflexHumanities_js_1.SHENLUN_KEYWORDS_REWRITE_DRILLS, '10秒采分词改写', 'shenlun', sliceEach),
        fromReflexPool(v070ReflexHumanities_js_1.LEGAL_NUMBERS_MICRO_DRILLS, '高频法条数字', 'common_sense', sliceEach),
        fromData3Step(sliceEach),
        fromGraphicTwin(sliceEach),
        fromShenlunTranslate(sliceEach),
        fromLawScenario(sliceEach),
        fromQuantKill(sliceEach),
        fromDocFormat(sliceEach),
        fromMegaPrecision('verbal', sliceEach),
        fromMegaPrecision('data', sliceEach),
        fromMegaPrecision('judgment', sliceEach),
        fromMegaPrecision('politics_law', sliceEach),
    ]);
    const interleaved = [];
    let round = 0;
    while (interleaved.length < count) {
        let addedInRound = false;
        for (const bucket of buckets) {
            if (round < bucket.length) {
                interleaved.push(bucket[round]);
                addedInRound = true;
                if (interleaved.length >= count)
                    break;
            }
        }
        if (!addedInRound)
            break;
        round += 1;
    }
    return interleaved.slice(0, Math.min(count, interleaved.length));
}
function recommendTargetedMicroDrill(mistakes, count = 10) {
    if (!Number.isInteger(count) || count < 0) {
        throw new Error(`recommendTargetedMicroDrill: count 必须是 ≥0 的整数，实际收到 ${count}`);
    }
    const active = mistakes.filter((m) => !m.mastered);
    if (active.length === 0) {
        return {
            targetKey: 'fragment_mix',
            title: '3 分钟碎片混刷',
            badge: '全科保鲜',
            reason: '当前没有未掌握错题，已为你编排全科细颗粒微专练巩固手感。',
            mistakeCount: 0,
            category: 'idioms',
            items: buildFragmentMixBatch(count),
        };
    }
    const counts = new Map();
    for (const m of active) {
        const cat = m.category;
        const sub = `${m.subType ?? ''} ${m.subTypeLabel ?? ''}`.toLowerCase();
        let bucket;
        if (cat === 'data_analysis' || cat === 'one_table') {
            if (/列式|估算|公式|三步/.test(sub))
                bucket = 'data_3step';
            else
                bucket = /比重|混合|隔年|平均数|倍数/.test(sub) ? 'data_qualitative' : 'data_pitfall';
        }
        else if (cat === 'idioms') {
            if (/排序|衔接/.test(sub))
                bucket = 'verbal_order';
            else if (/干扰|偷换|无中生有|细节/.test(sub))
                bucket = 'reading_distractor';
            else if (/reading|fragment|主旨|阅读/.test(sub))
                bucket = 'reading_struct';
            else
                bucket = 'verbal_nuance';
        }
        else if (cat === 'judgment') {
            if (/双图|分流/.test(sub))
                bucket = 'graphic_twin';
            else if (/graphic|spatial|图推|空间/.test(sub))
                bucket = 'graphic_feature';
            else if (/def|定义/.test(sub))
                bucket = 'def_component';
            else if (/translation|翻译|规则/.test(sub))
                bucket = 'logic_translation';
            else if (/朴素|组合排列|breakthrough/.test(sub))
                bucket = 'logic_breakthrough';
            else if (/集合|欧拉|谬误/.test(sub))
                bucket = 'logic_fallacy';
            else if (/logic|削弱|加强|论证|因果/.test(sub))
                bucket = 'argument_killshot';
            else
                bucket = 'analogy_secondary';
        }
        else if (cat === 'basic_calc' || cat === 'number_series') {
            bucket = 'quant_eye';
        }
        else if (cat === 'theory') {
            bucket = 'theory_diff';
        }
        else if (cat === 'common_sense') {
            bucket = /法|宪|民法|刑法|行政|公务员/.test(sub) ? 'legal_numbers' : 'cs_diff';
        }
        else if (cat === 'shenlun') {
            if (/转译|划词/.test(sub))
                bucket = 'shenlun_translate';
            else
                bucket = /改写|采分|概括|规范/.test(sub) ? 'shenlun_rewrite' : 'shenlun_subheading';
        }
        else {
            bucket = 'fragment_mix';
        }
        counts.set(bucket, (counts.get(bucket) ?? 0) + 1);
    }
    const ranked = [...counts.entries()].sort((a, b) => b[1] - a[1]);
    const [topKey, topCount] = ranked[0] ?? ['fragment_mix', 0];
    switch (topKey) {
        case 'data_pitfall':
            return {
                targetKey: topKey,
                title: '5 秒微表找坑',
                badge: '资料排雷',
                reason: `未掌握错题中资料分析占 ${topCount} 道，专练「时间 / 单位 / 主体」微表格找坑。`,
                mistakeCount: topCount,
                category: 'data_analysis',
                items: fromDataPitfall(count),
            };
        case 'reading_struct':
            return {
                targetKey: topKey,
                title: '主旨结构快刷',
                badge: '阅读重心',
                reason: `未掌握错题中片段/语句类占 ${topCount} 道，强化「铺垫 / 主旨 / 陷阱」三色识别。`,
                mistakeCount: topCount,
                category: 'idioms',
                items: fromReadingStruct(count),
            };
        case 'verbal_nuance':
            return {
                targetKey: topKey,
                title: '双词微差快判',
                badge: '言语补强',
                reason: `未掌握错题中词语填空辨析占 ${topCount} 道，二选一专攻语义轻重与搭配微差。`,
                mistakeCount: topCount,
                category: 'idioms',
                items: fromVerbalPair(count),
            };
        case 'graphic_feature':
            return {
                targetKey: topKey,
                title: '特征图 3 秒反应',
                badge: '图推提速',
                reason: `未掌握错题中图推/空间占 ${topCount} 道，见到高频特征图 3 秒锁定考察规律。`,
                mistakeCount: topCount,
                category: 'judgment',
                items: fromGraphicFeature(count),
            };
        case 'def_component':
            return {
                targetKey: topKey,
                title: '定义成分高亮',
                badge: '要素拆解',
                reason: `未掌握错题中定义判断占 ${topCount} 道，练习四色要素核验防偷换概念。`,
                mistakeCount: topCount,
                category: 'judgment',
                items: fromDefComponent(count),
            };
        case 'logic_translation':
            return {
                targetKey: topKey,
                title: '翻译推理 3 秒换算',
                badge: '翻译快反',
                reason: `未掌握错题中形式逻辑规则占 ${topCount} 道，强化逆否、摩根与除非否则条件反射。`,
                mistakeCount: topCount,
                category: 'judgment',
                items: fromLogicTranslation(count),
            };
        case 'argument_pk':
            return {
                targetKey: topKey,
                title: '削弱加强力度 PK',
                badge: '论证二选一',
                reason: `未掌握错题中削弱/加强论证占 ${topCount} 道，拆桥/他因/因果倒置高对比速判。`,
                mistakeCount: topCount,
                category: 'judgment',
                items: fromArgumentPk(count),
            };
        case 'shenlun_subheading':
            return {
                targetKey: topKey,
                title: '材料提炼小标题',
                badge: '申论总括',
                reason: `未掌握错题中申论提炼占 ${topCount} 道，专治照抄口语与拔高空话失分。`,
                mistakeCount: topCount,
                category: 'shenlun',
                items: fromShenlunSubheading(count),
            };
        case 'analogy_secondary':
            return {
                targetKey: topKey,
                title: '类比二级辨析',
                badge: '判断攻坚',
                reason: `未掌握错题中类比/逻辑占 ${topCount} 道，直击二选一常见二级考点。`,
                mistakeCount: topCount,
                category: 'judgment',
                items: fromAnalogySecondary(count),
            };
        case 'quant_eye':
            return {
                targetKey: topKey,
                title: '秒杀题眼 5 法',
                badge: '数量破局',
                reason: `未掌握错题中数算类占 ${topCount} 道，训练代入/奇偶/倍数/尾数/赋值五法识别。`,
                mistakeCount: topCount,
                category: 'basic_calc',
                items: fromQuantEye(count),
            };
        case 'theory_diff':
            return {
                targetKey: topKey,
                title: '政治提法 · 一字之差',
                badge: '政治纠偏',
                reason: `未掌握错题中政治理论占 ${topCount} 道，集中排查高频“换一字即错”命题坑。`,
                mistakeCount: topCount,
                category: 'theory',
                items: fromOneWordDiff('政治提法', count),
            };
        case 'cs_diff':
            return {
                targetKey: topKey,
                title: '常识节点 · 一字之差',
                badge: '常识排坑',
                reason: `未掌握错题中常识判断占 ${topCount} 道，快判核心时间与制度一字错位。`,
                mistakeCount: topCount,
                category: 'common_sense',
                items: fromOneWordDiff('常识节点', count),
            };
        case 'data_qualitative':
            return {
                targetKey: topKey,
                title: '资料 3 秒定性快判',
                badge: '定性瞬杀',
                reason: `未掌握错题中比重/混合/隔年增长占 ${topCount} 道，专练不动笔定性判断区间与升降。`,
                mistakeCount: topCount,
                category: 'data_analysis',
                items: fromReflexPool(v070ReflexScience_js_1.DATA_QUALITATIVE_DRILLS, '3秒定性快判', 'data_analysis', count),
            };
        case 'verbal_order':
            return {
                targetKey: topKey,
                title: '语句排序 · 首句与捆绑',
                badge: '语序秒排',
                reason: `未掌握错题中语句衔接/排序占 ${topCount} 道，专攻指代锚定与发语排除。`,
                mistakeCount: topCount,
                category: 'idioms',
                items: fromReflexPool(v060ReflexMicro_js_1.VERBAL_ORDER_ANCHOR_DRILLS, '语句排序·首句与捆绑', 'idioms', count),
            };
        case 'reading_distractor':
            return {
                targetKey: topKey,
                title: '四大干扰项 5 秒排雷',
                badge: '避坑特训',
                reason: `未掌握错题中阅读理解占 ${topCount} 道，集中识别偷换概念/无中生有/强加因果/绝对化。`,
                mistakeCount: topCount,
                category: 'idioms',
                items: fromReflexPool(v070ReflexHumanities_js_1.READING_DISTRACTOR_DRILLS, '干扰项5秒排雷', 'idioms', count),
            };
        case 'logic_breakthrough':
            return {
                targetKey: topKey,
                title: '朴素逻辑 · 突破口秒锁',
                badge: '突破口',
                reason: `未掌握错题中朴素逻辑占 ${topCount} 道，集中强化确定信息与最大信息优先法。`,
                mistakeCount: topCount,
                category: 'judgment',
                items: fromReflexPool(v060ReflexMicro_js_1.LOGIC_BREAKTHROUGH_DRILLS, '朴素逻辑·突破口', 'judgment', count),
            };
        case 'logic_fallacy':
            return {
                targetKey: topKey,
                title: '集合推理与逻辑谬误',
                badge: '规则排雷',
                reason: `未掌握错题中集合/推理类占 ${topCount} 道，专项加固换位、上下反对与常见谬误。`,
                mistakeCount: topCount,
                category: 'judgment',
                items: fromReflexPool(v070ReflexScience_js_1.LOGIC_FALLACY_SET_DRILLS, '集合推理与谬误', 'judgment', count),
            };
        case 'argument_killshot':
            return {
                targetKey: topKey,
                title: '论证杀招秒判',
                badge: '论证核心',
                reason: `未掌握错题中削弱/加强占 ${topCount} 道，强化搭桥/拆桥/因果倒置与另有他因直觉。`,
                mistakeCount: topCount,
                category: 'judgment',
                items: fromReflexPool(v070ReflexScience_js_1.ARGUMENT_KILLSHOT_DRILLS, '论证杀招秒判', 'judgment', count),
            };
        case 'shenlun_rewrite':
            return {
                targetKey: topKey,
                title: '10 秒采分词改写',
                badge: '阅卷上位词',
                reason: `未掌握错题中申论表达占 ${topCount} 道，专练把口语材料即时转化成阅卷高分词组。`,
                mistakeCount: topCount,
                category: 'shenlun',
                items: fromReflexPool(v070ReflexHumanities_js_1.SHENLUN_KEYWORDS_REWRITE_DRILLS, '10秒采分词改写', 'shenlun', count),
            };
        case 'legal_numbers':
            return {
                targetKey: topKey,
                title: '高频法条数字与主体',
                badge: '法律精准卡',
                reason: `未掌握错题中法律条文占 ${topCount} 道，集中突击复议/诉讼/处罚/民法典最新数字。`,
                mistakeCount: topCount,
                category: 'common_sense',
                items: fromReflexPool(v070ReflexHumanities_js_1.LEGAL_NUMBERS_MICRO_DRILLS, '高频法条数字', 'common_sense', count),
            };
        case 'data_3step':
            return {
                targetKey: topKey,
                title: '资料 10 秒三步连环',
                badge: '列式提速',
                reason: `未掌握错题中资料列式与估算占 ${topCount} 道，用「判题型→选列式→挑口诀」三步消除算错算慢。`,
                mistakeCount: topCount,
                category: 'data_analysis',
                items: fromData3Step(count),
            };
        case 'graphic_twin':
            return {
                targetKey: topKey,
                title: '图推双图分流树',
                badge: '特征辨析',
                reason: `未掌握错题中图推特征图分流占 ${topCount} 道，把长得像但走不同规律的双图并排比对。`,
                mistakeCount: topCount,
                category: 'judgment',
                items: fromGraphicTwin(count),
            };
        case 'shenlun_translate':
            return {
                targetKey: topKey,
                title: '微段落划词→规范转译',
                badge: '规范升格',
                reason: `未掌握错题中申论转译占 ${topCount} 道，练“划出基层口语→一键转译规范得分词”。`,
                mistakeCount: topCount,
                category: 'shenlun',
                items: fromShenlunTranslate(count),
            };
        default:
            return {
                targetKey: 'fragment_mix',
                title: '3 分钟碎片混刷',
                badge: '全科加固',
                reason: `当前待巩固错题共 ${active.length} 道，为你编排跨科高密度微专练巩固手感。`,
                mistakeCount: active.length,
                category: 'idioms',
                items: buildFragmentMixBatch(count),
            };
    }
}
