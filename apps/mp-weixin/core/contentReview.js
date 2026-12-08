"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.formatContentSources = formatContentSources;
exports.summarizeContentReviews = summarizeContentReviews;
/** Keeps source identity in saved question snapshots after later bank updates. */
function formatContentSources(content) {
    if (!content.sourceRefs?.length)
        return '';
    return '\n\n【来源】\n' + content.sourceRefs.map(source => [source.label, source.location, source.url].filter(Boolean).join('\n')).join('\n\n');
}
/** Accepts loaded data so the home screen need not import any content libraries. */
function summarizeContentReviews(items) {
    const reviewed = items.filter((item) => item.review?.status === 'reviewed').length;
    const pending = items.filter((item) => item.review?.status === 'pending').length;
    return { total: items.length, reviewed, pending, unreviewed: items.length - reviewed - pending };
}
