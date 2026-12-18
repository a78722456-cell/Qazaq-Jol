"""Preliminary hints for the Atlas. A teacher's saved review takes precedence.

Scores describe observable cues in a transcript, never pronunciation, reading
intent or factual accuracy. No state or teacher decisions are written here.
"""
import re
from collections import Counter

import rubric
from language_help import suggestion
from mixed_words import replace_mixed, original_quote


WORD = re.compile(r"[а-яёәғқңөұүһі]+", re.I)
FILLER = re.compile(r"(?:[аәэыімоуүұ]+|м[мһ]+|х[аә]+|шу|шум|музыка|тишина|тыныштық|"
                    r"неразборчиво|тест|микрофон\w*|проверка|субтитры|күлкі|шулар|дыбыс)")
VOWEL = re.compile(r"[аәеёиіоөұүуыэюя]")
LINKS = set("алдымен әуелі бірінші кейін сосын соңында ақырында сондықтан себебі өйткені "
                   "бірақ және алайда әрі сонда онда осылай сөйтіп ал да де".split())
STOP = LINKS | set("мен маған менің сен ол біз олар бұл осы да де та те бір сол солай "
                   "үшін содан одан соң бар еді екен болып болды өте туралы бүгін бірге".split())
PREDICATE = re.compile(
    r"(?:\w{2,}(?:[дт][ыі](?:м|қ|к|ң)?|[ғгқк][ае]н|ып|іп|пты|пті|мын|мін|мыз|міз|ады|еді|ды|ді)"
    r"|бар|еді|екен|жүр|отыр|тұр|жатыр|жоқ|керек|болды|болады|екенмін|едің)\Z")

# These are positive cues only. Missing forms are not evidence of a wrong answer.
GROUPS = (
    ("дос", "жолдас", "құрбы"), ("саябақ", "саябағ", "парк"),
    ("тамаша", "әдемі", "әсем", "көркем", "сұлу"), ("шаһар", "қала"),
    ("балалар", "оқушы", "шәкірт"), ("үйрен", "меңгер"),
    ("тіке", "түзу", "тура"), ("алда", "алдың"), ("әңгіме", "оқиға"),
    ("елорда", "астана"), ("ұстаз", "мұғалім"), ("сапар", "саяхат"),
    ("арала", "серуен"), ("қорға", "сақта"), ("отбасы", "жанұя"),
    ("кітап", "кітаб"), ("ана", "шеше"), ("әке", "әкей"), ("орман", "тоғай"),
    ("көмек", "жәрдем"), ("аңғар", "байқа"), ("даяр", "дайын"),
    ("сурет", "бейнеле"), ("қара", "тамашала"), ("рақмет", "рахмет", "алғыс"),
    ("сәлем", "сәлемет", "ассалаумағалейк"), ("сөмке", "рюкзак"),
)


def _words(text):
    return [w for w in WORD.findall(text.casefold())
            if len(w) > 1 and VOWEL.search(w) and not FILLER.fullmatch(w) and len(set(w)) > 1]


def _key(word):
    for group in GROUPS:
        if word.startswith(group):
            return group[0]
    # A short stem tolerates case and possessive suffixes. Avoid using it as
    # the only positive evidence of topic coverage.
    return word[:5]


def _terms(tokens):
    return {_key(w) for w in tokens if w not in STOP}


def _result(scores, kind, tip, quote):
    excerpt = quote.strip()
    if len(excerpt) > 120:
        end = excerpt.rfind(" ", 60, 121)
        excerpt = excerpt[:end if end > 0 else 120].rstrip()
    return dict(scores=scores, kind=kind, tip=tip, quote=excerpt,
                grade=max(1, round(sum(scores) * 10 / 6)))


def _overlap_quote(text, source):
    """Only flag a substantial, contiguous overlap. Ignore case and punctuation."""
    spans = list(WORD.finditer(text))
    heard = [m.group().casefold() for m in spans]
    reference = WORD.findall(source.casefold())
    if len(heard) < 5 or len(reference) < 5:
        return ""
    # Linear in the answer and source length, including repeated phrases.
    n = min(8, len(heard), len(reference))
    windows = {tuple(reference[i:i+n]) for i in range(len(reference) - n + 1)}
    for i in range(len(heard) - n + 1):
        if tuple(heard[i:i+n]) in windows:
            return text[spans[i].start():spans[i+n-1].end()]
    return ""


