"""Deterministic acoustic tests, no recordings or inference engine required."""
import numpy as np
import pytest

import asr_refine as ar
from race_commands import signature


def example(text="сәлем әлем", scores=(.54, .98)):
    return {"text": text, "note": "", "ms": 100, "words": [
        dict(word=w, probability=p, start=i*.4, end=i*.4+.3)
        for i,(w,p) in enumerate(zip(text.split(), scores))]}


@pytest.mark.parametrize("before,after", [
    (0, 0), (3, 3), (5, 400), (32, 2560), (4000, 4000),
])
def test_gain_preserves_silence_and_normal_volume(before,after):
    raw = np.array([before,-before]*8000, dtype='<i2')
    calls=[]
    def backend(pcm):
        calls.append(np.max(np.frombuffer(pcm,dtype='<i2')))
        return {"text":"", "words":[]}
    assert ar.recognize(raw.tobytes(),backend)["text"]==""
    assert calls==[after]


@pytest.mark.parametrize("retry,chosen", [
    (example("сәлем",(.99,)),False),
    (example("сәлем кел",(.52,.96)),False),
    (example("сәлем ел",(.98,.99)),True),
    (example("сәлем ел сен",(.98,.99,.97)),False)
])
def test_retry_quality_and_length(retry,chosen):
    res=iter([example(),retry])
    row=ar.recognize(np.full(16000,2000,dtype='<i2').tobytes(),lambda _:next(res))
    assert row.get("filtered",False)==chosen
    assert row["text"]==("сәлем ел" if chosen else "сәлем әлем")


def test_retry_failure_keeps_original_and_exact_uncertainty_offsets():
    calls=[]
    def backend(pcm):
        calls.append(1)
        if len(calls)==2:
            raise OSError()
        return example("сәлем әлем",(.99,.45))
    row=ar.recognize(np.full(16000,2500,dtype='<i2').tobytes(),backend)
    assert len(calls)==2
    span,=row["uncertain"]
    assert row["text"][span["offset"]:]=="әлем"
    assert span["start"]==.4 and span["end"]==pytest.approx(.7)


def test_voice_shape_is_finite_and_ignores_silence():
    assert signature(np.zeros(12000)) is None
    x=np.pad(np.sin(np.arange(5000)*.10),(2500,2500))
    s=signature(x)
    assert len(s)==24*13
    assert np.max(np.abs(s))<=24
    assert signature(x*.1)==s


def test_silence_trim_keeps_internal_pauses_and_original_timestamps():
    recording=np.r_[np.zeros(8000),np.ones(6400)*.12,np.zeros(6100),np.ones(6500)*.14,np.zeros(5600)]
    calls=[]
    def backend(pcm):
        calls.append(len(pcm)//2)
        return example("салем әлем",(.68,.76)) if len(calls)==1 else example("сәлем әлем",(.78,.92))
    result=ar.recognize(ar.pcm16(recording),backend)
    assert calls==[len(recording),6400+6100+6500+1280]
    assert result["text"]=="сәлем әлем"
    assert result["uncertain"][0]["start"]==pytest.approx((8000-640)/16000)


@pytest.mark.parametrize("a,b",[
    ("солға бұрыл", "оңға бұрыл"), ("үйге барма", "үйге бар"),
    ("мен бардым", "мен бармадым"), ("я живу в алматы", "я живу алматы"),
    ("мен шықтым","мен мектептен шықтым"), ("мен бардым","мен бардым саябаққа"),
])
def test_retry_cannot_change_key_meaning_or_insert_a_missing_stop(a,b):
    def tokens(text,p):
        return [{"word":t,"probability":p} for t in text.split()]
    assert not ar.prefer_window(tokens(a,.6),tokens(b,1.))


def test_kazakh_letter_tie_requires_a_real_alternative():
    a=example("салем досым",(.96,.99))["words"]
    b=example("сәлем досым",(.96,.99))["words"]
    assert ar.prefer_window(a,b)
    assert not ar.prefer_window(b,a)


def test_skip_clear_audio_but_recheck_ambiguous_kazakh_letters():
    assert not ar.needs_second_pass(example("мен бүгін", (.999, .999))["words"])
    assert ar.needs_second_pass(example("мен бугин", (.999, .999))["words"])
    assert ar.needs_second_pass(example("мен бүгін", (.99, .999))["words"])


def test_review_does_not_rewrite_the_original_or_replace_another_occurrence():
    audio = np.pad(np.full(16000, 2500, dtype="<i2"), (5000, 3000))
    replies = iter([example("алаң алаң", (.99, .89)), example("алаң алам", (.99, .83))])
    result = ar.recognize(audio.tobytes(), lambda _: next(replies))
    assert result["text"] == "алаң алаң"
    span, = result["uncertain"]
    assert span["offset"] == 5 and span["alternative"] == "алам" and span["start"] == .4


@pytest.mark.parametrize("original,other", [
    ("мен бардым", "мен бармадым"), ("сен солға", "сен оңға"),
    ("алаң бүгін", "алам бугін"), ("сен бүгін", "сен кітап"), ("сен бүгін", "сен")
])
def test_no_unsafe_alternatives(original,other):
    first = example(original, (.7, .7))["words"]
    ar.offer_alternative(first, example(other, (.7, .7))["words"])
    assert not any("alternative" in w for w in first)
