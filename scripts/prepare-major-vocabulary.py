"""Select dictionary-backed vocabulary without inventing example sentences.

Dictionary definitions are reproduced unchanged and attributed, separately
from Xiao-An's editorial comparisons. Only a correct-answer source context may
be shown as an example. A distractor occurrence establishes frequency only.
"""
import hashlib
import json
import pathlib
import re
import sys
from zhconv import convert

workspace = pathlib.Path(sys.argv[1])
repo = workspace / '行测小助手'
cache = workspace / 'tmp'
baseline = json.loads((cache / 'major-upgrade/baseline.json').read_text(encoding='utf-8'))
dictionary = json.loads((cache / 'content-samples/moe-dict-revised.json').read_text(encoding='utf-8'))
existing = {entry['word'] for name in ['IDIOM_LIBRARY', 'HIGH_FREQ_TWO_CHAR_LEXICON'] for entry in baseline[name]}
url = 'https://raw.githubusercontent.com/g0v/moedict-data/a6dc997417507eb510fc29822bc514de2c92728c/dict-revised.json.xz'
index = {}
for row in dictionary:
    word = convert(row['title'], 'zh-cn')
    definitions = [definition for heteronym in row.get('heteronyms', [])
                   for definition in heteronym.get('definitions', []) if definition.get('def')]
    definitions = [definition for definition in definitions
                   if not re.match(r'^(?:參見|見「|同「|也作|亦作)', definition['def'])
                   and not any(char in definition['def'] for char in ['\ufffd', '<', '>'])]
    # Keep the initial selection stable while retaining short modern senses.
    if any(8 <= len(definition['def']) <= 260 for definition in definitions) and re.fullmatch('[\u4e00-\u9fff]{2}|[\u4e00-\u9fff]{4}', word):
        index.setdefault(word, (row['title'], definitions))

notes = {}
notes_file = repo / 'packages/core/data/major-vocabulary-notes.txt'
for line in notes_file.read_text(encoding='utf-8').splitlines():
    if line.strip() and not line.startswith('#'):
        word, explanation = line.split('|', 1)
        assert word not in notes, f'Duplicate editorial note: {word}'
        notes[word] = explanation

frequencies = sorted(baseline['VERBAL_WORD_FREQUENCIES'],
                     key=lambda row: (-row['questionCount'], -row['answerCount'], row['word']))
selected = []
for length, limit in [(4, 400), (2, 900)]:
    words = [row for row in frequencies if len(row['word']) == length
             and row['word'] not in existing and row['word'] in index]
    selected.extend(words[:limit])
    assert len(words[:limit]) == limit

examples = {}
for row in json.loads((cache / 'verbal-research/unique-working.json').read_text(encoding='utf-8')):
    answer_words = row['answer'].split()
    stem = re.split(r'\n\s*(?:依次|分别)?填入', row['q']['stem'])[0]
    stem = re.sub(r'[ _\u00a0\u3000]{2,}|（\s*）|\(\s*\)', '______', stem)
    if stem.count('______') != len(answer_words):
        continue
    for word in answer_words:
        if word in examples:
            continue
        sentence = stem
        for answer in answer_words:
            sentence = sentence.replace('______', answer, 1)
        for part in re.split('[。！？\n]', sentence):
            if word in part and len(part) <= 160:
                examples[word] = (part + '。', row['p'], row['q'])
                break

items, ledger = [], []
for position, frequency in enumerate(selected):
    word = frequency['word']
    title, definitions = index[word]
    # Modern examples are a presentation aid, never an independent usage review.
    preferred = sorted(definitions, key=lambda entry: (not bool(entry.get('example')), bool(entry.get('quote'))))[0]
    definition = preferred['def']
    dictionary_excerpts = [entry['def'] for entry in definitions]
    explanation = notes.get(word)
    if not explanation:
        explanation = definition
        if len(explanation) <= 12 and preferred.get('example'):
            explanation += '\n' + preferred['example'][0]
        if len(explanation) <= 12:
            explanation = '\n'.join(dictionary_excerpts)
    group_index = 85 + position // 25
    group_title = f"语料{'四字词' if len(word) == 4 else '实词'} · {position // 25 + 1:02}"
    item = {'id': f'major_word_{word}', 'word': word, 'groupIndex': group_index,
            'groupTitle': group_title, 'subGroup': '词典扩展',
            'relatedWords': [],
            'explanation': explanation, 'dictionaryExcerpts': dictionary_excerpts,
            'examTip': f"公开语料中出现 {frequency['questionCount']} 道去重题，作为参考正确项 {frequency['answerCount']} 次。{'学习释义经常用义整理，' if word in notes else '展示词典义项，'}原始义项可展开查看，保留繁体。多义词应结合句式和搭配判断。",
            'sourceRefs': [{'label': '教育部《重编国语辞典修订本》公开资料（原文引用）',
                            'url': url, 'location': f'词目「{title}」；CC BY-ND 3.0 TW'}]}
    example = examples.get(word)
    if example:
        sentence, paper, question = example
        item['exampleSentence'] = sentence
        item['sourceRefs'].append({'label': f"{paper['paper']}（公开回忆资料）参考正确项填入语境",
                                   'url': f"https://github.com/Sireneason/xingce-quiz/blob/a56ec4dc22fbf4b759cc40b05638401e0ddbb901/data/papers/{paper['id']}.json",
                                   'location': f"Q{question['n']} · qid {question['qid']}；历史题句并非当前事实核验"})
    items.append(item)
    ledger.append({'word': word, 'originalTitle': title, 'definition': definition,
                   'definitions': dictionary_excerpts, 'learningExplanation': explanation,
                   'editorialNote': notes.get(word),
                   'sha256': hashlib.sha256(definition.encode()).hexdigest(), 'url': url,
                   'definitionsSha256': hashlib.sha256(json.dumps(dictionary_excerpts, ensure_ascii=False, separators=(',', ':')).encode()).hexdigest(),
                   'license': 'CC BY-ND 3.0 TW', 'questionCount': frequency['questionCount'],
                   'answerCount': frequency['answerCount'], 'example': example[0] if example else None,
                   'reviewScope': '词目匹配、全部原始义项及语料频次；部分补充常用义说明，未标为全套独立精编用法卡'})

text = "import type { IdiomEntry } from './types.js';\n\n"
text += '// Verbatim attributed dictionary excerpts. See major-word-sources.json.\n'
text += 'export const MAJOR_VOCABULARY: IdiomEntry[] = ' + json.dumps(items, ensure_ascii=False, indent=2) + ';\n'
(repo / 'packages/core/src/majorVocabularyData.ts').write_text(text, encoding='utf-8')
(repo / 'packages/core/data/major-word-sources.json').write_text(json.dumps(ledger, ensure_ascii=False, indent=2), encoding='utf-8')
print(json.dumps({'words': len(items), 'correct_answer_contexts': sum(bool(item.get('exampleSentence')) for item in items)}, ensure_ascii=False))