def _retell(text, tokens, source):
    copied = _overlap_quote(text, source)
    terms = _terms(tokens)
    connected = any(w in LINKS for w in tokens[1:-1])
    clauses = len([s for s in re.split(r"[.!?…;\n]+", text) if len(_words(s)) >= 2])
    # Recognizers often omit punctuation. Verbs in a chain also signal a transition.
    connected |= clauses >= 2 or any(w.endswith(("ып", "іп")) for w in tokens[1:-1])
    coherence = int(len(tokens) >= 3) + int(len(tokens) >= 5 and connected)
    vocabulary = int(bool(terms)) + int(len(terms) >= 4)
    anchors = _terms(_words(source))
    if copied:
        return _result([1, coherence, vocabulary], "Своими словами",
                       "Эта часть совпадает с текстом. Попробуй передать её своими словами.", copied)
    if len(terms) < 3 or len(tokens) < 5:
        return _result([1, coherence, vocabulary], "Неполный ответ",
                       "Добавь к главной мысли одну подробность из рассказа.", text)
    if not anchors:
        return _result([1, coherence, 1], "Нужна проверка",
                       "Попроси учителя сверить пересказ с исходным текстом.", text)
    if not anchors.intersection(terms):
        return _result([1, 1, 1], "Нужна проверка",
                       "Поясни главную мысль на одном примере из рассказа, чтобы учитель мог её сверить.", text)
    if not any(PREDICATE.fullmatch(w) for w in tokens):
        return _result([1, 1, 1], "Нужна проверка",
                       "Уточни, что произошло или что важно запомнить о герое рассказа.", text)
    if not connected:
        return _result([1, coherence, vocabulary], "Связки между фразами",
                       "Свяжи две мысли словами «содан кейін» или «сондықтан».", text)
    if len(terms) < 4 or len(terms & anchors) < min(2, len(anchors)):
        return _result([1, coherence, vocabulary], "Подробность",
                       "Уточни одну деталь, которая помогает понять главную мысль.", text)
    return _result([2, coherence, vocabulary], "Цель достигнута",
                   "Попробуй пересказать ту же мысль короче, сохранив важную деталь.", text)


def _map(text, tokens, example):
    # The Atlas uses one short phrase per stop. Match one meaningful landmark
    # per phrase, preserving order and allowing different case endings.
    generic = set("көрінеді көресің көрдім жүр барыңыз тіке тура түзу алда артта қалды".split())
    phrases = re.split(r"[.!?…;]+", example)
    stops = [_terms([w for w in _words(s) if w not in generic]) for s in phrases]
    positions = {}
    for index, w in enumerate(tokens):
        positions.setdefault(_key(w), index)
    matches = [min((positions[w] for w in step if w in positions), default=None)
               for step in stops if step]
    straight = re.search(r"\b(?:тіке|тура|түзу)\s+жүр", example, re.I)
    if straight and not re.search(r"\b(?:тіке|тура|түзу)\s+(?:жүр|бар|өт)(?!ме|ма)\w*", text, re.I):
        return _result([1, 1, 1], "Направление",
                       "Сначала укажи направление движения, например «Тіке жүр».", text)
    if None in matches:
        return _result([int(any(m is not None for m in matches)), 1, 1], "Проверь ориентир",
                       "Сверь с картой, какое место нужно назвать на этом участке.", text)
    if matches != sorted(matches):
        return _result([2, 0, 2], "Порядок действий",
                       "Назови места в порядке движения от начала маршрута.", text)
    if len(matches) > 1 and LINKS & set(_words(example)) and not (LINKS & set(tokens)):
        return _result([1, 1, 1], "Связки между фразами",
                       "Покажи порядок словами «алдымен» и «сосын».", text)
    return None


