#!/usr/bin/env python3
"""Company profiles for the factory pins of the Algemeen map (site/data/companies.json).

Starts from data/companies.json (kept by hand: owner, parent, SIPRI Top 100 figures, products with estimated
numbers built and on order) and adds, per company:
- market value in euros, share price, exchange and one year of monthly closes (Yahoo Finance: free but unofficial,
  and it often refuses GitHub's servers with 'too many requests'; then Alpha Vantage with the free key in the
  secret ALPHAVANTAGE_API_KEY, a share price only, so market value = price x shares_m from data/companies.json);
- employees and total revenue with their year (Wikidata, via the English Wikipedia title).

Every part is optional: when a source fails, the values of the previous run are kept.
Runs daily in .github/workflows/companies.yml. Read-only test: python scripts/companies.py --check
"""
import http.cookiejar
import json
import os
import re
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "data" / "companies.json"
OUT = ROOT / "site" / "data" / "companies.json"
UA_BOT = "DefensieTLDR-bot/1.0 (static defence news digest; daily company figures)"
UA_WEB = "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36"
WD_API = "https://www.wikidata.org/w/api.php"
WP_API = "https://en.wikipedia.org/w/api.php"
CURRENCY = {  # Wikidata currency item -> ISO code
    "Q4916": "EUR", "Q4917": "USD", "Q25224": "GBP", "Q122922": "SEK", "Q132643": "NOK", "Q202040": "KRW",
    "Q8146": "JPY", "Q80524": "INR", "Q173117": "BRL", "Q259502": "AUD", "Q172872": "TRY", "Q131309": "ILS",
    "Q39099": "CNY", "Q41044": "RUB", "Q123213": "PLN", "Q131016": "CZK", "Q25344": "CHF", "Q25417": "DKK",
    "Q81893": "UAH", "Q200294": "AED", "Q1104069": "CAD",
}
# Yahoo quotes some exchanges in the minor unit (pence, agorot): divide prices by 100
NOW_YEAR = datetime.now(timezone.utc).year
MINOR = {"GBp": "GBP", "GBX": "GBP", "ILA": "ILS", "ZAc": "ZAR"}


def log(*a):
    print(*a, file=sys.stderr, flush=True)


opener = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(http.cookiejar.CookieJar()))


def fetch(url, ua=UA_BOT, tries=3):
    for attempt in range(tries):
        req = urllib.request.Request(url, headers={"User-Agent": ua, "Api-User-Agent": UA_BOT, "Accept": "*/*"})
        try:
            with opener.open(req, timeout=40) as r:
                return r.read().decode("utf-8", "replace")
        except urllib.error.HTTPError as ex:
            if ex.code not in (429, 500, 502, 503, 504) or attempt == tries - 1:
                raise
            time.sleep(min(int(ex.headers.get("Retry-After") or 8 * (attempt + 1)), 60))
        except urllib.error.URLError:
            if attempt == tries - 1:
                raise
            time.sleep(8)


def fetch_json(url, ua=UA_BOT):
    return json.loads(fetch(url, ua))


# ------------------------------------------------------------------ Wikidata
def claim_values(ent, prop):
    for c in (ent.get("claims") or {}).get(prop, []):
        if c.get("rank") == "deprecated":
            continue
        snak = c.get("mainsnak", {})
        if snak.get("snaktype") == "value":
            yield snak["datavalue"]["value"], c


def latest(ent, prop):
    """The newest value of a quantity property (by its 'point in time' qualifier; preferred rank wins a tie)."""
    best = None
    for v, c in claim_values(ent, prop):
        if not isinstance(v, dict) or "amount" not in v:
            continue
        q = (c.get("qualifiers") or {}).get("P585") or []
        year = None
        if q and q[0].get("snaktype") == "value":
            year = int(q[0]["datavalue"]["value"]["time"][1:5])
        key = (year or 0, c.get("rank") == "preferred")
        if best is None or key > best[0]:
            best = (key, v, year)
    if not best:
        return None
    _, v, year = best
    row = {"n": round(float(v["amount"])), "year": year}
    unit = v.get("unit", "1").rsplit("/", 1)[-1]
    if unit != "1":
        row["cur"] = CURRENCY.get(unit)
        if not row["cur"]:
            return None
    return row


