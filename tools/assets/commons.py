"""Find reference photographs on Wikimedia Commons (kept out of the repo; used only for comparison).

python tools/assets/commons.py list "search words" | get FILE_TITLE OUT.jpg [width]
"""
import json, sys, urllib.parse, urllib.request
UA = {"User-Agent": "creature-forge-reference/1.0 (local research script)"}

def api(**p):
    url = "https://commons.wikimedia.org/w/api.php?" + urllib.parse.urlencode({"format": "json", "action": "query", **p})
    return json.load(urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=30))

if sys.argv[1] == "list":
    r = api(generator="search", gsrsearch=sys.argv[2] + " filetype:bitmap", gsrnamespace=6, gsrlimit=30, prop="imageinfo", iiprop="size|extmetadata")
    for p in r.get("query", {}).get("pages", {}).values():
        i = p["imageinfo"][0]; m = i["extmetadata"]
        print(i["width"], i["height"], m.get("LicenseShortName", {}).get("value"), p["title"])
else:
    width = sys.argv[4] if len(sys.argv) > 4 else "1280"
    r = api(titles=sys.argv[2], prop="imageinfo", iiprop="url|extmetadata", iiurlwidth=width)
    i = next(iter(r["query"]["pages"].values()))["imageinfo"][0]
    open(sys.argv[3], "wb").write(urllib.request.urlopen(urllib.request.Request(i["thumburl"], headers=UA), timeout=60).read())
    m = i["extmetadata"]; print(sys.argv[3], m.get("LicenseShortName", {}).get("value"), "|", m.get("Artist", {}).get("value", "")[:120], "|", i["descriptionurl"])
