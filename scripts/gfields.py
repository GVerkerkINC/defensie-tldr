"""Fields for the Algemeen view of the news map, shared by build.py (news feeds) and general.py
(official defence websites): which countries an article is about, the kind of news, a procurement
and an exercise. The AI fills them in; the keyword fallbacks here are used when it did not.
"""
import json
import re
from pathlib import Path

DATA = Path(__file__).resolve().parent.parent / "data"
TOPICS = ("procurement", "exercise", "deployment", "industry", "policy", "personnel", "other")
STATUSES = ("announced", "approved", "signed", "delivered")

# Appended to the JSON item schema and the instructions of a summary prompt.
SCHEMA = (
    "\"countries\": [str], \"topic\": str, \"procurement\": {\"system\": str, \"quantity\": int|null, "
    "\"value\": str|null, \"status\": str, \"buyer\": str, \"seller\": str|null}|null, "
    "\"exercise\": {\"name\": str, \"start\": \"YYYY-MM-DD\"|null, \"end\": \"YYYY-MM-DD\"|null, "
    "\"place\": str|null, \"lat\": number|null, \"lon\": number|null, \"countries\": [str]}|null"
)
RULES = (
    "countries: ISO 3166-1 alpha-2 codes (lowercase) of the countries whose armed forces, defence ministry or "
    "defence industry the article is mainly about, most important first, at most 4; 'nato' for NATO itself; [] if none. "
    "topic: one of procurement (buying, ordering, contracts, deliveries of equipment), exercise (military exercises "
    "and drills), deployment (missions, operations, patrols, deployments abroad), industry (defence companies, "
    "production, factories, exports), policy (budget, strategy, laws, ministers, alliances), personnel (recruitment, "
    "training, pay, conscription, veterans), other. procurement: only when the article reports a concrete purchase, "
    "order, contract or delivery: system = the equipment's usual name, quantity = number of units if stated, value = "
    "the amount as written with currency (e.g. '€1.2 bn', '$450 million') or null, status = announced|approved|signed|"
    "delivered, buyer = ISO code of the buying country, seller = company or country, else null. exercise: only for a "
    "named military exercise: its name, dates if stated, the main place with approximate coordinates, and the ISO "
    "codes of participating countries, else null."
)

_terms = None
_places = None


def _rx(word):
    return re.compile(r"(?<![a-z0-9à-ɏ])" + re.escape(word.strip()) +
                      (r"(?![a-z0-9à-ɏ])" if word.endswith(" ") else ""))


def terms():
    global _terms
    if _terms is None:
        doc = json.loads((DATA / "country_terms.json").read_text(encoding="utf-8"))
        _terms = {iso: [_rx(w) for w in words] for iso, words in doc["terms"].items()}
    return _terms


def places():
    global _places
    if _places is None:
        doc = json.loads((DATA / "places.json").read_text(encoding="utf-8"))
        _places = [(p, [_rx(a + " ") for a in p["aliases"]]) for p in doc["places"]]
    return _places


def keyword_countries(text, limit=4):
    """Countries named in the text, the most mentioned first."""
    hay = f" {text} ".lower()
    found = []
    for iso, rxs in terms().items():
        n = sum(len(r.findall(hay)) for r in rxs)
        if n:
            found.append((n, iso))
    return [iso for n, iso in sorted(found, key=lambda x: -x[0])][:limit]


_TOPIC_KW = [
    ("procurement", r"(contract|order(s|ed)?|purchas|procure|acqui|buy(s|ing)?|bought|deliver|bestel|aanschaf|aankoop|koopt|kopen|gekocht|levering|geleverd|beschaff|kauf|achat|commande|zamówi|zakup)"),
    ("exercise", r"(exercise|drill|wargame|oefening|oefent|manoeuvre|maneuver|übung|exercice|ćwicze)"),
    ("deployment", r"(deploy|mission|missie|inzet|patrol|patrouille|escort|stationed|gestationeerd|einsatz|operation (?!al))"),
    ("industry", r"(industr|factory|fabriek|plant|production|productie|produc|manufactur|shipyard|werf|export)"),
    ("personnel", r"(recruit|werving|personeel|personnel|conscript|dienstplicht|reservist|veteran|salary|soldij|training|opleiding)"),
    ("policy", r"\b(budget|begroting|minister|policy|beleid|strategy|strategie|law|wet|parliament|kamer|summit|alliance|verdrag|treaty)"),
]


def keyword_topic(text):
    hay = text.lower()
    for topic, rx in _TOPIC_KW:
        if re.search(rx, hay):
            return topic
    return "other"


def match_place(text):
    """A place from data/places.json named in the text (factory, base, headquarters), or None."""
    hay = f" {text} ".lower()
    for p, rxs in places():
        if any(r.search(hay) for r in rxs):
            return {"name": p["name"], "lat": p["lat"], "lon": p["lon"], "iso2": p["iso2"], "kind": p["kind"]}
    return None


def _iso_list(v, limit=4):
    out = []
    for x in v or []:
        x = str(x).strip().lower()
        if (len(x) == 2 and x.isalpha()) or x == "nato":
            x = "gb" if x == "uk" else x
            if x not in out:
                out.append(x)
    return out[:limit]


def _date(v):
    v = str(v or "")
    return v if re.fullmatch(r"\d{4}-\d{2}-\d{2}", v) else None


def _coord(lat, lon):
    try:
        lat, lon = float(lat), float(lon)
    except (TypeError, ValueError):
        return None
    return (round(lat, 3), round(lon, 3)) if -90 <= lat <= 90 and -180 <= lon <= 180 and (lat or lon) else None


def clean(r):
    """The Algemeen fields from one AI answer item."""
    out = {"countries": _iso_list(r.get("countries")),
           "topic": r.get("topic") if r.get("topic") in TOPICS else None}
    p = r.get("procurement")
    if isinstance(p, dict) and p.get("system"):
        try:
            qty = int(p.get("quantity")) if p.get("quantity") not in (None, "") else None
        except (TypeError, ValueError):
            qty = None
        buyer = _iso_list([p.get("buyer")], 1)
        out["procurement"] = {"system": str(p["system"])[:60], "quantity": qty if qty and qty > 0 else None,
                              "value": str(p["value"])[:40] if p.get("value") else None,
                              "status": p.get("status") if p.get("status") in STATUSES else "announced",
                              "buyer": buyer[0] if buyer else (out["countries"][0] if out["countries"] else None),
                              "seller": str(p["seller"])[:60] if p.get("seller") else None}
    else:
        out["procurement"] = None
    e = r.get("exercise")
    if isinstance(e, dict) and e.get("name"):
        c = _coord(e.get("lat"), e.get("lon"))
        out["exercise"] = {"name": str(e["name"])[:60], "start": _date(e.get("start")), "end": _date(e.get("end")),
                           "place": str(e["place"])[:60] if e.get("place") else None,
                           "lat": c[0] if c else None, "lon": c[1] if c else None,
                           "countries": _iso_list(e.get("countries"), 12)}
    else:
        out["exercise"] = None
    return out


def clean_place(p):
    """The place an official article is about (AI answer), or None."""
    if not isinstance(p, dict) or not p.get("name"):
        return None
    c = _coord(p.get("lat"), p.get("lon"))
    return {"name": str(p["name"])[:60], "lat": c[0], "lon": c[1]} if c else None


KEYS = ("countries", "topic", "procurement", "exercise")