def wikidata(companies):
    titles = {cid: c["wiki"].replace("_", " ") for cid, c in companies.items() if c.get("wiki")}
    qid = {}
    tl = sorted(set(titles.values()))
    for i in range(0, len(tl), 50):
        res = fetch_json(f"{WP_API}?" + urllib.parse.urlencode(
            {"action": "query", "titles": "|".join(tl[i:i + 50]), "redirects": 1, "prop": "pageprops",
             "ppprop": "wikibase_item", "format": "json", "formatversion": 2}))
        q = res["query"]
        alias = {x["from"]: x["to"] for k in ("normalized", "redirects") for x in q.get(k, [])}
        by_title = {p["title"]: (p.get("pageprops") or {}).get("wikibase_item") for p in q["pages"]}
        for t in tl[i:i + 50]:
            final, n = t, 0
            while final in alias and n < 5:
                final, n = alias[final], n + 1
            if by_title.get(final):
                qid[t] = by_title[final]
        time.sleep(1)
    ids = sorted(set(qid.values()))
    ents = {}
    for i in range(0, len(ids), 50):
        res = fetch_json(f"{WD_API}?" + urllib.parse.urlencode(
            {"action": "wbgetentities", "ids": "|".join(ids[i:i + 50]), "props": "claims", "format": "json"}))
        ents.update(res.get("entities", {}))
        time.sleep(1)
    out = {}
    for cid, t in titles.items():
        q = qid.get(t)
        e = ents.get(q) if q else None
        if not e:
            continue
        row = {"qid": q}
        # older figures are left out: Wikidata is often years behind (a value without a year is kept)
        emp = latest(e, "P1128")
        if emp and (emp["year"] is None or emp["year"] >= NOW_YEAR - 7):
            row["employees"] = {"n": emp["n"], "year": emp["year"]}
        rev = latest(e, "P2139")
        if rev and rev.get("cur") and rev["year"] and rev["year"] >= NOW_YEAR - 4:
            row["revenue"] = rev
        out[cid] = row
    log(f"Wikidata: {len(out)} of {len(titles)} companies, {sum('employees' in r for r in out.values())} with employees, "
        f"{sum('revenue' in r for r in out.values())} with revenue")
    return out


# ------------------------------------------------------------------ Yahoo Finance
YAHOO_HOSTS = ("query1.finance.yahoo.com", "query2.finance.yahoo.com")


YAHOO_BLOCKED = {"n": 0}  # requests in a row refused with 'too many requests'


def yahoo_get(path):
    """GET from Yahoo; on 'too many requests' wait once and try the other host. After a few refusals in a
    row Yahoo is skipped for this run (it then blocks the runner's address for a while)."""
    if YAHOO_BLOCKED["n"] >= 4:
        raise RuntimeError("Yahoo skipped: too many requests")
    last = None
    for attempt in range(2):
        try:
            body = fetch(f"https://{YAHOO_HOSTS[attempt]}{path}", UA_WEB, tries=1)
            YAHOO_BLOCKED["n"] = 0
            return body
        except urllib.error.HTTPError as ex:
            last = ex
            if ex.code != 429:
                raise
            YAHOO_BLOCKED["n"] += 1
            time.sleep(4)
    raise last


def yahoo_crumb():
    """A session cookie and a 'crumb' are needed for the quote endpoint (market value)."""
    try:
        fetch("https://fc.yahoo.com", UA_WEB, tries=1)
    except urllib.error.HTTPError:
        pass  # answers 404 but sets the cookie
    except urllib.error.URLError:
        return None
    try:
        crumb = yahoo_get("/v1/test/getcrumb").strip()
    except Exception as ex:  # noqa: BLE001
        log(f"  Yahoo crumb: {ex}")
        return None
    return crumb if crumb and "<" not in crumb and len(crumb) < 40 else None


def yahoo(tickers):
    crumb = yahoo_crumb()
    quotes = {}
    if crumb:
        for i in range(0, len(tickers), 40):
            try:
                res = json.loads(yahoo_get("/v7/finance/quote?" + urllib.parse.urlencode(
                    {"symbols": ",".join(tickers[i:i + 40]), "crumb": crumb})))
            except Exception as ex:  # noqa: BLE001
                log(f"  Yahoo quote: {ex}")
                break
            for q in (res.get("quoteResponse") or {}).get("result") or []:
                quotes[q["symbol"]] = q
    log(f"Yahoo quotes (market value): {len(quotes)} of {len(tickers)}")
    out = {}
    for t in tickers:
        q = quotes.get(t) or {}
        # one year of monthly closes (price, 1-year change, small chart); this endpoint needs no crumb
        meta, closes = {}, []
        try:
            ch = json.loads(yahoo_get(f"/v8/finance/chart/{urllib.parse.quote(t)}?range=1y&interval=1mo"))
            res = ch["chart"]["result"][0]
            meta = res.get("meta") or {}
            closes = [c for c in res["indicators"]["quote"][0]["close"] if c]
        except Exception as ex:  # noqa: BLE001
            log(f"  Yahoo chart {t}: {ex}")
        time.sleep(1)
        if not q and not closes:
            continue
        cur = q.get("currency") or meta.get("currency") or ""
        div = 100 if cur in MINOR else 1
        cur = MINOR.get(cur, cur)
        price = q.get("regularMarketPrice") or meta.get("regularMarketPrice")
        when = q.get("regularMarketTime") or meta.get("regularMarketTime") or time.time()
        row = {"ticker": t, "exchange": q.get("fullExchangeName") or meta.get("fullExchangeName") or meta.get("exchangeName"),
               "cur": cur, "price": round(price / div, 2) if price else None, "cap": q.get("marketCap"),
               "date": datetime.fromtimestamp(when, timezone.utc).strftime("%Y-%m-%d")}
        if len(closes) >= 6:
            row["months"] = [round(c / div, 2) for c in closes]
            row["change_1y"] = round(((row["price"] or row["months"][-1]) / row["months"][0] - 1) * 100, 1)
        out[t] = {k: v for k, v in row.items() if v is not None}
    log(f"Yahoo: {len(out)} of {len(tickers)} tickers, {sum('cap' in r for r in out.values())} with a market value")
    return out


