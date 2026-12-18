"""Three illustrative itineraries. Names are checked after ASR, never injected into audio."""
import re
from difflib import SequenceMatcher

JOURNEYS = {
    "almaty": {
        "title": "Алматы · дорога в горы",
        "prompt": "Досыңа Республика сарайынан Көктөбеге қалай жетуге болатынын түсіндір.",
        "ru": "Объясни другу, как добраться от Дворца Республики до Кок-Тобе. Назови транспорт.",
        "steps": ["Республика сарайы", "Аспалы жол", "Көктөбе"],
        "examples": [
            ["Пропущен транспорт", "Алдымен Республика сарайына бар. Содан кейін Көктөбеге көтеріл."],
            ["Полный ответ", "Алдымен Республика сарайына бар. Содан кейін аспалы жолға отыр. Соңында Көктөбеге көтеріл."],
        ],
    },
    "astana": {
        "title": "Астана · прогулка с гостем",
        "prompt": "Қонаққа Хан Шатырдан Бәйтерекке дейінгі серуен бағытын айтып бер.",
        "ru": "Проведи гостя от Хан Шатыра к Байтереку через бульвар Нуржол.",
        "steps": ["Хан Шатыр", "Нұржол", "Бәйтерек"],
        "examples": [
            ["Перепутан порядок", "Алдымен Хан Шатырдан шық. Содан кейін Бәйтерекке бар. Соңында Нұржолмен жүр."],
            ["Полный ответ", "Алдымен Хан Шатырдан шық. Содан кейін Нұржол бульварымен жүр. Соңында Бәйтерекке жетесің."],
        ],
    },
    "atyrau": {
        "title": "Атырау · два берега",
        "prompt": "Жайықтың бір жағасынан екінші жағасына қалай өткеніңді айтып бер.",
        "ru": "Запиши голосовую открытку. Расскажи, как ты дошёл до Урала, перешёл мост и что увидел на другом берегу.",
        "steps": ["Жайық", "Көпір", "Екінші жаға"],
        "examples": [
            ["Без связок", "Жайыққа келдім. Көпірден өттім. Екінші жағадан қаланы көрдім."],
            ["Полный ответ", "Алдымен Жайыққа келдім. Содан кейін көпірден өттім. Соңында екінші жағадан қаланы көрдім."],
        ],
    },
}

# Accommodate common orthographic variants and Kazakh case endings.
PATTERNS = {
    "almaty": [r"республика\s+сарай", r"аспалы\s+жол|арқан\s+жол|канат\s+жол", r"к[өо]к[\s-]*т[өо]бе"],
    "astana": [r"хан[\s-]*шатыр", r"н[ұу]р[\s-]*жол", r"б[әа]йтере[кг]"],
    "atyrau": [r"жайы[қғк]|орал\s+өзен", r"к[өо]п[іи]р", r"(?:екінші|арғы|қарсы|өзге)\s+жа[ғг]а|арғы\s+бет"],
}
ACTIONS = {
    "almaty": [r"бар|кел|шық|шығ", r"отыр|мін|пайдалан|жүр", r"көтеріл|жет|шық|шығ"],
    "astana": [r"шық|шығ|баста", r"жүр|өт|бар", r"жет|кел|көр"],
    "atyrau": [r"бар|кел|жет", r"өт|жүр", r"көр|байқа|тамашала"],
}


def rules(city):
    steps = JOURNEYS[city]["steps"]
    missing = [f"Добавь в рассказ шаг {i} — «{name}»." for i, name in enumerate(steps,1)]
    return (PATTERNS[city], ACTIONS[city], missing,
            "Расскажи по порядку — " + " → ".join(steps) + ".",
            "Уточни действие во второй точке, например «" +
            {"almaty":"аспалы жолға отыр", "astana":"Нұржолмен жүр", "atyrau":"көпірден өттім"}[city] + "».")


def trace(city, text):
    """Return only mentions that actually occur, including repeated references."""
    mentions = []
    for i, pattern in enumerate(PATTERNS[city]):
        for match in re.finditer(r"\b(?:" + pattern + r")\w*", text, re.I):
            mentions.append({"step": i+1, "quote": match.group(), "offset": match.start()})
    return sorted(mentions, key=lambda m: m["offset"])


# Alternatives are shown before submission. Never replace the transcript or
# count a landmark based on fuzzy similarity, even when there is only one match.
FORMS = {
    "route": [
        ["мектеп", "мектептен", "мектептің", "мектепте"],
        ["саябақ", "саябаққа", "саябақтың", "саябақта", "саябақтан"],
        ["кітапхана", "кітапханаға", "кітапханадан", "кітапханада", "кітапхананың"],
    ],
    "almaty": [
        ["Республика сарайы", "Республика сарайына", "Республика сарайынан"],
        ["аспалы жол", "аспалы жолға", "аспалы жолмен"],
        ["Көктөбе", "Көктөбеге", "Көктөбеден", "Көктөбеде"],
    ],
    "astana": [
        ["Хан Шатыр", "Хан Шатырдан", "Хан Шатырға"],
        ["Нұржол", "Нұржолмен", "Нұржолға", "Нұржолдан"],
        ["Бәйтерек", "Бәйтерекке", "Бәйтеректен"],
    ],
    "atyrau": [
        ["Жайық", "Жайыққа", "Жайықтың", "Жайықта"],
        ["көпір", "көпірден", "көпірге", "көпірмен"],
        ["екінші жаға", "екінші жағадан", "екінші жағасына", "арғы жағаға"],
    ],
}


def suggestions(city, text):
    if city not in FORMS:
        return []
    if city == "route":
        # Only offer spelling variants of the same word, including its suffix.
        # Never turn a related noun (e.g. кітапханашы) into a place.
        fold = str.maketrans("қғіәөң", "кгиаон")
        variants = {form.translate(fold): (step, form)
                    for step, forms in enumerate(FORMS[city], 1) for form in forms}
        choices = []
        for match in re.finditer(r"\w+", text):
            token = match.group().casefold()
            found = variants.get(token.translate(fold))
            if found and token != found[1]:
                choices.append({"step": found[0], "quote": match.group(),
                                "offset": match.start(), "candidate": found[1]})
        return choices[:3]
    heard = {m["step"] for m in trace(city, text)}
    tokens = list(re.finditer(r"\w+", text))
    choices = []
    for step, forms in enumerate(FORMS[city], 1):
        if step in heard:
            continue
        best = None
        for start, first in enumerate(tokens):
            for last in tokens[start:start+2]:
                phrase = text[first.start():last.end()]
                if re.search(r"[^\w\s-]", phrase):
                    continue
                src = re.sub(r"[\s-]", "", phrase.casefold())
                for form in forms:
                    dst = form.casefold().replace(" ", "")
                    if abs(len(src) - len(dst)) > 1 or min(len(src), len(dst)) < 5:
                        continue
                    ratio = SequenceMatcher(None, src, dst).ratio()
                    # Allow two substitutions on a long name, or a matching
                    # final four letters on a six-letter name.
                    close = ratio >= (0.75 if len(dst) >= 8 else 0.8)
                    if len(src) == len(dst) == 6 and src[-4:] == dst[-4:]:
                        close = True
                    if close and (best is None or ratio > best[0]):
                        best = (ratio, {"step":step, "quote":phrase, "offset":first.start(),
                                        "candidate":form})
        if best:
            choices.append(best[1])
    return choices