def evaluate(task, text, prompt="", source="", example=""):
    """Return an advisory grade and one hint, leaving any teacher review intact."""
    text = (text or "").strip()
    normalized, changes = replace_mixed(text)
    # Only the route recognizers get the normalized place names. A student
    # must still say the target word in a vocabulary exercise.
    use_places = changes and task in {"route", "map"}
    row = _evaluate(task, normalized if use_places else text, prompt, source, example)
    if use_places:
        row["quote"] = original_quote(text, normalized, row["quote"], changes)
    if task == "route" and row["kind"] in {"Словарь", "Цель достигнута", "Слова-связки"}:
        if re.search(r"\bмектепке\s+(?:бар|кел|жүр|жет)\w*", normalized, re.I) and not re.search(
                r"\bмектептен\b", normalized, re.I):
            row["scores"][0] = min(row["scores"][0], 1)
            row["kind"] = "Начало маршрута"
            row["tip"] = ("«Мектепке» значит «в школу». По заданию путь начинается от школы. "
                          "Попробуй начать со слов «Алдымен мектептен шығамын».")
            row["grade"] = max(1, round(sum(row["scores"]) * 10 / 6))
    if _words(text or "") or (text or "").strip().casefold() == "я":
        sample = example or {"route": "Мектептен шық.", "opinion": "Менің ойымша, Атырау әдемі қала.",
                             "greeting": "Сәлеметсіз бе!"}.get(task, "")
        help_kk = suggestion(normalized, sample)
        if changes:
            pairs = list(dict.fromkeys((raw, kk) for _, _, raw, kk in changes))
            if not help_kk:
                help_kk = dict(fragment=pairs[0][0], kazakh=pairs[0][1], source="mixed")
                if row["kind"] == "Начало маршрута" and row["scores"][1] == 2:
                    help_kk["example"] = ("Алдымен мектептен шығамын. Содан кейін саябаққа дейін "
                                          "түзу жүріп, оңға бұрыламын. Соңында кітапханаға жетемін.")
                elif len(normalized)<=300 and len(_words(text))>len(changes):
                    help_kk["sentence"] = normalized
            help_kk["changes"] = pairs[:12]
            if task == "route" and row["scores"][1] == 2:
                help_kk["strength"] = "Ты назвал места по порядку и связал шаги."
        if help_kk:
            row["language"] = help_kk
    return row


def _evaluate(task, text, prompt="", source="", example=""):
    text = (text or "").strip()
    tokens = _words(text)
    if task not in ("route", "opinion", "greeting", "retell", "map", "speech", "word"):
        raise ValueError("Unknown oral task")
    if task == "word":
        target = example.strip().casefold()
        if not target or len(target)>8:
            raise ValueError("Invalid game word")
        spoken = WORD.findall(text.casefold())
        if len(set(tokens)) < 2 or tokens == _words(prompt or ""):
            return _result([0,0,0], "Нужна фраза", "Добавь к слову действие. Скажи, кто что делает.", text)
        if not any(t==target or (len(target)>=3 and t.startswith(target)) or
                   (len(target)>=4 and _key(target)==_key(t)) for t in spoken):
            return _result([1,1,1], "Проверь слово",
                           "Не получилось найти загаданное слово. Проверь расшифровку и форму слова.", text)
        if len(tokens)<3:
            return _result([2,1,1], "Больше деталей", "Добавь, где или когда это происходит.", text)
        return _result([2,2,2], "Слово в контексте",
                       "Слово прозвучало в длинной фразе. Попробуй задать с ним вопрос другу.", text)
    if (len(set(tokens)) < 2 or not _terms(tokens)
            or Counter(tokens).most_common(1)[0][1] > 0.7 * len(tokens)
            or (len(tokens) >= 6 and len(set(tokens)) <= 2)
            or tokens == _words(prompt or "")):
        return _result([0, 0, 0], "Нужна проверка",
                       "Запиши ещё раз одну короткую фразу по заданию на казахском языке.", text)
    if task in ("route", "opinion", "greeting"):
        return _result(**rubric.assess(task, text))
    if task == "retell":
        return _retell(text, tokens, source or "")
    example = example or ""
    if task == "map" and example:
        result = _map(text, tokens, example)
        if result:
            return result
    # Short utterances such as a weather report require no explicit transition.
    target = _words(example)
    if target and not _terms(target).intersection(_terms(tokens)):
        return _result([1, 1, 1], "Нужна проверка",
                       "Добавь одну подробность, которая прямо связана с заданием.", text)
    if task == "speech" and "рақмет" in _terms(target) and "рақмет" not in _terms(tokens):
        return _result([1, 1, 2], "Вежливая просьба",
                       "В конце поблагодари собеседника словом «Рақмет!».", text)
    if len(tokens) < max(2, (len(target) + 1) // 2):
        return _result([1, 1, 1], "Неполный ответ",
                       "Дополни ответ одной фразой по заданию.", text)
    if len(target) >= 5 and LINKS.intersection(target) and not LINKS.intersection(tokens):
        return _result([1, 1, 2], "Связки между фразами",
                       "Соедини два действия словами «алдымен» и «сосын».", text)
    if not target or len(_terms(tokens)) < 2:
        return _result([1, 1, 1], "Нужна проверка",
                       "Уточни главную мысль одним конкретным словом по теме.", text)
    return _result([2, 2, 2], "Цель достигнута",
                   "Повтори ответ без образца, сохранив главную мысль.", text)
