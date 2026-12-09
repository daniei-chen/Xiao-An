"""Prepare a source-preserving study batch from the verified local paper cache.

This is an editorial preparation command, not a network import at runtime.
The app receives TypeScript data. The separate ledger retains original text,
reference answers, and fingerprints so subsequent reviews can reproduce them.
"""
import collections
import hashlib
import html
import json
import pathlib
import re
import sys

workspace = pathlib.Path(sys.argv[1])
repo = workspace / '行测小助手'
cache = workspace / 'tmp'
baseline = json.loads((cache / 'v0.0.21/baseline.json').read_text(encoding='utf-8'))
revision = 'a56ec4dc22fbf4b759cc40b05638401e0ddbb901'
review_date = '2026-12-09'
source_rows = []
report = collections.Counter()


def clean(value):
    value = re.sub(r'<(?:br\s*/?|/p)>', '\n', str(value), flags=re.I)
    return html.unescape(re.sub(r'<[^>]+>', '', value)).replace('\r', '').strip()


def fingerprint(value):
    return hashlib.sha256(json.dumps(value, ensure_ascii=False, sort_keys=True,
                                     separators=(',', ':')).encode()).hexdigest()


def identity(stem, options):
    # Ignore lettering, spaces, and punctuation, including blank glyphs.
    return re.sub(r'[^\u4e00-\u9fff\da-z]', '', stem.lower()) + '|' + '|'.join(sorted(
        re.sub(r'[^\u4e00-\u9fff\da-z]', '', option.lower()) for option in options))


def text_identity(text):
    """Identify the same prompt even when a source changed option formatting."""
    return re.sub(r'[^\u4e00-\u9fff\da-z]', '', clean(text).lower())


def reading_prefix_identity(text):
    """Match the app's material guard, which uses the first 40 visible chars."""
    return re.sub(r'[^\u4e00-\u9fff\da-z]', '', clean(text).lower())[:40]


def source(paper, question):
    url = f"https://github.com/Sireneason/xingce-quiz/blob/{revision}/data/papers/{paper['id']}.json"
    return {'label': f"{paper['paper']}（公开回忆资料）", 'url': url,
            'location': f"题号 {question['n']} · qid {question['qid']}"}


def record(item, paper, question, adaptation='题文转录，原选项字母替换为选项内容'):
    source_rows.append({'id': item['id'], 'source': source(paper, question),
                        'paperId': paper['id'], 'year': paper['year'],
                        'question': question, 'sha256': fingerprint(question),
                        'adaptation': adaptation, 'reviewStatus': 'source-checked',
                        'reviewedAt': review_date})


def without_letters(text, options):
    text = re.sub(r'(?:故|所以|因此)?(?:本题)?(?:正确|参考)?答案(?:为|是|选|选择)\s*[:：]?\s*([ABCD])\s*[。.]?',
                  lambda match: f'参考答案为「{options[ord(match[1]) - 65]}」。', text)

    def group(match):
        letters = re.findall('[ABCD]', match[0])
        return '、'.join(f'「{options[ord(letter) - 65]}」' for letter in letters)

    text = re.sub(r'[ABCD](?:\s*[、，,和及或与]\s*[ABCD])*\s*(?:两|三|四)?(?:个)?(?:选)?项', group, text)
    text = re.sub(r'(?:排除|选择|选|保留)\s*([ABCD])(?=[\s，。；、]|$)',
                  lambda match: match[0].replace(match[1], f'「{options[ord(match[1])-65]}」'), text)
    text = re.sub(r'([ABCD])\s*[:：]', lambda match: f'「{options[ord(match[1])-65]}」', text)
    return text


def audits(text, options):
    # Keep shared exclusion arguments intact. Splitting at the next option can
    # otherwise leave a definition without its actual contextual judgment.
    matches = list(re.finditer(r'(?<![A-Za-z、])[ABCD]\s*项', text))
    found = {}
    for index, match in enumerate(matches):
        letter = match[0][0]
        end = matches[index + 1].start() if index + 1 < len(matches) else len(text)
        paragraph_start = text.rfind('\n', 0, match.start()) + 1
        paragraph_end = text.find('\n', match.end())
        if paragraph_end == -1:
            paragraph_end = len(text)
        part = text[match.start():min(end, paragraph_end)].strip()
        if re.search(r'[，、：,:]$', part) or not re.search('当选|排除|不符|不当|符合|正确|错误|契合|不匹配|无关', part):
            part = text[paragraph_start:paragraph_end].strip()
        part = re.split(r'故正确答案|因此正确答案|【文段出处】|【成语积累】', part)[0].strip()
        if re.search(r'[，、：,:]$', part) or not re.search('当选|排除|不符|不当|符合|正确|错误|契合|不匹配|无关', part):
            return None
        part = without_letters(part, options)
        if len(part) >= 25:
            found.setdefault(letter, part)
    return [found[letter] for letter in 'ABCD'] if len(found) == 4 else None