# Alpha Vantage (free key, 25 requests a day): monthly closes when Yahoo refuses. A free key gives no market
# value, so that is share price x the number of shares in data/companies.json (marked as an estimate).
# Each run updates the tickers with the oldest price first, so every company is updated every two days or so.
AV_KEY = os.environ.get("ALPHAVANTAGE_API_KEY", "").strip()
AV_BUDGET = 22  # requests per run (the free key allows 25 a day)
AV_SUFFIX = {"": "", "DE": ".DEX", "L": ".LON", "PA": ".PAR", "MI": ".MIL", "MC": ".MCE", "AS": ".AMS", "ST": ".STO",
             "OL": ".OSL", "T": ".TYO", "KS": ".KRX", "IS": ".IST", "SA": ".SAO", "NS": ".NSE", "AX": ".AX"}
AV_CUR = {"": "USD", "DE": "EUR", "L": "GBX", "PA": "EUR", "MI": "EUR", "MC": "EUR", "AS": "EUR", "ST": "SEK", "OL": "NOK",
          "T": "JPY", "KS": "KRW", "IS": "TRY", "SA": "BRL", "NS": "INR", "AX": "AUD"}


class AVLimit(Exception):
    pass


def av_call(**params):
    res = fetch_json("https://www.alphavantage.co/query?" + urllib.parse.urlencode({**params, "apikey": AV_KEY}))
    note = res.get("Note") or res.get("Information")
    if note and len(res) == 1:
        raise AVLimit(note[:120])
    time.sleep(13)  # at most 5 requests a minute
    return res


def av_search(name, t):
    """Find the Alpha Vantage symbol of a ticker whose suffix guess did not work."""
    base = t.partition(".")[0]
    res = av_call(function="SYMBOL_SEARCH", keywords=name.split(" (")[0])
    for m in res.get("bestMatches") or []:
        if m.get("1. symbol", "").split(".")[0].upper() == base.upper():
            return m["1. symbol"], m.get("8. currency")
    return None, None


def alphavantage(tickers, names, prev_m):
    out, used = {}, 0
    today = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    # oldest price first; a ticker that found nothing waits its turn like the others
    order = sorted(tickers, key=lambda t: max((prev_m.get(t) or {}).get("date", ""), (prev_m.get(t) or {}).get("av_fail", "")))
    for t in order:
        if used >= AV_BUDGET:
            break
        base, _, suf = t.partition(".")
        sym = (prev_m.get(t) or {}).get("av") or (base + AV_SUFFIX[suf] if suf in AV_SUFFIX else None)
        cur = (prev_m.get(t) or {}).get("av_cur") or AV_CUR.get(suf)
        try:
            series = {}
            if sym:
                res = av_call(function="TIME_SERIES_MONTHLY", symbol=sym)
                used += 1
                series = res.get("Monthly Time Series") or {}
            if not series and used < AV_BUDGET - 1:  # guess failed: look the symbol up once
                sym, cur2 = av_search(names[t], t)
                used += 1
                cur = cur2 or cur
                if sym:
                    res = av_call(function="TIME_SERIES_MONTHLY", symbol=sym)
                    used += 1
                    series = res.get("Monthly Time Series") or {}
        except AVLimit as ex:
            log(f"  Alpha Vantage limit reached: {ex}")
            break
        except Exception as ex:  # noqa: BLE001
            log(f"  Alpha Vantage {t}: {ex}")
            continue
        if not series:
            log(f"  Alpha Vantage: nothing for {t}")
            out[t] = {**(prev_m.get(t) or {"ticker": t}), "av_fail": today}
            continue
        rows = sorted((d, float(v["4. close"])) for d, v in series.items())[-13:]
        div = 100 if cur in ("GBX", "GBp") else 1
        cur = "GBP" if cur in ("GBX", "GBp") else cur
        months = [round(v / div, 2) for _, v in rows]
        out[t] = {"ticker": t, "av": sym, "av_cur": cur if div == 1 else "GBX", "cur": cur, "date": rows[-1][0],
                  "price": months[-1], "months": months, "change_1y": round((months[-1] / months[0] - 1) * 100, 1)}
    log(f"Alpha Vantage: {sum('av_fail' not in r for r in out.values())} tickers updated with {used} requests")
    return out


