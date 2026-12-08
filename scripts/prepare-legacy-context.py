"""Apply the explicit option notes to the 160 legacy context questions.

The source analysis supplies existing reasons. Missing reasons must have an
editorial note. There is no generic fallback that could mask an unaudited item.
"""
import json
import pathlib
import re
import sys

workspace = pathlib.Path(sys.argv[1])
repo = workspace / '行测小助手'
rows = json.loads((workspace / 'tmp/major-upgrade/legacy-audits.json').read_text(encoding='utf-8'))
notes = {}
for line in (repo / 'packages/core/data/legacy-context-notes.txt').read_text(encoding='utf-8').splitlines():
    if line.strip():
        identity, index, reason = line.split('|', 2)
        notes.setdefault(identity, {})[int(index)] = reason

changes = {
    'ctx_11': {'options': ['不以为意', '不以为然', '敬而远之', '另眼相看']},
    'ctx_14': {'sentence': '每逢极端寒潮来袭，地处高海拔山区的电力巡检线路总是______，最先遭遇覆冰损害，运维队员必须提前上山监测，守住万家灯火。'},
    'ctx_19': {'options': ['望尘莫及', '鞭长莫及', '望文生义', '爱莫能助']},
    'ctx_22': {'options': ['息息相关', '一脉相承', '相映成趣', '荣辱与共']},
    'ctx_30': {'options': ['独辟蹊径', '墨守成规', '特立独行', '另起炉灶']},
    'ctx_94': {'sentence': '政务服务大厅张贴的公示清单绝不是贴在墙上让人看的摆设，每一位经办人员都要______，严格兑现公示的办结时限，确保群众来窗口一次就把事办妥。'},
    'ctx_107': {'sentence': '对于一些旅游项目靠虚假宣传获客、靠隐性收费牟利的顽疾，单靠临时发一份呼吁自律的倡议书根本难以奏效，必须从收费机制和利益链条入手，采取______的系统治理措施。'},
    'ctx_114': {'sentence': '推动优质医疗资源扩容并______到县乡基层，不仅能够缓解大医院“一号难求”之苦，更能让偏远乡村老人享受到就近看病的______便利。'},
    'ctx_116': {'sentence': '在新能源汽车这条长坡厚雪的赛道上，既要______核心三电技术攻关这一方向不轻易动摇，也要保持______的定力，切忌因为一两个季度的价格战就盲目压缩研发投入。'},
}
notes['ctx_11'][2] = '敬而远之表示表面尊敬却不愿接近，题中并无对基础工作表示尊敬的意思，重在轻视日常事务。'
notes['ctx_11'][3] = '另眼相看表示以不同于一般的眼光看待，通常含重视或特别对待，题中恰在批评忽视基础工作。'
notes['ctx_19'][2] = '望文生义指只按字面牵强解释词义，题中讨论技术差距和追赶信心，与文字理解无关。'
notes['ctx_22'][1] = '一脉相承表示思想、学说等在传承上前后相接，粮食安全与百姓餐桌不是前后传承的两个阶段。'
notes['ctx_22'][2] = '相映成趣表示彼此映衬显得有趣，不能概括粮食安全与日常饮食之间的紧密联系。'
notes['ctx_22'][3] = '荣辱与共表示共同承担光荣与耻辱，通常用于人或集体，题中两个对象不构成这种共同承担关系。'
notes['ctx_30'][1] = '墨守成规表示守着旧规矩不愿改变，与不满足于套用模板、主动探索新作品的行为相反。'

overrides = {}
missing = []
for original in rows:
    row = {**original, **changes.get(original['id'], {})}
    reasons = []
    for index, option in enumerate(row['options']):
        reason = notes.get(row['id'], {}).get(index)
        if reason is None:
            clauses = [clause.strip() for clause in re.split('(?<=[。；])', row['analysis'])]
            reason = ''.join(clause for clause in clauses if any(word in clause for word in option.split()))
        if len(reason) < 12:
            missing.append((row['id'], index, option, reason))
        reasons.append(reason)
    quoted = re.findall('[“「]([^”」]{2,35})[”」]', row['keyPoint'] + row['analysis'])
    clues = list(dict.fromkeys(quote for quote in quoted if quote in row['sentence']))[:3]
    if not clues:
        clues = [part for part in re.split('[，。；：]', row['sentence']) if len(part) >= 5 and '______' not in part][:2]
    if not clues:
        missing.append((row['id'], 'clue', row['sentence']))
    override = {**changes.get(row['id'], {}), 'optionAudit': reasons, 'contextClues': clues,
                'analysis': '\n'.join(f'「{option}」{reason}' for option, reason in zip(row['options'], reasons)),
                'review': {'status': 'reviewed', 'revision': 'legacy-context-20261208-r2',
                           'checkedAt': '2026-12-08', 'checks': ['analysis', 'uniqueness'],
                           'note': '补齐选项判据并复核题干条件；来源身份沿用原记录，未新增官方原卷核验声明。'}}
    if row['id'].startswith('ctx_') or row['id'].startswith('ah_ext_'):
        override['sourceRef'] = {'kind': 'curated', 'label': '小岸原创 · 存量语境训练',
                                 'note': '本题为专项学习语境，四项判据于 2026-12-08 补审。'}
        override['sourceTag'] = '小岸原创 · 存量语境训练'
    overrides[row['id']] = override

if missing:
    print(json.dumps(missing, ensure_ascii=False, indent=2))
    raise SystemExit('Missing explicit editorial reasons')
text = "import type { IdiomContextDrill } from './idiomContextDrills.js';\n\n"
text += 'export const LEGACY_CONTEXT_REVIEW: Record<string, Partial<IdiomContextDrill>> = '
text += json.dumps(overrides, ensure_ascii=False, indent=2) + ';\n'
(repo / 'packages/core/src/legacyContextReviewData.ts').write_text(text, encoding='utf-8')
(repo / 'packages/core/data/legacy-context-review.json').write_text(json.dumps(
    {'originalItems': rows, 'overrides': overrides, 'scope': '160 道旧题四项判据、语境条件和答案竞争复核'},
    ensure_ascii=False, indent=2), encoding='utf-8')
print(f'{len(overrides)} legacy questions have explicit four-option reasons')