def valid(paper, question, material):
    if material or question.get('missing') or question.get('type') != 'single':
        return False
    raw = json.dumps(question, ensure_ascii=False)
    if any(token in raw for token in ['<img', '$', '\\frac', '有争议', '存在争议', '不够严谨', '争议题', '答案不唯一']):
        return False
    options = [clean(row['t']) for row in question['opts']]
    answer = question.get('ans', [])
    analysis = clean(question.get('analysis', ''))
    if len(options) != 4 or len(set(options)) != 4 or len(answer) != 1 or answer[0] not in 'ABCD':
        return False
    if len(analysis) < 100 or len(analysis) > 2400:
        return False
    conclusion = re.findall(r'(?:正确答案|答案)(?:为|是)\s*[:：]?\s*([ABCD])', analysis)
    if not conclusion or conclusion[-1] != answer[0]:
        return False
    return True


def parse_existing_array(filename):
    path = repo / 'packages/core/src' / filename
    if not path.exists():
        return []
    text = path.read_text(encoding='utf-8')
    start = text.find('=') + 1
    end = text.rfind(';')
    if start <= 0 or end <= start:
        return []
    return json.loads(text[start:end].strip())


def emit(filename, type_name, import_from, export_name, items):
    previous = parse_existing_array(filename)
    merged = []
    seen = set()
    for item in [*previous, *items]:
        if item['id'] in seen:
            continue
        seen.add(item['id'])
        merged.append(item)
    text = f"import type {{ {type_name} }} from './{import_from}.js';\n\n"
    text += '// Source-transcribed public recollections. See the source ledger for exact originals.\n'
    text += f'export const {export_name}: {type_name}[] = '
    text += json.dumps(merged, ensure_ascii=False, indent=2) + ';\n'
    (repo / 'packages/core/src' / filename).write_text(text, encoding='utf-8')
    report[f'{export_name}_previous'] = len(previous)
    report[f'{export_name}_added'] = len(merged) - len(previous)
    report[f'{export_name}_final'] = len(merged)


def select(records, baseline_name, target, mapper):
    old = baseline[baseline_name]
    fields = {'IDIOM_CONTEXT_DRILLS': 'sentence', 'READING_FRAGMENT_DRILLS': 'passage',
              'ANALOGY_DRILLS': 'stem', 'DEFINITION_DRILLS': 'definition',
              'COMMON_SENSE_DRILLS': 'question'}
    field = fields[baseline_name]
    key_fn = reading_prefix_identity if baseline_name == 'READING_FRAGMENT_DRILLS' else text_identity
    seen = {key_fn(row[field]) for row in old}
    results = []
    # Prefer shorter, explicit analyses and rotate years to avoid one-paper runs.
    ordered = sorted(records, key=lambda pair: (-pair[0]['year'], len(clean(pair[1].get('analysis', ''))), pair[1]['qid']))
    strata = collections.defaultdict(list)
    for pair in ordered:
        strata[pair[0]['year']].append(pair)
    ordered = []
    while any(strata.values()):
        for year in sorted(strata, reverse=True):
            if strata[year]:
                ordered.append(strata[year].pop(0))
    for paper, question in ordered:
        options = [clean(row['t']) for row in question['opts']]
        item = mapper(paper, question, options)
        if item is None:
            continue
        # Deduplicate the rendered app payload. Source stems may encode the
        # same blank with different underscore counts or line breaks.
        key = key_fn(item[field])
        if key in seen:
            continue
        seen.add(key)
        results.append(item)
        record(item, paper, question)
        if len(results) + len(old) >= target:
            break
    report[baseline_name] = len(results) + len(old)
    return results


def metadata(paper, question):
    return {'sourceRefs': [source(paper, question)]}


