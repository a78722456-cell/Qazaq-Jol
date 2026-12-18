"""Russian noun stems with Kazakh case endings. Preserve original words for review."""
import re

# Destination, location, origin, object, genitive and instrumental.
ENDINGS = (
    "ға ге қа ке га ка", "да де та те", "дан ден тан тен нан нен",
    "ны ні ды ді ты ті", "ның нің дың дің тың тің нын нин дын дин тын тин",
    "мен бен пен",
)
NOUNS = (
    ("школ школа", "мектеп", "ке те тен ті тің пен"),
    ("парк", "саябақ", "қа та тан ты тың пен"),
    ("библиотек библиотека", "кітапхана", "ға да дан ны ның мен"),
    ("магазин", "дүкен", "ге де нен ді нің мен"),
    ("город", "қала", "ға да дан ны ның мен"),
    ("улиц улица", "көше", "ге де ден ні нің мен"),
    ("площадь площад", "алаң", "ға да нан ды ның мен"),
    ("остановк остановка", "аялдама", "ға да дан ны ның мен"),
    ("больниц больница", "аурухана", "ға да дан ны ның мен"),
    ("музей", "мұражай", "ға да дан ды дың мен"),
    ("класс", "сынып", "қа та тан ты тың пен"),
    ("урок", "сабақ", "қа та тан ты тың пен"),
    ("книг книга", "кітап", "қа та тан ты тың пен"),
    ("друг", "дос", "қа та тан ты тың пен"),
    ("мост", "көпір", "ге де ден ді дің мен"),
    ("рек река", "өзен", "ге де нен ді нің мен"),
    ("дом", "үй", "ге де ден ді дің мен"),
    ("садик", "балабақша", "ға да дан ны ның мен"),
    ("учитель", "мұғалім", "ге де ден ді дің мен"),
    ("работ работа", "жұмыс", "қа та тан ты тың пен"),
)
FORMS = {}
for stems, root, endings in NOUNS:
    for stem in stems.split():
        for variants, ending in zip(ENDINGS, endings.split(), strict=True):
            for suffix in variants.split():
                FORMS[stem+suffix] = root+ending
# Ordinary Russian inflections are handled by the phrase translator. Keep
# established Kazakh loanword forms such as "паркті" and "музейге" intact.
for token in ("парка", "урока", "река", "книга", "друга",
              "паркке", "паркте", "парктен", "паркті", "парктің", "паркпен",
              "музейге", "музейде", "музейден", "музейді", "музейдің", "музеймен"):
    FORMS.pop(token, None)
MIXED_TOKEN = re.compile(r"\b[а-яёәғқңөұүһі]+(?:[-‑][а-яёәғқңөұүһі]+)?\b", re.I)


def replace_mixed(text):
    changes = []
    def convert(match):
        raw = match[0]
        form = FORMS.get(raw.casefold().replace("-", "").replace("‑", ""))
        if not form:
            return raw
        if raw[:1].isupper():
            form = form.capitalize()
        changes.append((match.start(), match.end(), raw, form))
        return form
    return MIXED_TOKEN.sub(convert, text), changes


def original_quote(text, normalized, quote, changes):
    start = normalized.find(quote)
    if start < 0:
        return text[:120]
    def position(index, right):
        offset = 0
        for lo, hi, raw, replacement in changes:
            if index <= lo+offset:
                break
            if index < lo+offset+len(replacement):
                return hi if right else lo
            offset += len(replacement)-len(raw)
        return index-offset
    return text[position(start, False):position(start+len(quote), True)]
