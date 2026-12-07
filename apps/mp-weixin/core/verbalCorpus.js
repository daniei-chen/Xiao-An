"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.VERBAL_WORD_FREQUENCIES = exports.VERBAL_CORPUS_META = void 0;
exports.getVerbalWordFrequency = getVerbalWordFrequency;
const verbalCorpusData_js_1 = require("./verbalCorpusData.js");
Object.defineProperty(exports, "VERBAL_CORPUS_META", { enumerable: true, get: function () { return verbalCorpusData_js_1.VERBAL_CORPUS_META; } });
Object.defineProperty(exports, "VERBAL_WORD_FREQUENCIES", { enumerable: true, get: function () { return verbalCorpusData_js_1.VERBAL_WORD_FREQUENCIES; } });
const WORD_FREQUENCIES = new Map(verbalCorpusData_js_1.VERBAL_WORD_FREQUENCIES.map((row) => [row.word, row]));
function getVerbalWordFrequency(word) {
    return WORD_FREQUENCIES.get(word.trim()) ?? null;
}