def context(paper, question, options):
    raw = clean(question['analysis'])
    reasons = audits(raw, options)
    if reasons is None:
        return None
    options = [' '.join(option.split()) for option in options]
    stem = clean(question['stem'])
    stem = re.split(r'\n\s*(?:依次|分别)?填入|\n\s*(?:下列|以下).*最恰当|\n\s*依次.*横线', stem)[0]
    stem = re.sub(r'[ _\u00a0\u3000]{2,}|（\s*）|\(\s*\)', '______', stem)
    blanks = stem.count('______')
    if not 1 <= blanks <= 3 or any(len(option.split()) != blanks for option in options):
        return None
    quotes = re.findall('[“「]([^”」]{2,30})[”」]', raw)
    clues = list(dict.fromkeys(quote for quote in quotes if quote in stem and '______' not in quote))[:4]
    if not clues:
        return None
    # The source's actual solution establishes the skill, never the word length alone.
    skills = [('感情色彩', '感情色彩'), ('搭配', '搭配对象'), ('程度', '程度轻重')]
    skill = next((label for token, label in skills if token in raw), '语境照应')
    return {'id': f"major_ctx_{question['qid']}", 'tag': '公开题卷精选', 'difficulty': '进阶',
            'sourceTag': f"{paper['year']} {paper['region']} · 公开回忆资料 Q{question['n']}",
            'sourceRef': {'kind': 'public_recollection', **source(paper, question),
                          'note': '参考答案与逐项解析来自固定版本公开题卷，未标作官方原卷。'},
            'skill': skill, 'sentence': stem, 'options': options,
            'answerIndex': ord(question['ans'][0]) - 65,
            'keyPoint': ' · '.join(f'“{clue}”' for clue in clues),
            'contextClues': clues, 'analysis': without_letters(raw, options),
            'optionAudit': reasons}


def reading(paper, question, options):
    raw = clean(question['analysis'])
    if audits(raw, options) is None:
        return None
    analysis = without_letters(raw, options)
    if re.search(r'(?<![A-Za-z])[ABCD](?![A-Za-z])', analysis):
        return None
    stem = clean(question['stem'])
    if len(stem) < 120 or any(len(option) < 5 for option in options):
        return None
    parts = re.split(r'\n(?=[^\n]{5,80}[：:?？]\s*$)', stem)
    passage, prompt = (parts[0], parts[1]) if len(parts) == 2 else (stem, '请选择最符合文意的一项')
    return {'id': f"major_read_{question['qid']}", 'questionType': prompt.rstrip('：:?？'),
            'passage': passage, 'options': options, 'answerIndex': ord(question['ans'][0]) - 65,
            'analysis': analysis, 'sourceTag': source(paper, question)['label'],
            **metadata(paper, question)}


def analogy(paper, question, options):
    raw = clean(question['analysis'])
    if audits(raw, options) is None:
        return None
    topics = [('语法', '语法结构'), ('近义', '语义成语'), ('反义', '语义成语'),
              ('组成', '包容组成'), ('种属', '包容组成'), ('并列', '并列反对'),
              ('因果', '因果条件'), ('条件', '因果条件'), ('功能', '功能场所'), ('场所', '功能场所')]
    first = re.split(r'第二步[：:]|[ABCD]\s*项', raw)[0].strip()
    topic = next((label for token, label in topics if token in first), None)
    if topic is None:
        return None
    return {'id': f"major_analogy_{question['qid']}", 'topic': topic,
            'stem': clean(question['stem']), 'options': options,
            'answerIndex': ord(question['ans'][0]) - 65,
            'rule': first, 'analysis': without_letters(raw, options), **metadata(paper, question)}


def definition(paper, question, options):
    raw = clean(question['analysis'])
    if audits(raw, options) is None:
        return None
    stem = clean(question['stem'])
    prompt = re.search(r'根据(?:上述|以上|这[一些])定义', stem)
    if not prompt or prompt.start() < 35:
        return None
    chunks = [stem[:prompt.start()].strip(), stem[prompt.start():].strip()]
    key = re.search(r'(?:关键信息|关键词|要点)[为是]*[：:。]\s*(.*?)(?=\n第二步|\n[ABCD]\s*项)', raw, re.S)
    if not key or len(key[1]) < 8:
        return None
    term = re.match(r'([^，。；：\n]{2,18}?)(?:是指|，是指|指的是|指|：)', chunks[0])
    return {'id': f"major_definition_{question['qid']}",
            'term': term[1] if term else '定义要件判断',
            'definition': chunks[0], 'question': chunks[1], 'options': options,
            'answerIndex': ord(question['ans'][0]) - 65, 'keyElements': key[1],
            'analysis': without_letters(raw, options), **metadata(paper, question)}


