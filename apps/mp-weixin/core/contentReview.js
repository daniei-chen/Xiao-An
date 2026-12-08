"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.summarizeContentReviews = summarizeContentReviews;
/** Accepts loaded data so the home screen need not import any content libraries. */
function summarizeContentReviews(items) {
    const reviewed = items.filter((item) => item.review?.status === 'reviewed').length;
    const pending = items.filter((item) => item.review?.status === 'pending').length;
    return { total: items.length, reviewed, pending, unreviewed: items.length - reviewed - pending };
}
