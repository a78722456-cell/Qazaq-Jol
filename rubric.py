"""Task-specific, inspectable heuristics. All offsets refer to the original text."""
import re
from journey import JOURNEYS, rules, trace
from short_answers import PROMPTS, assess_short

TASKS = {
    "route": {
        "title": "Путь в библиотеку",
        "prompt": "Мектептен кітапханаға қалай баруға болатынын түсіндір.",
        "ru": "Объясни, как пройти от школы до библиотеки.",
        "steps": ["Мектеп", "Саябақ", "Кітапхана"],
        "examples": [
            ["Без ориентира", "Алдымен мектептен шық. Содан кейін оңға бұрыл. Соңында кітапханаға жетесің."],
            ["Перепутан порядок", "Алдымен мектептен шық. Содан кейін кітапханаға жетесің. Соңында саябаққа дейін бар да, оңға бұрыл."],
            ["Полный ответ", "Алдымен мектептен шық. Содан кейін саябаққа дейін түзу жүр де, оңға бұрыл. Соңында кітапханаға жетесің."],
        ],
    },
    "tea": {
        "title": "Как заварить чай",
        "prompt": "Шайды қалай дайындайтыныңды айтып бер.",
        "ru": "Расскажи, как ты готовишь чай, следуя шагам на рисунке.",
        "steps": ["Суды қайнат", "Шай сал", "Су құй"],
        "examples": [
            ["Пропущен шаг", "Алдымен суды қайнатамын. Содан кейін ыстық су құямын."],
            ["Полный ответ", "Алдымен суды қайнатамын. Содан кейін шәйнекке шай саламын. Соңында ыстық су құямын."],
        ],
    },
    "day": {
        "title": "После школы",
        "prompt": "Сабақтан кейін не істейтініңді ретімен айтып бер.",
        "ru": "Расскажи по порядку, что делаешь после школы, по рисункам.",
        "steps": ["Үйге кел", "Тамақ іш", "Сабақ оқы"],
        "examples": [
            ["Без связок", "Үйге келемін. Тамақ ішемін. Үй тапсырмасын орындаймын."],
            ["Полный ответ", "Алдымен үйге келемін. Содан кейін тамақ ішемін. Соңында сабақ оқимын."],
        ],
    },
}

# Patterns are matched against the start of words to allow common suffixes.
RULES = {
    "route": (
        [r"мектеп", r"саябақ|саябағ|парк(?:ке|тен|те|ті|тің|пен|і\w*|тер\w*)?\b", r"кітапхана(?!шы)"],
        [r"шық|шығ|жүр|бар", r"оңға|бұрыл|түзу|тура\b", r"жет|кел|кір|көр"],
        ["Начни маршрут от школы — «мектептен шық».",
         "Между школой и библиотекой назови ориентир — «саябаққа дейін жүр».",
         "Заверши маршрут словами «кітапханаға жетесің»."],
        "Сверься с картой и назови места по порядку — мектеп → саябақ → кітапхана.",
        "Уточни направление движения, например «оңға бұрыл».",
    ),
    "tea": (
        [r"қайнат|қайнағ", r"(?:сал|қос)(?:а(?:мын|мыз|сың\w*|сыз\w*|ды|тын\w*)?|ып|у\w*|[дт]ы\w*|са\w*|[мп]а\w*|ыңыз\w*|[ғқ]ан\w*)?\b", r"құй|құя"],
        [r"су(?!рет)", r"шай|шәй", r"шәйнек|ыстық|қайнаған"],
        ["Сначала скажи, что кипятишь воду — «суды қайнатамын».",
         "Уточни, когда добавляешь чай — «шай саламын».",
         "Добавь последний шаг — «ыстық су құямын»."],
        "Повтори в порядке на рисунке — қайнат → сал → құй.",
        "Назови, что ты добавляешь, например «шай» или «ыстық су».",
    ),
    "day": (
        [r"үйге", r"тамақ|ас\s+іш|түскі", r"тапсырма|сабақ(?!тан\b)|оқы|оқи"],
        [r"кел|қайт|бар", r"іш|же", r"орында|оқы|оқи"],
        ["Начни с возвращения домой — «үйге келемін».",
         "Скажи, когда обедаешь — «тамақ ішемін».",
         "Упомяни домашнее задание — «үй тапсырмасын орындаймын»."],
        "Назови действия по рисунку — дом, обед, затем уроки.",
        "Добавь к каждому действию глагол, например «тамақ ішемін».",
    ),
}
RULES.update({city: rules(city) for city in JOURNEYS})
LINKS = [r"алдымен|бірінші|әуелі", r"кейін|сосын|одан\s+соң|содан\s+соң", r"соңында|ақырында"]
CRITERIA = ["Выполнение задания", "Связность речи", "Уместность слов"]


def hits(patterns, text):
    return [re.search(r"\b(?:" + p + r")\w*", text, re.I) for p in patterns]


# Match only explicit constructions. A place in a purpose clause is a
# destination, not an instruction to go there before starting the trip.
PURPOSE = re.compile(r"\s+(?:бару|жету|кіру|шығу|көтерілу|өту)\s+үшін\b", re.I)
QUESTION = re.compile(
    r"^\s*[^.!?]{1,120}\bқалай\s+(?:баруға|жетуге|өтуге|көтерілуге)\s+"
    r"(?:болады|болатынын(?:\s+түсіндір)?)\b[?.,!\s]*", re.I)
