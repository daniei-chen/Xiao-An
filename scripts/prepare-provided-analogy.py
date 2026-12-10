"""Transcribe a user-provided analogy handout into reviewed app records.

The handout contains 60 questions with answer letters and worked explanations.
This script preserves the source page range, removes runtime-unstable option
letters from explanations, and emits a typed data module plus a small source
ledger. It does not treat an answer-only handout as reviewed content.
"""
import hashlib
import json
import pathlib
import re
import sys

from pypdf import PdfReader


workspace = pathlib.Path(sys.argv[1])
pdf_path = pathlib.Path(sys.argv[2])
group = sys.argv[3] if len(sys.argv) > 3 else 'group1'
repo = workspace / '行测小助手'
label = pdf_path.name
source_sha256 = hashlib.sha256(pdf_path.read_bytes()).hexdigest()

if group == 'group2':
    max_number = 40
    question_page_indexes = [1, 2, 3]
    analysis_page_indexes = list(range(4, 17))
    question_pages_label = 'PDF第2—4页题目'
    analysis_pages_label = 'PDF第5—17页解析'
    output_name = 'providedAnalogyGroup2Data.ts'
    ledger_name = 'provided-analogy-group2-sources.json'
    id_prefix = 'provided_analogy2'
    revision = 'provided-analogy-group2-20261209-r1'
else:
    max_number = 60
    question_page_indexes = list(range(1, 6))
    analysis_page_indexes = list(range(6, 27))
    question_pages_label = 'PDF第2—6页题目'
    analysis_pages_label = 'PDF第7—27页解析'
    output_name = 'providedAnalogyData.ts'
    ledger_name = 'provided-analogy-sources.json'
    id_prefix = 'provided_analogy'
    revision = 'provided-analogy-20261209-r1'


def despace(value):
    value = str(value).replace('\r', '\n').replace('\u00a0', ' ')
    value = re.sub(r'公\s*众\s*号\s*【\s*公\s*务\s*员\s*师\s*兄\s*】\s*免\s*费\s*分\s*享', '', value)
    # Some PDFs place a space between every Chinese character and split
    # question numbers such as "1 0.". Remove only those layout spaces.
    value = re.sub(r'(?<=[\u4e00-\u9fffA-Za-z0-9])[ \t]+(?=[\u4e00-\u9fffA-Za-z0-9])', '', value)
    value = re.sub(r'(?<=\d)[ \t]+(?=\d|\.)', '', value)
    value = re.sub(r'(?<=[ABCD])[ \t]+(?=\.)', '', value)
    value = re.sub(r'【\s*答\s*案\s*】', '【答案】', value)
    value = re.sub(r'【\s*解\s*析\s*】', '【解析】', value)
    return value


def clean(value):
    value = despace(value)
    value = re.sub(r'(?m)^\s*\d+\s*$', '', value)
    value = re.sub(r'\s+', ' ', value)
    return value.strip()


def option_blocks(text):
    text = despace(text)
    matches = list(re.finditer(r'([ABCD])\.\s*', text))
    found = {}
    for index, match in enumerate(matches):
        letter = match.group(1)
        end = matches[index + 1].start() if index + 1 < len(matches) else len(text)
        found[letter] = clean(text[match.end():end])
    return [found.get(letter, '') for letter in 'ABCD']


def question_pages(reader):
    pages = []
    for page in [reader.pages[index] for index in question_page_indexes]:
        pages.append(page.extract_text() or '')

    # At two page breaks the last question's options are printed before the
    # next page's first question. The other page endings keep the options in
    # the same page as the question stem.
    carry = {} if group == 'group2' else {
        4: option_blocks(pages[0].split('1.', 1)[0]),
        14: option_blocks(pages[1].split('15.', 1)[0]),
    }

    questions = {}
    for page_index, page in zip(question_page_indexes, pages):
        body = re.sub(r'(?m)^\s*\d+\s*$', '', despace(page))
        headers = list(re.finditer(r'(?m)^\s*(\d{1,2})\.\s*(.+?)(?=\n|$)', body))
        for index, header in enumerate(headers):
            number = int(header.group(1))
            end = headers[index + 1].start() if index + 1 < len(headers) else len(body)
            section = body[header.end():end]
            options = carry.get(number) or option_blocks(section)
            stem = clean(header.group(2))
            if number in carry:
                stem = stem.rstrip('时')
            if len(options) != 4 or any(not option for option in options):
                raise ValueError(f'题目 {number} 无法解析出四个非空选项：{options}')
            questions[number] = {'number': number, 'stem': stem, 'options': options,
                                 'pages': [page_index + 1]}
    if sorted(questions) != list(range(1, max_number + 1)):
        raise ValueError(f'题目编号不完整：{sorted(questions)}')
    return questions


