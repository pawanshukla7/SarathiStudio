#!/usr/bin/env python3
"""Collects every skill installed on this device into assets/www/skills/ for the APK.

Sources (in priority order for duplicate names):
  1. extension/plugin skills (youtube-automation, facebook-automation, 2d-video-editing-studio, ...)
  2. ~/.config/opencode/skills
  3. ~/.codex/skills
  4. ~/.antigem/egm/skills

Output:
  assets/www/skills/index.json  -> {count, cats, featured, skills:[{id,name,desc,cat,src,icon,size}]}
  assets/www/skills/b/<id>.md   -> full SKILL.md text per skill
"""
import glob
import json
import os
import re
import shutil

H = os.path.expanduser("~")
HOME = "/data/user/0/ai.antigem/files/home"
OUT = "/data/user/0/ai.antigem/files/home/projects/sarathi-studio-android/assets/www/skills"

SRC_LABEL = {
    "youtube-automation": "YouTube",
    "facebook-automation": "Facebook",
    "2d-video-editing-studio": "Video Studio",
    "clippolish": "ClipPolish",
    "rea": "REA",
    "browser_skill": "Browser",
    "android-dev": "Android Dev",
    "blender-forge": "Blender",
    "deepx-google-flow": "DeepX Flow",
}

CATEGORIES = [
    ("creator", "Creator & Social", "🎬"),
    ("security", "Security & RE", "🛡️"),
    ("code", "Dev & Code", "💻"),
    ("ai", "AI & Agents", "🧠"),
    ("docs", "Docs & Office", "📄"),
    ("design", "Design & Art", "🎨"),
    ("business", "Business & Growth", "📈"),
    ("data", "Data & Science", "📊"),
    ("other", "Other", "🧩"),
]

CAT_RULES = [
    ("creator", r"youtube|facebook|instagram|reel|shorts|thumbnail|\bseo\b|vox|stickman|cartoon|motion|subtitle|caption|voiceover|podcast|content|social|storyboard|animation|documentary|tiktok|threads|linkedin|explainer|video|clip|kinetic|doodle|faceless|b-roll"),
    ("security", r"security|pentest|hack|reverse|malware|exploit|\bctf\b|forensic|osint|vulnerab|frida|\bida\b|ghidra|radare|binary|\bapk\b|wifi|password|threat|attack|\bpwn\b|nmap|burp|bypass|root|edr|kernel|firmware|android reverse"),
    ("code", r"\bcode\b|react|python|java\b|kotlin|flutter|dart|typescript|javascript|node|rust|golang|\bsql\b|database|\bapi\b|backend|frontend|web\b|css|html|\bgit\b|devops|docker|kubernetes|test|debug|refactor|angular|vue\b|next\.?js|django|laravel|spring|cloud|aws|terraform|programming|software|architecture"),
    ("ai", r"\bagent|llm\b|prompt|\brag\b|\bmcp\b|automation|workflow|claude|gpt|ollama|embedding|memory|eval\b|research|search|fine-?tun|model"),
    ("docs", r"docx|word\b|\bpdf\b|excel|xlsx|sheet|slide|pptx|presentation|docs\b|document|report|notion|markdown|spreadsheet|email|mail|office"),
    ("design", r"design|\bart\b|canvas|\bui\b|\bux\b|brand|logo|figma|draw|illustrat|image|photo|poster|theme|typography|color|visual"),
    ("business", r"market|business|finance|invoice|pricing|sales|invest|trading|billing|shipping|carrier|customs|inventory|lead|outreach|campaign|marketing|growth|shop|product|logistic|startup|fundrais|pitch"),
    ("data", r"data|science|medical|health|\bbio|chem|statistic|analytic|chart|metric|scientific|paper|literature"),
]

ID_FIX = {
    "ClipPolish videos (screen recordings and studio videos)": "clippolish",
    "Browser automation in AntiGem's browser": "browser-skill",
    "Reverse engineering with REA": "rea-skill",
    "2D Video Editing Studio": "2d-video-editing-studio",
    "Cartesia Realistic Neural Voiceover": "cartesia-voiceover",
}