NEGATIVE = re.compile(
    r"\b(?:(?:бар|бұрыл|сал|құй|қайнат|орында)ма|"
    r"(?:кел|жүр|көр|мін|көтеріл|же|кір)ме|(?:шық|қос|қайт|соқ)па|"
    r"(?:жет|өт|іш)пе|оқыма|(?:барған|өткен|жеткен|келген)\s+жоқ)\w*\b", re.I)
DENIAL = re.compile(
    r"\s+(?:(?:дейін|қарай|арқылы|ішіне|жанынан|түзу|тура|ешқашан|мүлде|оңға|солға)\s+)*"
    r"(?:" + NEGATIVE.pattern + r"|емес\b|жоқ\b|аттап\s+өт\w*)", re.I)
WRONG_TURN = re.compile(
    r"\b(?:сол(?:ға|\s+жаққа)\s+бұрыл(?!ма)|оң(?:ға|\s+жаққа)\s+бұрылма)\w*\b", re.I)


def steps(task, patterns, text):
    """Separate literal references from asserted actions without rewriting ASR text."""
    found = [None] * len(patterns)
    denied = {}
    purpose = None
    ignored = set()
    for index, pattern in enumerate(patterns):
        for m in re.finditer(r"\b(?:" + pattern + r")\w*", text, re.I):
            if index == 2 and (task == "route" or task in JOURNEYS) and PURPOSE.match(text, m.end()):
                purpose = m
                ignored.add(m.start())
                continue
            denial = DENIAL.match(text, m.end())
            without_place = ((task == "route" or task in JOURNEYS)
                             and m.group().casefold().endswith(("сыз", "сіз")))
            if denial or NEGATIVE.search(m.group()) or without_place:
                denied[index] = (m.start(), denial.end() if denial else m.end())
                ignored.add(m.start())
                continue
            if not found[index]:
                found[index] = m
    # An explicitly stated goal need not be repeated at the end. Credit it
    # once and leave the order check to the actions actually described.
    goal_only = bool(purpose and not found[-1] and 2 not in denied)
    if goal_only:
        found[-1] = purpose
    return found, denied, goal_only, ignored


def has_action(text):
    """Avoid giving credit for a bare list of place names or adverbs."""
    return bool(re.search(
        r"\b(?:шық|шығ|жүр(?!ек)|бар(?!лық|ша)|кел|жет|кір|көр|өт|бұрыл|"
        r"көтеріл|отыр|мін|баста|пайдалан|байқа|тамашала)\w*", text, re.I))


def assess(task: str, text: str) -> dict:
    if task in PROMPTS:
        return assess_short(task, text)
    concepts, words, missing, reorder, vocab = RULES[task]
    # Preserve offsets if a learner first repeats the question aloud.
    question = QUESTION.match(text)
    answer = (" " * question.end() + text[question.end():]) if question else text
    found, denied, goal_only, ignored = steps(task, concepts, answer)
    present = [m for m in found if m]
    ordered = present[:-1] if goal_only else present
    inversion = next(((a, b) for a, b in zip(ordered, ordered[1:])
                      if a.start() > b.start()), None)
    # Mask only for scoring. All returned offsets and quotes use the original.
    clean = re.sub(r"\bсабақтан\s+кейін\b", " ", answer, flags=re.I) if task == "day" else answer
    clean = NEGATIVE.sub(" ", clean)
    clean = PURPOSE.sub(" ", clean)
    links = sum(bool(m) for m in hits(LINKS, clean))
    variety = sum(bool(m) for m in hits(words, clean))
    is_route = task == "route" or task in JOURNEYS
    no_actions = is_route and not has_action(clean)
    wrong = WRONG_TURN.search(answer) if task == "route" else None
    scores = [
        2 if len(present) == 3 and not wrong and not no_actions else int(bool(present)),
        0 if inversion or len(present) < 2 or no_actions else 1 + int(links >= 2),
        min(variety, 2) if present and not no_actions else 0,
    ]
    # A gap has no verbatim quote of its own. Show the adjacent context.
    start, end = 0, min(len(text), 180)
    negated = next((i for i in denied if not found[i]), None)
    if negated is not None:
        start, end = denied[negated]
        kind, tip = "Нужна проверка", "Проверь отрицание в выделенном фрагменте. " + missing[negated]
    elif not present:
        kind, tip = "Нужна проверка", "Проверь расшифровку и начни с первого шага на рисунке."
    elif len(present) < 3:
        index = found.index(None)
        kind, tip = "Пропуск шага", missing[index]
        if task in ("route", "astana") and index == 1:
            kind = "Пропуск ориентира"
        before = next((m for m in reversed(found[:index]) if m), None)
        after = next((m for m in found[index+1:] if m), None)
        start = before.start() if before else 0
        end = after.end() if after and after.start() > start else len(text)
    elif inversion:
        kind, tip = "Порядок действий", reorder
        start, end = inversion[1].start(), inversion[0].end()
    elif wrong:
        start, end = wrong.span()
        kind, tip = "Направление", "У парка поверни направо — «оңға бұрыл»."
    elif no_actions:
        kind, tip = "Словарь", vocab
    elif links < 2:
        kind, tip = "Слова-связки", "Свяжи два шага словами «алдымен» и «содан кейін»."
    elif variety < 2:
        kind, tip = "Словарь", vocab
    else:
        kind, tip = "Цель достигнута", "Все шаги на месте. Попробуй рассказать ещё раз без опоры на рисунок."
    result = {"scores": scores, "kind": kind, "tip": tip, "quote": text[start:end]}
    if task in JOURNEYS:
        result["mentions"] = [m for m in trace(task, answer) if m["offset"] not in ignored]
    return result