def common(paper, question, options):
    raw = clean(question['analysis'])
    if audits(raw, options) is None:
        return None
    # This batch covers stable history/culture and basic science/geography.
    # Legal and current-affairs content requires a separately dated legal review.
    topic = {'人文常识': '历史人文', '科技常识': '科技地理', '地理国情': '科技地理'}.get(question['tag'])
    if topic is None or any(token in raw for token in ['目前世界', '世界最新', '最新研究', '治疗剂量']):
        return None
    return {'id': f"major_common_{question['qid']}", 'topic': topic,
            'question': clean(question['stem']), 'options': options,
            'answerIndex': ord(question['ans'][0]) - 65,
            'rule': f"{paper['year']} {paper['region']} · {question['tag']} · 历年题语境",
            'analysis': without_letters(raw, options), **metadata(paper, question)}


def political_items(records, target):
    items = []
    seen = set()
    existing_ids = {item['id'] for item in baseline['POLITICAL_COMBO_DRILLS']}
    nums = '①②③④'
    candidates = [(paper, question) for paper, question in records if paper['m'] == 1]
    candidates.sort(key=lambda pair: (-pair[0]['year'], pair[1]['qid']))
    # First preserve native combination questions. Ordering tasks are excluded.
    for paper, question in candidates:
        stem = clean(question['stem'])
        options = [clean(row['t']) for row in question['opts']]
        if not (all(stem.count(num) == 1 for num in nums) and '⑤' not in stem
                and all(re.fullmatch(r'[①②③④\s、，]+', option) for option in options)
                and re.search('正确|错误|符合', stem)
                and not any(token in stem for token in ['排序', '顺序', '时间先后'])):
            continue
        item_id = f"major_political_{question['qid']}"
        if item_id in existing_ids:
            continue
        key = identity(stem, options)
        if key in seen:
            continue
        seen.add(key)
        mode = 'incorrect' if re.search('不正确|错误|不符合', stem) else 'correct'
        options = [''.join(num for num in nums if num in option) for option in options]
        selected = set(re.findall('[①②③④]', options[ord(question['ans'][0]) - 65]))
        raw = clean(question['analysis'])
        judgments = list(re.finditer(r'([①②③④](?:[、和及]?[①②③④])*)\s*(?:[两三四]?[项个]|说法|表述|观点)*(正确|错误)', raw))
        truths = {num: match[2] == '正确' for match in judgments for num in nums if num in match[1]}
        if len(truths) != 4 or {num for num in nums if truths[num] == (mode == 'correct')} != selected:
            continue
        reasons = {}
        for position, match in enumerate(judgments):
            end = judgments[position + 1].start() if position + 1 < len(judgments) else len(raw)
            excerpt = raw[match.start():end].strip()
            excerpt = re.split(r'\n(?:故|因此|综上)', excerpt)[0].strip()
            if len(excerpt) < 20:
                continue
            for num in nums:
                if num in match[1] and num not in reasons:
                    reasons[num] = without_letters(excerpt, options)
        if len(reasons) != 4:
            continue
        chunks = re.split('([①②③④])', stem)
        statements = []
        analysis = without_letters(raw, options)
        for index in range(1, len(chunks), 2):
            num, text = chunks[index], chunks[index + 1].strip()
            # Grouped source judgments may share a reason, while unrelated
            # statements retain only their corresponding source argument.
            statements.append({'num': num, 'text': text,
                               'isCorrect': truths[num],
                               'reason': reasons[num]})
        item = {'id': item_id,
                'title': f"{paper['year']} {paper['region']} · {question['tag']}",
                'topicTag': f"{paper['year']}年题语境 · 公开回忆资料", 'stem': chunks[0].strip(),
                'mode': mode, 'judgmentKind': 'match' if re.search('体现|符合|反映|属于|有利于', chunks[0]) else 'truth',
                'statements': statements, 'options': options,
                'answerIndex': ord(question['ans'][0]) - 65, 'analysis': analysis,
                'sourceCardIds': [], **metadata(paper, question)}
        items.append(item)
        record(item, paper, question, '保留原组合题；四项正误与源解析及参考答案交叉对应，按设问区分表述正误和题意匹配')

    # A four-option factual question with four explicit truth judgments can be
    # recast as a combination task. Preserve its topic and reverse the ask so
    # the selected group has three statements. Never infer missing judgments.
    for paper, question in candidates:
        if len(items) >= target - len(baseline['POLITICAL_COMBO_DRILLS']):
            break
        stem = clean(question['stem'])
        if any(num in stem for num in nums):
            continue
        options = [clean(row['t']) for row in question['opts']]
        if any(len(option) < 8 for option in options):
            continue
        raw = clean(question['analysis'])
        reasons = audits(raw, options)
        judgments = re.findall(r'([ABCD])\s*项[，,:：\s]*(正确|错误)', raw)
        truths = {letter: status == '正确' for letter, status in judgments}
        if reasons is None or len(truths) != 4:
            continue
        old_incorrect = bool(re.search('不正确|错误|有误', stem))
        expected = [letter for letter in 'ABCD' if truths[letter] != old_incorrect]
        if expected != question['ans']:
            continue
        # Exact ask substitution avoids changing the original fact pattern.
        ask = re.search(r'(不正确|正确|错误|有误)的(?:一项)?是', stem)
        if not ask:
            continue
        mode = 'correct' if old_incorrect else 'incorrect'
        replacement = '正确的有' if mode == 'correct' else '错误的有'
        new_stem = stem[:ask.start()] + replacement + stem[ask.end():]
        selected = ''.join(nums[index] for index, letter in enumerate('ABCD')
                           if truths[letter] == (mode == 'correct'))
        if len(selected) != 3:
            continue
        item_id = f"major_political_combo_{question['qid']}"
        if item_id in existing_ids:
            continue
        key = identity(stem, options)
        if key in seen:
            continue
        seen.add(key)
        combo_options = ['①②③', '①②④', '①③④', '②③④']
        analysis = re.sub(r'参考答案为「[①②③④]」。?', '', without_letters(raw, list(nums)))
        item = {'id': item_id,
                'title': f"{paper['year']} {paper['region']} · 组合改编",
                'topicTag': f"{question['tag']} · 历年题语境", 'stem': new_stem,
                'mode': mode, 'statements': [
                    {'num': nums[index], 'text': option, 'isCorrect': truths['ABCD'[index]],
                     'reason': reasons[index]} for index, option in enumerate(options)],
                'options': combo_options, 'answerIndex': combo_options.index(selected),
                'analysis': f'本题由公开回忆资料的四选一题改为组合判断，设问已调整。应选组合为 {selected}。\n{analysis}',
                'sourceCardIds': [], **metadata(paper, question)}
        items.append(item)
        record(item, paper, question, '四项均有明确正误判据，反向设问改编为三项组合；不是新增原卷真题')
    report['POLITICAL_COMBO_DRILLS'] = len(items) + len(baseline['POLITICAL_COMBO_DRILLS'])
    return items


