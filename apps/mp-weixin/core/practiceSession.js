"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.parsePracticeDraft = parsePracticeDraft;
exports.getMistakeCauseTags = getMistakeCauseTags;
function parsePracticeDraft(raw, scope, now = Date.now()) {
    if (!raw || raw.length > 1000000)
        return null;
    try {
        const value = JSON.parse(raw);
        if (value.schema !== 1 || value.scope !== scope || !Number.isFinite(value.updatedAt)
            || value.updatedAt > now + 60000 || value.updatedAt < now - 30 * 86400000
            || !value.state || typeof value.state !== 'object')
            return null;
        return value;
    }
    catch {
        return null;
    }
}
function getMistakeCauseTags(category) {
    if (category === 'idioms')
        return ['词义不清', '搭配对象', '程度轻重', '感情色彩', '漏看关联线索', '粗心笔误'];
    if (category === 'judgment')
        return ['关系方向', '关系层级', '必要条件', '对应不完整', '漏看限定条件', '粗心笔误'];
    if (category === 'common_sense' || category === 'theory')
        return ['概念混淆', '条件遗漏', '时间节点', '原文表述', '粗心笔误'];
    return ['看错时间/单位', '公式记混', '估算偏差', '语境误判', '粗心笔误'];
}