def fx_rates(curs):
    """Euro rates (units of a currency per euro) from the ECB (free, daily)."""
    text = fetch("https://www.ecb.europa.eu/stats/eurofxref/eurofxref-daily.xml", UA_BOT)
    rates = {m.group(1): float(m.group(2)) for m in re.finditer(r"currency='([A-Z]{3})' rate='([0-9.]+)'", text)}
    rates["EUR"] = 1.0
    return {c: rates[c] for c in curs if c in rates}


def main():
    check = "--check" in sys.argv
    src = json.loads(SRC.read_text(encoding="utf-8"))
    companies = src["companies"]
    prev = json.loads(OUT.read_text(encoding="utf-8")) if OUT.exists() else {}
    prev_c = prev.get("companies") or {}

    try:
        wd = wikidata(companies)
    except Exception as ex:  # noqa: BLE001
        log(f"Wikidata failed: {ex}")
        wd = None
    tickers = sorted({c["ticker"] for c in companies.values() if c.get("ticker")})
    try:
        yq = yahoo(tickers)
    except Exception as ex:  # noqa: BLE001
        log(f"Yahoo failed: {ex}")
        yq = {}
    missing = [t for t in tickers if t not in yq]
    if missing and AV_KEY:
        prev_m = {c["market"]["ticker"]: c["market"] for c in prev_c.values() if c.get("market")}
        names = {c["ticker"]: c["name"] for c in companies.values() if c.get("ticker")}
        try:
            yq.update(alphavantage(missing, names, prev_m))
        except Exception as ex:  # noqa: BLE001
            log(f"Alpha Vantage failed: {ex}")
    elif missing:
        log("no ALPHAVANTAGE_API_KEY: market values only from Yahoo")
    # market value in euros (ECB rates): Yahoo's, else share price x number of shares
    shares = {c["ticker"]: c["shares_m"] * 1e6 for c in companies.values() if c.get("ticker") and c.get("shares_m")}
    try:
        fx = fx_rates({r["cur"] for r in yq.values() if r.get("cur")})
    except Exception as ex:  # noqa: BLE001
        log(f"ECB rates failed: {ex}")
        fx = {"EUR": 1.0}
    for t, r in yq.items():
        rate = fx.get(r.get("cur"))
        if not rate:
            continue
        if r.get("cap"):
            eur = r.pop("cap") / rate
            if r["cur"] == "GBP" and eur > 5e12:  # a London market value in pence
                eur /= 100
            r["cap_eur"] = round(eur)
        elif r.get("price") and t in shares:
            r["cap_eur"] = round(r["price"] * shares[t] / rate)
            r["cap_est"] = True
    yq = yq or None

    out_c = {}
    for cid, c in companies.items():
        row = dict(c)
        old = prev_c.get(cid) or {}
        # a source or a single company that failed today keeps the values of the previous run
        w = (wd or {}).get(cid) or {k: old[k] for k in ("employees", "revenue", "qid") if k in old}
        for k in ("employees", "revenue", "qid"):
            if w.get(k) and k not in c:  # a figure kept by hand in data/companies.json wins
                row[k] = w[k]
        if c.get("ticker"):
            m = (yq or {}).get(c["ticker"]) or old.get("market")
            if m:
                row["market"] = m
        out_c[cid] = row
    out = {"generated": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
           "sipri_source": src.get("sipri_source"), "companies": out_c}

    if check:
        for cid, r in out_c.items():
            m = r.get("market") or {}
            log(f"{cid:18} emp={r.get('employees')} rev={r.get('revenue')} cap_eur={m.get('cap_eur')} {m.get('cur')} "
                f"price={m.get('price')} 1y={m.get('change_1y')} {m.get('exchange')}")
        OUT.parent.mkdir(parents=True, exist_ok=True)
        OUT.write_text(json.dumps(out, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
        return
    # only rewrite when something other than the timestamp changed
    if prev and {k: v for k, v in prev.items() if k != "generated"} == {k: v for k, v in out.items() if k != "generated"}:
        log("no changes")
        return
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    log(f"wrote {OUT} ({OUT.stat().st_size // 1024} KB)")


if __name__ == "__main__":
    main()