# Featured creator tools shown as shortcut cards in the Skills tab (id -> [emoji, starter prompt])
FEATURED = [
    ("youtube-seo", "📈", "YouTube SEO rules se mere video ka title, description, 5 hashtags aur 15-second hook script banao. Topic: "),
    ("youtube-creator-suite", "🎯", "YouTube Creator Suite use karke viral title + hook + community post + repurposed captions banao. Topic: "),
    ("youtube-thumbnail-design", "🖼", "Mere YouTube video ke liye high-CTR thumbnail ka art direction aur image prompt banao (zero fake UI). Topic: "),
    ("youtube-seo-audit", "🔍", "Mere channel ka YouTube SEO + thumbnail + audio loudness audit karo. Channel/topic: "),
    ("youtube-automation", "🎬", "YouTube Automation skill se topic research, competitor gap aur complete upload plan banao. Niche: "),
    ("facebook-automation", "📘", "Facebook Automation skill se mere profile ke liye Hinglish caption, 4-6 hashtags aur posting plan banao. Topic: "),
    ("facebook-seo", "🚀", "Facebook SEO se viral title, 3-6 hashtags aur thumbnail image prompt banao. Topic: "),
    ("clippolish", "✂️", "ClipPolish se screen recording / studio video polish karo aur motion graphics add karo. Video: "),
    ("2d-video-editing-studio", "🎞", "2D Video Editing Studio se is topic par 2D explainer video ka plan aur script banao. Topic: "),
    ("browser-skill", "🌐", "Browser automation se ye kaam karo: "),
    ("rea-skill", "🔬", "REA use karke is APK / app ka analysis karo: "),
    ("deepx-mcp", "✨", "DeepX Google Flow se is topic par images/videos generate karo. Topic: "),
    ("vox-documentary", "📰", "Vox-style documentary explainer ka script aur visual plan banao. Topic: "),
    ("stickman-storytelling", "🕺", "Stickman storytelling style me is topic ka short explainer video banao. Topic: "),
    ("suspense-noir-crime-thriller", "🕵️", "Suspense noir crime thriller style me is topic ka documentary plan banao. Topic: "),
    ("faceless-explainer", "🎥", "Is topic se faceless explainer video banao: "),
    ("cartesia-voiceover", "🎙", "Cartesia realistic neural voiceover se is script ka Hindi/English voiceover banao: "),
    ("hindi-2d-spy-documentary", "🇮🇳", "Hindi 2D spy documentary style me is topic ka script aur storyboard banao. Topic: "),
]


def parse_frontmatter(text):
    meta = {}
    if not text.startswith("---"):
        return meta, text
    end = text.find("\n---", 3)
    if end < 0:
        return meta, text
    block = text[3:end]
    body = text[end + 4:]
    lines = block.splitlines()
    i = 0
    while i < len(lines):
        mm = re.match(r"^([A-Za-z0-9_-]+):\s*(.*)$", lines[i])
        if mm:
            k = mm.group(1).lower()
            v = mm.group(2).strip()
            if v in (">", "|", ">-", "|-", ">+", "|+"):
                buf = []
                i += 1
                while i < len(lines) and (lines[i].startswith(" ") or lines[i].strip() == ""):
                    buf.append(lines[i].strip())
                    i += 1
                v = " ".join(x for x in buf if x)
                meta[k] = v
                continue
            while i + 1 < len(lines) and lines[i + 1].startswith("  "):
                i += 1
                v += " " + lines[i].strip()
            if len(v) >= 2 and v[0] == v[-1] and v[0] in "\"'":
                v = v[1:-1]
            meta[k] = v
        i += 1
    return meta, body


def slugify(s):
    s = s.lower()
    s = re.sub(r"[^a-z0-9]+", "-", s).strip("-")
    return s or "skill"


def scan_dir(root, source):
    out = []
    if not os.path.isdir(root):
        return out
    for dp, dns, fns in os.walk(root):
        dns[:] = sorted(d for d in dns if d not in ("node_modules", ".git", "__pycache__"))
        if "SKILL.md" in fns:
            out.append((os.path.join(dp, "SKILL.md"), source, os.path.basename(dp)))
            dns[:] = []
    return out


def collect():
    files = []
    ext_root = os.path.join(HOME, "extensions")
    # 1. extension flat .md files first (usually the newest generated copy), then SKILL.md folders
    for e in sorted(os.listdir(ext_root)):
        label = SRC_LABEL.get(e, e)
        sroot = os.path.join(ext_root, e, "skills")
        for p in sorted(glob.glob(os.path.join(sroot, "*.md"))):
            files.append((p, label, os.path.splitext(os.path.basename(p))[0]))
    for e in sorted(os.listdir(ext_root)):
        label = SRC_LABEL.get(e, e)
        files += scan_dir(os.path.join(ext_root, e, "skills"), label)
        root_skill = os.path.join(ext_root, e, "SKILL.md")
        if os.path.isfile(root_skill):
            files.append((root_skill, label, e))
    # 2. OpenCode, Codex, EGM
    files += scan_dir(os.path.join(HOME, ".config/opencode/skills"), "OpenCode")
    files += scan_dir(os.path.join(HOME, ".codex/skills"), "Codex")
    files += scan_dir(os.path.join(HOME, ".antigem/egm/skills"), "Antigem")
    return files


