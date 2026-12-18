"""Exercise the learner game state independently of microphone and network."""
import base64
import json
import sqlite3
from collections import Counter

import pytest

import games
import school
from oral_feedback import evaluate


def test_catalog_has_keys_translations_and_voice():
    keys = set('әғқңөұүһійцукенгшщзхфывапролджэячсмитьбюёъ')
    for word, (meaning,topic) in games.WORDS.items():
        assert set(word)<=keys and meaning and topic
    assert len(games.WORDS)>=700
    clips=json.loads((games.ATLAS / "calls.json").read_text("utf8"))
    assert len(clips) == len(set(clips)) == len(games.RACE) == 32
    assert all(len(base64.b64decode(clip,validate=True))>4000 for clip in clips)


@pytest.mark.parametrize('answer,guess,colours',[
    ('қала','алма',[1,1,0,2]), ('кітап','қалам',[0,0,0,2,0]),
    ('қала','ағаа',[1,0,0,2]), ('көл','көл',[2,2,2]), ('ұлу','үлі',[0,2,0])])
def test_colours(answer,guess,colours):
    values=games.compare(answer,guess)
    assert values == colours
    assert Counter(c for c,v in zip(guess,values) if v) == (Counter(answer)&Counter(guess))


@pytest.fixture
def db():
    db=sqlite3.connect(':memory:')
    db.executescript(school.SCHEMA)
    yield db
    db.close()


def test_runner_records_are_personal_and_keep_existing_postcards(db):
    def finish(city, correct, score):
        return games.game(db,'a',dict(action='runnerResult',city=city,correct=correct,score=score))
    assert finish(2,6,963)['records']==[0,0,6]
    assert finish(2,2,275)['runnerBest']==963
    result = finish(1,5,850)
    assert result['records']==[0,5,6] and result['races']==3
    assert games.game(db,'b',{})['records']==[0,0,0]
    for args in [(3,1,10),(1,-1,10),(1,2,False)]:
        with pytest.raises(games.GameError):
            finish(*args)


def test_full_deck_resume_and_reset(db):
    def play(action='state',**data):
        return games.game(db,'a',dict(action=action,**data))
    seen=set()
    for size in games.SIZES:
        for _ in games.BUCKETS[size]:
            puzzle=play('new',size=size)['word']
            assert 'answer' not in puzzle and 'meaning' not in puzzle
            rid=puzzle['id']
            assert play()['word']['id']==rid
            result=play('reveal',id=rid)['word']
            assert result['answer'] not in seen
            seen.add(result['answer'])
        with pytest.raises(games.GameError):
            play('new',size=size)
    assert len(seen)==sum(len(pool) for pool in games.BUCKETS.values())
    assert games.game(db,'b',{}).get('played')==0
    new=play('new',size=4,reset=True)
    assert new['counts'][3][0]==0 and new['counts'][4][0]==len(games.BUCKETS[4])-1


def test_invalid_guess_does_not_cost_an_attempt(db,monkeypatch):
    monkeypatch.setattr(games.RANDOM,'choice',lambda words:'қала')
    rid=games.game(db,'a',dict(action='new',size=4))['word']['id']
    def guess(w):
        return games.game(db,'a',dict(action='guess',id=rid,guess=w))
    with pytest.raises(games.GameError):
        guess('яяяя')
    assert guess('АЛМА')['word']['colours']==[[1,1,0,2]]
    with pytest.raises(games.GameError):
        guess('алма')
    assert guess('ҚАЛА')['wins']==1
    with pytest.raises(games.GameError):
        guess('ҚАЛА')
    assert games.game(db,'a',{})['played']==1


def test_race_no_repeat_and_no_double_credit(db):
    seen=set()
    for n in range(4):
        run=games.game(db,'a',dict(action='startRun',city=2))['run']
        assert not seen.intersection(run['prompts'])
        seen.update(run['prompts'])
        for i,choice in enumerate(run['prompts']):
            req=dict(action='gate',id=run['id'],index=i,choice=choice)
            result=games.game(db,'a',req)
            with pytest.raises(games.GameError):
                games.game(db,'a',req)
        assert result['records']==[0,0,8] and result['races']==n+1
    assert len(seen)==32


def test_only_eligible_students_can_play(tmp_path,monkeypatch):
    monkeypatch.setattr(school,'DB',tmp_path/'test.db')
    for role in ('teacher','student'):
        token=school.call('register',dict(role=role,login=role,name=role,password='game-example'))['token']
        with pytest.raises(school.Error):
            school.call('game',{},token)


def test_word_speech():
    assert evaluate('word','Мен кітап оқыдым.',example='кітап')['grade']==10
    assert evaluate('word','Мен сабақ оқыдым.',example='кітап')['grade']<10
    assert evaluate('word','кітап',example='кітап')['grade']==1