def confusable_items(records, target):
    old = baseline['CONFUSABLE_WORD_PAIRS']
    seen = {tuple(sorted([pair['left'], pair['right']])) for pair in old}
    words = {entry['word'] for name in ['IDIOM_LIBRARY', 'HIGH_FREQ_TWO_CHAR_LEXICON'] for entry in baseline[name]}
    words.update(row['word'] for row in baseline['VERBAL_WORD_FREQUENCIES'])
    items = []
    candidates = [(paper, question) for paper, question in records if question['tag'] == '逻辑填空']
    candidates.sort(key=lambda pair: (len(clean(pair[1]['analysis'])), -pair[0]['year'], pair[1]['qid']))
    for paper, question in candidates:
        options = [' '.join(clean(row['t']).split()) for row in question['opts']]
        if any(not re.fullmatch('[\u4e00-\u9fff]{2}|[\u4e00-\u9fff]{4}', option) for option in options):
            continue
        raw = clean(question['analysis'])
        reasons = audits(raw, options)
        if reasons is None or any(len(reason) > 260 for reason in reasons):
            continue
        correct = ord(question['ans'][0]) - 65
        left = options[correct]
        intro = re.split(r'[ABCD]\s*项', raw)[0].strip()
        if len(intro) < 15:
            continue
        for index, right in enumerate(options):
            key = tuple(sorted([left, right]))
            if index == correct or len(left) != len(right) or key in seen or left not in words or right not in words:
                continue
            seen.add(key)
            stem = clean(question['stem'])
            stem = re.split(r'\n\s*(?:依次|分别)?填入', stem)[0]
            stem = re.sub(r'[ _\u00a0\u3000]{2,}|（\s*）|\(\s*\)', '______', stem)
            item = {'id': f"major_pair_{question['qid']}_{index}", 'left': left, 'right': right,
                    'focus': '原题语境中的取舍', 'leftNote': reasons[correct], 'rightNote': reasons[index],
                    'quickTip': without_letters(intro, options), 'miniExample': stem,
                    'quizEnabled': False, **metadata(paper, question)}
            items.append(item)
            record(item, paper, question, '提取原题正确项与干扰项的实际语境判据，阅读辨析卡，不自动生成二选一')
            break
        if len(items) + len(old) >= target:
            break
    report['CONFUSABLE_WORD_PAIRS'] = len(items) + len(old)
    return items