def explanation_pages(reader):
    pages = [re.sub(r'(?m)^\s*\d+\s*$', '', despace(reader.pages[index].extract_text() or ''))
             for index in analysis_page_indexes]
    text = '\n'.join(pages)
    page_ranges = []
    offset = 0
    for index, page in zip(analysis_page_indexes, pages):
        page_ranges.append((offset, offset + len(page), index + 1))
        offset += len(page) + 1
    pattern = re.compile(
        r'(?ms)^\s*(\d{1,2})\s*\.\s*【答案】\s*([A-D])\s*'
        r'(?:\n\s*\d+\s*)?\n?【解析】\s*(.*?)'
        r'(?=^\s*\d{1,2}\s*\.\s*【答案】|\Z)'
    )
    found = {}
    for match in pattern.finditer(text):
        found[int(match.group(1))] = {
            'answer': match.group(2),
            'analysis': clean(match.group(3)),
            'pages': [page for start, end, page in page_ranges
                      if start < match.end(3) and end > match.start()],
        }
    if sorted(found) != list(range(1, max_number + 1)):
        raise ValueError(f'解析编号不完整：{sorted(found)}')
    return found


def without_option_letters(text, options):
    result = text
    result = re.sub(r'(对比|比较)([ABCD](?:[、，,]?\s*[ABCD])+)([两三四]?项)',
                    lambda match: match.group(1) + '、'.join(
                        f'「{options[ord(letter) - 65]}」' for letter in re.findall('[ABCD]', match.group(2))), result)
    for letter, option in zip('ABCD', options):
        result = re.sub(rf'(?<![A-Za-z]){letter}\s*项', f'「{option}」', result)
        result = re.sub(rf'(?<![A-Za-z])选\s*{letter}(?![A-Za-z])', f'选「{option}」', result)
        result = re.sub(rf'(?<![A-Za-z]){letter}\s*选项', f'「{option}」选项', result)
        result = re.sub(rf'(?<![A-Za-z]){letter}\s*[:：]', f'「{option}」：', result)
    result = re.sub(
        r'(故正确答案为|参考答案为)\s*([ABCD])',
        lambda match: f'{match.group(1)}「{options[ord(match.group(2)) - 65]}」',
        result,
    )
    return clean(result)


def topic_for(stem, analysis):
    text = f'{stem} {analysis}'
    if re.search('近义|反义|并列|交叉|矛盾|同类|象征|比喻|褒义|贬义', text):
        return '并列反对'
    if re.search('种属|组成|包容|部分|整体', text):
        return '包容组成'
    if re.search('因果|目的|方式|条件|顺序', text):
        return '因果条件'
    if re.search('工具|场所|用途|对应|原料|地点|时间|职业|对象', text):
        return '功能场所'
    if re.search('偏正|动宾|词性|结构|主谓|修饰', text):
        return '语法结构'
    return '语义成语'


def stem_key(value):
    """Normalize a stem for duplicate detection across source formats."""
    return re.sub(r'[^0-9A-Za-z\u4e00-\u9fff]', '', str(value))


def load_json_array_from_ts(path):
    if not path.exists():
        return []
    text = path.read_text(encoding='utf-8')
    payload = text.split('=', 1)[1].strip().rstrip(';')
    return json.loads(payload)


def existing_stems():
    """Use the existing curated bank as the quality floor for new imports."""
    candidates = [repo / 'packages/core/src/majorAnalogyData.ts']
    baseline = workspace / 'tmp/major-upgrade/baseline.json'
    existing = {}
    if baseline.exists():
        for item in json.loads(baseline.read_text(encoding='utf-8')).get('ANALOGY_DRILLS', []):
            existing.setdefault(stem_key(item.get('stem', '')), item.get('id', 'baseline'))
    for path in candidates:
        for item in load_json_array_from_ts(path):
            existing.setdefault(stem_key(item.get('stem', '')), item.get('id', path.name))
    # Group 1 is the deterministic first tranche. Group 2 is deduped against it
    # after group 1 has been regenerated, so rerunning group 1 stays idempotent.
    if group == 'group2':
        for path in [repo / 'packages/core/src/providedAnalogyData.ts']:
            for item in load_json_array_from_ts(path):
                existing.setdefault(stem_key(item.get('stem', '')), item.get('id', path.name))
    return existing


