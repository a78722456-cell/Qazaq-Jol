"""Find a Russian span in the visible transcript. Never use accent as a cue."""
from functools import lru_cache
import json
from pathlib import Path
import re

import kazrush

ATLAS = Path(__file__).resolve().parent / "qazaq-jol" / "atlas"
TOKEN = re.compile(r"[а-яёәғқңөұүһі]+", re.I)
KK = set("""мен менде біз ол олар сен сіз бұл осы сол той бар да де та те бе ме ма мені
ал ана ала ата бала дала кел менің емес бол ер апа ара осыдан мектеп осы жерде
еді екен кейін сонда сосын және немесе не жол солай тек деп сонымен ау осыған
кеше атын аты адам күн өте бір екенмін бірге ғана астанада барды алды бардым
ден астам пен бен тарихи орам театры стадионы театрдан
болды бармын жақсы туралы дейін тік тура солға сосын солай алдымен аса беру""".split())
SHARED = set("""алматы астана атырау абай али арман дина дана тимур казахстан парк футбол
спорт такси интернет метро автобус музей кино театр домбыра телефон музыка робот
велосипед компьютер класс мектептің президент магазин университет банк балет
кафе концерт стадион центр теннис команда машина алматыда опера драма конгресс холл
джунгли арена парламент цирк""".split())
PREP = set("к из с в о на за от до по для у во со об через без под около перед и а но".split())
RU = set("""я мы он она мой моя меня моё мое мне его ей нас наш наша они это ты тут как где что
нужно надо чтобы когда есть сказал сказала очень красивый красивая люблю хочу нравится
потому что потом сначала затем иди идите прямо поверни поверните направо налево живу
был была ходил ходила сегодня вчера завтра гулять город своего любимый книга школу парке
интересно там самое красивое много хорошая делаю играю пошел пошёл привет спасибо
также делал делать рассказал текст тексту посмотрел посмотрела видел видела""".split())
PAIRS = {}
for line in (ATLAS / "words.txt").read_text(encoding="utf-8-sig").splitlines():
    if not line.strip() or line.startswith("#"):
        continue
    kk, ru = line.strip().split(" ", 1)
    KK.add(kk)
    if TOKEN.fullmatch(ru):
        if ru == kk:
            SHARED.add(ru)
        else:
            PAIRS.setdefault(ru, kk)
for kk, ru, phrase, meaning in json.loads((ATLAS / "race.json").read_text(encoding="utf8")):
    PAIRS[meaning.casefold().rstrip(".!?")] = phrase
PAIRS.update({
    "привет": "Сәлем!", "здравствуйте": "Сәлеметсіз бе!", "спасибо": "Рақмет!",
    "до свидания": "Сау болыңыз!", "как дела": "Қалың қалай?",
    "я": "мен", "потом": "сосын", "затем": "содан кейін", "очень": "өте",
    "сначала": "алдымен", "потому что": "өйткені", "но": "бірақ", "например": "мысалы",
    "я думаю": "менің ойымша", "мне нравится": "маған ұнайды", "я люблю": "мен жақсы көремін",
    "очень красиво": "өте әдемі", "очень красивый": "өте әдемі", "красивый город": "әдемі қала",
    "в парке": "саябақта", "в школу": "мектепке", "в школе": "мектепте",
    "иди прямо": "Тура жүр.", "идите прямо": "Тура жүріңіз.",
    "поверни направо": "Оңға бұрыл.", "поверни налево": "Солға бұрыл.",
    "потом поверни направо": "Сосын оңға бұрыл.", "потом поверни налево": "Сосын солға бұрыл.",
    "направо": "оңға", "налево": "солға", "прыгай": "секір", "вперёд": "алға",
    "вперед": "алға", "стой": "тоқта", "не знаю": "білмеймін",
    "мне нравится атырау": "Маған Атырау ұнайды.", "я живу в алматы": "Мен Алматыда тұрамын.",
    "я люблю атырау": "Мен Атырауды жақсы көремін.", "я люблю алматы": "Мен Алматыны жақсы көремін.",
})
RU.update(w for phrase in PAIRS for w in TOKEN.findall(phrase))


@lru_cache(maxsize=1)
def dictionary():
    try:
        from pymorphy3 import MorphAnalyzer
        return MorphAnalyzer()
    except ImportError:
        return None


def classify(word):
    if word in SHARED or word in PREP or word in {"не", "он"}:
        return "neutral"
    if word in KK or re.search("[әғқңөұүһі]", word):
        return "kk"
    if word in RU:
        return "ru"
    if len(word) >= 3 and dictionary() and dictionary().word_is_known(word):
        return "known"
    return "unknown"


def russian_span(text):
    matches = list(TOKEN.finditer(text))
    words = [m[0].casefold() for m in matches]
    tags = [classify(w) for w in words]
    best, weight = "", 0
    start = 0
    mixed = "kk" in tags
    # Keep punctuation and original casing in the quotation. Bound work on long answers.
    for i in range(len(matches)+1):
        split = i == len(matches) or tags[i] in ("kk", "unknown")
        if not split and (i == start or (i-start < 20 and matches[i].end()-matches[start].start()<=180
                and not re.search(r"[.!?;\n]", text[matches[i-1].end():matches[i].start()]))):
            continue
        end = i
        while start < end and tags[start] == "neutral" and words[start] in SHARED and mixed:
            start += 1
        while end > start and words[end-1] in PREP:
            end -= 1
        if start < end:
            span = text[matches[start].start():matches[end-1].end()]
            marks = tags[start:end]
            score = marks.count("ru") + marks.count("known")
            sure = "ru" in marks or score >= 2 or span.casefold() in PAIRS
            if sure and score > weight and len(span) <= 180:
                best, weight = span, score
        start = i+1 if split else i
    return best


def suggestion(text, example=""):
    span = russian_span(text)
    if not span:
        return None
    key = " ".join(TOKEN.findall(span.casefold()))
    if key in PAIRS:
        return dict(fragment=span, kazakh=PAIRS[key], source="phrase")
    translated = kazrush.translate(span[0].upper()+span[1:])
    if translated and translated.casefold().strip(".!?") != span.casefold():
        return dict(fragment=span, kazakh=translated, source="model")
    # Never present an unrelated lesson example as a translation.
    for part in TOKEN.finditer(span):
        word = part[0].casefold()
        if word in PAIRS and word != "я" and classify(word) == "ru":
            return dict(fragment=part[0], kazakh=PAIRS[word], source="phrase")
    sample = example.strip().split(".")[0][:160] if example else ""
    return dict(fragment=span, kazakh=sample, source="example")