records = []
for directory in [cache / 'verbal-research/papers', cache / 'major-upgrade/papers']:
    for file in sorted(directory.glob('*.json')):
        paper = json.loads(file.read_text(encoding='utf-8'))
        for group in paper['groups']:
            for question in group['qs']:
                if valid(paper, question, group['material']):
                    records.append((paper, question))

specs = [
    ('majorContextData.ts', 'IdiomContextDrill', 'idiomContextDrills', 'MAJOR_CONTEXT_DRILLS', 'IDIOM_CONTEXT_DRILLS', 2200, '逻辑填空', context),
    ('majorReadingData.ts', 'ReadingFragmentDrill', 'readingFragments', 'MAJOR_READING_DRILLS', 'READING_FRAGMENT_DRILLS', 600, '片段阅读', reading),
    ('majorAnalogyData.ts', 'AnalogyDrill', 'judgment', 'MAJOR_ANALOGY_DRILLS', 'ANALOGY_DRILLS', 700, '类比推理', analogy),
    ('majorDefinitionData.ts', 'DefinitionDrill', 'judgment', 'MAJOR_DEFINITION_DRILLS', 'DEFINITION_DRILLS', 600, '定义判断', definition),
    ('majorCommonData.ts', 'CommonSenseDrill', 'commonSense', 'MAJOR_COMMON_DRILLS', 'COMMON_SENSE_DRILLS', 1400, '常识', common),
]
for filename, type_name, import_from, export_name, baseline_name, target, tag, mapper in specs:
    candidates = [(paper, question) for paper, question in records
                  if (question['tag'] == tag if tag != '常识' else paper['m'] == 2)]
    items = select(candidates, baseline_name, target, mapper)
    emit(filename, type_name, import_from, export_name, items)

emit('majorPoliticalData.ts', 'PoliticalComboQuestion', 'theory', 'MAJOR_POLITICAL_COMBOS', political_items(records, 300))
emit('majorConfusableData.ts', 'ConfusableWordPair', 'readingFragments', 'MAJOR_CONFUSABLE_PAIRS', confusable_items(records, 650))

ledger_path = repo / 'packages/core/data/major-question-sources.json'
previous_ledger = json.loads(ledger_path.read_text(encoding='utf-8')) if ledger_path.exists() else {'revision': revision, 'identity': '公开回忆资料，参考答案与解析按源题转录；非官方原卷', 'items': []}
ledger_items = []
ledger_seen = set()
for row in [*previous_ledger.get('items', []), *source_rows]:
    if row['id'] in ledger_seen:
        continue
    ledger_seen.add(row['id'])
    ledger_items.append(row)
ledger = {'revision': revision, 'identity': '公开回忆资料，参考答案与解析按源题转录；非官方原卷',
          'items': ledger_items}
ledger_path.write_text(json.dumps(ledger, ensure_ascii=False, indent=2), encoding='utf-8')
report['ledger_previous'] = len(previous_ledger.get('items', []))
report['ledger_added'] = len(ledger_items) - report['ledger_previous']
report['ledger_final'] = len(ledger_items)
print(json.dumps(report, ensure_ascii=False, indent=2))