reader = PdfReader(str(pdf_path))
questions = question_pages(reader)
explanations = explanation_pages(reader)
review_file = repo / 'packages/core/data/v022-analogy-review.json'
reviews = {row['id']: row for row in json.loads(review_file.read_text(encoding='utf-8'))['items']} if review_file.exists() else {}
review = {
    'status': 'pending',
    'revision': revision,
    'checkedAt': '2026-12-09',
    'checks': ['source', 'uniqueness', 'analysis'],
    'note': '已按用户提供讲义转录并保留逐项解析，尚未完成与独立题源的交叉复核。',
}
items = []
ledger = []
excluded = []
seen_stems = existing_stems()
for number in range(1, max_number + 1):
    question = questions[number]
    explanation = explanations[number]
    analysis = without_option_letters(explanation['analysis'], question['options'])
    if re.search(r'(?:[A-D]项|选[A-D]|^[A-D]\.)', analysis, re.M):
        raise ValueError(f'题目 {number} 解析仍含不稳定选项字母')
    if len(analysis) < 70:
        raise ValueError(f'题目 {number} 解析过短：{len(analysis)}')
    key = stem_key(question['stem'])
    if key in seen_stems:
        excluded.append({
            'questionNumber': number,
            'stem': question['stem'],
            'reason': '与已纳入题库的标准化题干重复',
            'conflictId': seen_stems[key],
        })
        continue
    answer_index = ord(explanation['answer']) - 65
    item_id = f'{id_prefix}_{number:02d}'
    checked = reviews.get(item_id)
    item_review = review
    if checked:
        if checked['pdfSha256'] != source_sha256 or checked['answer'] != question['options'][answer_index]:
            raise ValueError(f'{item_id} 题本或参考答案改变，必须重新复核')
        item_review = {'status': checked['status'], 'revision': 'provided-review-20261209-r2',
                       'checkedAt': '2026-12-09',
                       'checks': ['source', 'uniqueness', 'analysis'] if checked['status'] == 'reviewed' else ['source'],
                       'note': checked['reason']}
        analysis = checked.get('analysis', analysis)
    question_location = 'PDF第' + '、'.join(map(str, question['pages'])) + '页'
    analysis_location = 'PDF第' + '、'.join(map(str, explanation['pages'])) + '页'
    location = f'{question_location}题{number}，{analysis_location}解析'
    item = {
        'id': item_id,
        'topic': topic_for(question['stem'], analysis),
        'stem': question['stem'],
        'options': question['options'],
        'answerIndex': answer_index,
        'rule': checked.get('rule', analysis.split('第二步', 1)[0].strip()) if checked else analysis.split('第二步', 1)[0].strip(),
        'analysis': analysis,
        'review': item_review,
        'sourceRefs': [{'label': label, 'location': location}],
        'sourceRef': {
            'kind': 'provided_handout',
            'label': label,
            'pages': location,
            'note': checked['reason'] if checked else '答案与解析按讲义转录，本题暂列待复核。',
        },
    }
    items.append(item)
    seen_stems[key] = item['id']
    ledger.append({
        'id': item['id'],
        'questionNumber': number,
        'answer': explanation['answer'],
        'sourceLabel': label,
        'questionPages': question['pages'],
        'analysisPages': explanation['pages'],
        'originalAnalysis': explanation['analysis'],
        'analysisSha256': hashlib.sha256(explanation['analysis'].encode()).hexdigest(),
        'pdfSha256': source_sha256,
    })

out_dir = repo / 'packages/core/src'
out_dir.mkdir(parents=True, exist_ok=True)
(out_dir / output_name).write_text(
    "import type { AnalogyDrill } from './judgment.js';\n\n"
    "// Source transcription and per-item review. See v022-analogy-review.json.\n"
    "export const PROVIDED_ANALOGY_DRILLS: AnalogyDrill[] = "
    + json.dumps(items, ensure_ascii=False, indent=2) + ';\n',
    encoding='utf-8',
)
(repo / 'packages/core/data' / ledger_name).write_text(
    json.dumps({'pdfSha256': source_sha256, 'items': ledger, 'excluded': excluded}, ensure_ascii=False, indent=2),
    encoding='utf-8',
)
print(json.dumps({'items': len(items), 'excluded': len(excluded), 'pdfSha256': source_sha256}, ensure_ascii=False))
