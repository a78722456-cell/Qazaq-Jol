"""Private game progress. The server keeps the answer until the round ends."""
from collections import Counter
from pathlib import Path
import json
import secrets
import unicodedata

ATLAS = Path(__file__).parent / "qazaq-jol" / "atlas"
WORDS = {}
for line in (ATLAS / "words.txt").read_text("utf8").splitlines():
    if line.startswith("# "):
        topic = line[2:]
    elif line.strip():
        word, translation = line.split(" ", 1)
        if word in WORDS:
            raise ValueError(word)
        WORDS[word] = (translation, topic)
SIZES = tuple(range(3, 9))
BUCKETS = {n: [w for w in WORDS if len(w) == n] for n in SIZES}
RACE = json.loads((ATLAS / "race.json").read_text("utf8"))
RANDOM = secrets.SystemRandom()


class GameError(Exception):
    pass


def compare(answer, guess):
    # First allocate exact matches. One occurrence can only colour one tile.
    colours = [2 if a == b else 0 for a,b in zip(answer, guess)]
    remaining = Counter(a for i,a in enumerate(answer) if not colours[i])
    for i,ch in enumerate(guess):
        if not colours[i] and remaining[ch]:
            colours[i] = 1
            remaining[ch] -= 1
    return colours


def check(test, message="Раунд изменился. Открой игры заново."):
    if not test:
        raise GameError(message)


def game(db, uid, data):
    db.execute("CREATE TABLE IF NOT EXISTS games (userId TEXT PRIMARY KEY REFERENCES users(id), progress TEXT NOT NULL)")
    row = db.execute("SELECT progress FROM games WHERE userId=?", (uid,)).fetchone()
    state = json.loads(row[0]) if row else dict(seen=[], wins=0, played=0, records=[0,0,0], races=0, deck=[])
    op = data.get('action','state')
    puzzle = state.get('word')
    seen = set(state['seen'])
    available = {n:[w for w in pool if w not in seen] for n,pool in BUCKETS.items()}
    if op == 'new':
        check(not puzzle or puzzle['ended'], "Сначала закончи начатое слово.")
        size = data.get('size')
        check(type(size) is int and size in SIZES)
        if not available[size] and data.get('reset') is True:
            state['seen'] = [w for w in state['seen'] if len(w)!=size]
            available[size] = BUCKETS[size].copy()
        check(available[size], "Все слова этой длины уже были. Выбери другую длину или начни новый круг.")
        answer = RANDOM.choice(available[size])
        available[size].remove(answer)
        state['seen'].append(answer)
        puzzle = state['word'] = dict(id=secrets.token_hex(8), answer=answer, guesses=[], ended=False, hint=0, won=False)
    elif op in ('guess','hint','reveal'):
        check(puzzle and puzzle['id']==data.get('id') and not puzzle['ended'])
        answer = puzzle['answer']
        if op == 'hint':
            puzzle['hint'] = min(2,puzzle['hint']+1)
        elif op == 'reveal':
            puzzle['ended'] = True
        else:
            raw = data.get('guess')
            check(isinstance(raw,str) and len(raw)<=16)
            guess = unicodedata.normalize("NFC",raw).lower().strip()
            check(len(guess)==len(answer), "Заполни все клетки.")
            check(guess in WORDS, "Этого слова пока нет в словаре. Попытка сохранена.")
            check(guess not in puzzle['guesses'], "Это слово уже было. Попробуй другое.")
            puzzle['guesses'].append(guess)
            puzzle['won'] = guess == answer
            puzzle['ended'] = puzzle['won'] or len(puzzle['guesses']) == 6
        if puzzle['ended']:
            state['played'] += 1
            state['wins'] += int(puzzle['won'])
            state['recent'] = [answer]+[w for w in state.get('recent',[]) if w!=answer][:11]
    elif op == 'runnerResult':
        city, correct, score = (data.get(key) for key in ('city','correct','score'))
        check(type(city) is int and 0 <= city < 3)
        check(type(correct) is int and 0 <= correct <= 10000)
        check(type(score) is int and 0 <= score <= 10000000)
        state['races'] += 1
        state['runnerBest'] = max(state.get('runnerBest', 0), score)
        state['records'][city] = max(state['records'][city], correct)
    elif op == 'startRun':
        city = data.get('city')
        check(type(city) is int and 0<=city<3)
        if not state.get('run'):
            if not state['deck']:
                state['deck'] = RANDOM.sample(range(len(RACE)), len(RACE))
            state['run'] = dict(id=secrets.token_hex(8), city=city, prompts=state['deck'][:8], choices=[], stars=0)
            del state['deck'][:8]
    elif op == 'gate':
        run = state.get('run')
        check(run and data.get('id')==run['id'])
        i = len(run['choices'])
        check(data.get('index')==i)
        chosen = data.get('choice')
        check(type(chosen) is int and 0<=chosen<len(RACE))
        run['choices'].append(chosen)
        if chosen==run['prompts'][i]:
            run['stars']+=1
        if len(run['choices'])==len(run['prompts']):
            state['races']+=1
            city=run['city']
            state['records'][city]=max(state['records'][city],run['stars'])
            state['lastRun']=state.pop('run')
    else:
        check(op=='state')
    if op!='state':
        db.execute("INSERT INTO games VALUES(?,?) ON CONFLICT(userId) DO UPDATE SET progress=excluded.progress",
                   (uid,json.dumps(state,ensure_ascii=False)))
    info = {k:v for k,v in state.items() if k not in ('seen','deck','word')}
    info['recent'] = [[w,WORDS[w][0]] for w in state.get('recent',[]) if w in WORDS]
    info['counts'] = {n:[len(available[n]),len(pool)] for n,pool in BUCKETS.items()}
    if puzzle:
        answer = puzzle['answer']
        translation,topic=WORDS[answer]
        out = {k:v for k,v in puzzle.items() if k!='answer'}
        out.update(size=len(answer),topic=topic,colours=[compare(answer,g) for g in puzzle['guesses']])
        if not puzzle['ended']:
            out['suggestions'] = RANDOM.sample([w for w in BUCKETS[len(answer)]
                                                 if w != answer and w not in puzzle['guesses']], 5)
        if puzzle['hint'] or puzzle['ended']:
            out['meaning']=translation
        if puzzle['hint']>=2:
            out['first']=answer[0]
        if puzzle['ended']:
            out['answer']=answer
        info['word']=out
    return info
