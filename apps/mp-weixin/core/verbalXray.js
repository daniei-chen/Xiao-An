"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.getWordCooccurrencePeers = getWordCooccurrencePeers;
exports.segmentVerbalXray = segmentVerbalXray;
const idiomContextDrills_js_1 = require("./idiomContextDrills.js");
const readingFragments_js_1 = require("./readingFragments.js");
const LOGICAL_SIGNALS = [
    '然而',
    '但是',
    '不过',
    '不仅如此',
    '不仅',
    '而是',
    '反而',
    '可见',
    '因此',
    '所以',
    '换言之',
    '也就是说',
    '事实上',
    '绝非',
    '并非',
    '甚至',
    '乃至',
    '进而',
    '其实',
    '固然',
    '诚然',
    '却',
];
let cachedPeerIndex = null;
function ensurePeerIndex() {
    if (cachedPeerIndex)
        return cachedPeerIndex;
    const idx = new Map();
    const addLink = (a, b, confusable) => {
        const wa = a.trim();
        const wb = b.trim();
        if (!wa || !wb || wa === wb)
            return;
        let mapA = idx.get(wa);
        if (!mapA) {
            mapA = new Map();
            idx.set(wa, mapA);
        }
        const prev = mapA.get(wb);
        if (prev) {
            prev.count += 1;
            if (confusable)
                prev.confusable = true;
        }
        else {
            mapA.set(wb, { count: 1, confusable });
        }
    };
    for (const pair of readingFragments_js_1.CONFUSABLE_WORD_PAIRS) {
        addLink(pair.left, pair.right, true);
        addLink(pair.right, pair.left, true);
    }
    for (const drill of idiomContextDrills_js_1.IDIOM_CONTEXT_DRILLS) {
        const tokens = Array.from(new Set(drill.options.flatMap((opt) => opt
            .split(/[\s、/／]+/)
            .map((w) => w.trim())
            .filter((w) => w.length >= 2))));
        for (let i = 0; i < tokens.length; i++) {
            for (let j = i + 1; j < tokens.length; j++) {
                addLink(tokens[i], tokens[j], false);
                addLink(tokens[j], tokens[i], false);
            }
        }
    }
    cachedPeerIndex = idx;
    return idx;
}
/**
 * 十年高频共现易混词图谱：返回同一考题选项或辨析对中最高频共现的干扰/对比词。
 */
function getWordCooccurrencePeers(word, limit = 6) {
    const key = word.trim();
    if (!key || limit <= 0)
        return [];
    const peers = ensurePeerIndex().get(key);
    if (!peers)
        return [];
    return Array.from(peers.entries())
        .map(([peerWord, meta]) => ({
        word: peerWord,
        count: meta.count,
        source: (meta.confusable ? 'confusable' : 'exam_options'),
    }))
        .sort((a, b) => Number(b.source === 'confusable') - Number(a.source === 'confusable') || b.count - a.count || a.word.localeCompare(b.word))
        .slice(0, limit);
}
/**
 * 言语 X-Ray 划词精读切分器：标注空格（__）、显式语境线索与高频转折/递进/因果提示词。
 */
function segmentVerbalXray(sentence, clues = []) {
    if (!sentence)
        return [];
    const cleanClues = clues
        .map((c) => c.trim())
        .filter((c) => c.length >= 2)
        .sort((a, b) => b.length - a.length);
    const tokens = [];
    for (const match of sentence.matchAll(/_{2,}/g)) {
        if (match.index !== undefined) {
            tokens.push({ start: match.index, end: match.index + match[0].length, type: 'blank' });
        }
    }
    const overlaps = (start, end) => tokens.some((t) => !(end <= t.start || start >= t.end));
    for (const clue of cleanClues) {
        let from = 0;
        while (from < sentence.length) {
            const idx = sentence.indexOf(clue, from);
            if (idx === -1)
                break;
            const end = idx + clue.length;
            if (!overlaps(idx, end)) {
                tokens.push({ start: idx, end, type: 'clue' });
            }
            from = end;
        }
    }
    for (const sig of LOGICAL_SIGNALS) {
        let from = 0;
        while (from < sentence.length) {
            const idx = sentence.indexOf(sig, from);
            if (idx === -1)
                break;
            const end = idx + sig.length;
            if (!overlaps(idx, end)) {
                tokens.push({ start: idx, end, type: 'signal' });
            }
            from = end;
        }
    }
    tokens.sort((a, b) => a.start - b.start);
    const result = [];
    let cursor = 0;
    for (const tok of tokens) {
        if (tok.start > cursor) {
            result.push({ type: 'text', text: sentence.slice(cursor, tok.start) });
        }
        result.push({ type: tok.type, text: sentence.slice(tok.start, tok.end) });
        cursor = tok.end;
    }
    if (cursor < sentence.length) {
        result.push({ type: 'text', text: sentence.slice(cursor) });
    }
    return result;
}