def classify(name, desc, source):
    text = (name + " " + desc).lower()
    if source in ("YouTube", "Facebook", "Video Studio", "ClipPolish", "DeepX Flow"):
        return "creator"
    for cid, _label, _icon in CATEGORIES:
        for rid, rx in CAT_RULES:
            if rid == cid and re.search(rx, text):
                return cid
    return "other"


def clean_desc(s):
    s = re.sub(r"!\[[^\]]*\]\([^)]*\)", "", s)
    s = re.sub(r"\[([^\]]+)\]\([^)]*\)", r"\1", s)
    s = re.sub(r"https?://\S+", "", s)
    s = re.sub(r"[#*`>|_]+", " ", s)
    s = re.sub(r"\s+", " ", s).strip()
    return s


def main():
    seen = {}
    for path, source, hint in collect():
        try:
            text = open(path, encoding="utf-8", errors="replace").read()
        except Exception:
            continue
        if not text.strip():
            continue
        meta, body = parse_frontmatter(text)
        name = (meta.get("name") or hint or "Skill").strip()
        key = name.lower()
        if key in seen:
            continue
        desc = clean_desc(meta.get("description", ""))
        if len(desc) < 12:
            for ln in body.splitlines():
                s = ln.strip()
                if s and not s.startswith(("#", "```", "|", "---", "<", ">")):
                    desc = clean_desc(s)
                    if len(desc) >= 12:
                        break
        if not desc:
            desc = name.replace("-", " ")
        if len(desc) > 260:
            desc = desc[:257].rstrip() + "…"
        seen[key] = {
            "name": name,
            "desc": desc,
            "src": source,
            "size": len(text),
            "text": text,
            "hint": hint,
        }

    used_ids = set()
    skills = []
    bodies = {}
    for key, s in seen.items():
        sid = ID_FIX.get(s["name"]) or slugify(s["name"])
        base = sid
        n = 2
        while sid in used_ids:
            sid = f"{base}-{n}"
            n += 1
        used_ids.add(sid)
        s["id"] = sid
        s["cat"] = classify(s["name"], s["desc"], s["src"])
        skills.append(s)
        bodies[sid] = s["text"]

    cat_counts = {}
    for s in skills:
        cat_counts[s["cat"]] = cat_counts.get(s["cat"], 0) + 1

    featured = []
    for fid, icon, prompt in FEATURED:
        if fid in used_ids:
            featured.append({"id": fid, "icon": icon, "prompt": prompt})

    order = {cid: i for i, (cid, _l, _i) in enumerate(CATEGORIES)}
    skills.sort(key=lambda s: (order.get(s["cat"], 99), s["name"].lower()))

    index = {
        "count": len(skills),
        "cats": [
            {"id": cid, "label": label, "icon": icon, "count": cat_counts.get(cid, 0)}
            for cid, label, icon in CATEGORIES
            if cat_counts.get(cid, 0) > 0
        ],
        "featured": featured,
        "skills": [
            {"id": s["id"], "name": s["name"], "desc": s["desc"], "cat": s["cat"], "src": s["src"], "size": s["size"]}
            for s in skills
        ],
    }

    if os.path.isdir(OUT):
        shutil.rmtree(OUT)
    os.makedirs(os.path.join(OUT, "b"), exist_ok=True)
    with open(os.path.join(OUT, "index.json"), "w", encoding="utf-8") as f:
        json.dump(index, f, ensure_ascii=False, separators=(",", ":"))
    for sid, text in bodies.items():
        with open(os.path.join(OUT, "b", sid + ".md"), "w", encoding="utf-8") as f:
            f.write(text)
    print("skills:", len(skills), "| categories:", len(index["cats"]), "| featured:", len(featured))
    print("featured ids:", ", ".join(x["id"] for x in featured))
    missing = [fid for fid, _i, _p in FEATURED if fid not in used_ids]
    if missing:
        print("featured missing:", missing)
    for c in index["cats"]:
        print(f"  {c['id']:9s} {c['count']:4d}  {c['label']}")

    # sanity: are there known creator-ish OpenCode skills we want in featured?
    for probe in ("youtube-transcript", "thumbnail", "subtitle", "youtube"):
        hits = [s["id"] for s in skills if probe in s["id"]][:12]
        if hits:
            print(probe, "->", ", ".join(hits))


if __name__ == "__main__":
    main()
