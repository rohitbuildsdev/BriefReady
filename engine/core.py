"""Evidence-first discovery. Uses only Python's standard library."""

import re
from hashlib import sha256

MAX_CHARS = 10000
ORIGINAL = "Original client request"
USER = "User clarification"
SUGGESTION = "System-generated suggestion"


def validate(text):
    if not isinstance(text, str) or not text.strip():
        raise ValueError("Enter a project request before analysing it.")
    if len(text) > MAX_CHARS:
        raise ValueError("Shorten your request to 10,000 characters.")
    return len(text) > 9000


def has(pattern, text):
    return re.search(pattern, text, re.I) is not None


def short(value, size=72):
    return (
        value
        if len(value) <= size
        else value[: size - 1].rsplit(" ", 1)[0].rstrip(".,:;") + "…"
    )


def key(*parts):
    return sha256("|".join(map(str, parts)).encode()).hexdigest()[:12]


def span(text, start, end):
    return {"start": start, "end": end, "quote": text[start:end]}


def check_evidence(text, findings):
    for f in findings:
        if f["kind"] == "Missing decision" and f["evidence"]:
            raise ValueError("Missing decisions cannot have quotations.")
        for e in f["evidence"]:
            if (
                not (0 <= e["start"] < e["end"] <= len(text))
                or text[e["start"] : e["end"]] != e["quote"]
            ):
                raise ValueError("Source evidence could not be verified.")


TYPES = [
    (
        "E-commerce",
        r"\b(e-?commerce|online stor(?:e|efront)|online shop|shopping cart|sell\w* .*online|checkout)\b",
    ),
    (
        "Booking or service platform",
        r"\b(booking|appointment|reservations?|book a slot)\b",
    ),
    ("Mobile application", r"\b(mobile app|android|ios|iphone|flutter)\b"),
    ("Web application / SaaS", r"\b(saas|web app(?:lication)?|dashboard|web portal)\b"),
    ("Website", r"\b(website|web site|landing page|portfolio site)\b"),
    (
        "General / other",
        r"\b(design|brochure|campaign|poster|prototype|illustration|branding)\b",
    ),
]
FIELDS = {
    "Design": r"\b(design|theme|branding|brand kit|layout|modern|clean|premium|minimal\w*|accessib\w*|responsive|colou?r|typography|style|wireframe)\b",
    "Technical": r"\b(react|vue|flutter|angular|python|wordpress|shopify|hosting|api[s]?|offline|integration|payment gateway|database|security|performance|seconds|encryption|stack|android|ios)\b",
    "Content": r"\b(content|copy|photos?|images?|texts?|assets?|branding|logos?|product descriptions?|photograph\w*)\b",
    "Delivery": r"\b(deadline|budget|deliver(?:y|ed)?|by (?:next|monday|tuesday|wednesday|thursday|friday|saturday|sunday|\d)|launch|weeks?|months?|days?|asap|quickly|rupees)\b|[₹$€£]",
    "Acceptance": r"\b(acceptance|definition of done|complete when|done when|success means|sign.?off|approved when|pass(?:es)? .*test|accepted (?:when|if)|ready when)\b",
    "Audience": r"\b(target(?:ing| audience)?|audience|aimed at|used by|designed for|for (?:our |local |college |busy |independent |university )?(?:students|parents|customers|clients|patients|teams|designers|staff|shoppers|runners|teachers|users|freelancers))\b",
    "Context": r"\b(we (?:run|own|are|operate)|our (?:company|studio|business|shop|brand|agency)|i (?:run|own)|for (?:my|our|a|an) \w+(?: \w+)? (?:brand|business|studio|store|clinic|bakery))\b",
    "Purpose": r"\b(so that|in order to|the (?:goal|aim|purpose)|help\w* (?:users|our|people|clients)|to (?:reduce|increase|improve|streamline|showcase))\b",
}
SUBJECTIVE = r"\b(modern|clean|premium|intuitive|beautiful|user[- ]friendly|sleek|fast|quickly|soon|asap|simple|professional)\b"
EXCLUDE = r"\b(no(?! later than) |without |exclude\w* |avoid |do(?:es)?n['’]t (?:want|need|include|require)|do not (?:want|need|include|require)|must not |should not |never include |not (?:needed|required|included|allowed)|out of scope|won['’]t (?:need|include))"
TENTATIVE = r"\b(maybe|might|may (?:add|include|need|want)|possibly|perhaps|if (?:there|time|budget|possible|we)|optional|nice.to.have|consider(?:ing)?|later phase)\b"
PREFERENCE = r"\b(prefer\w*|ideally|would like|would love|should use|ideally use)\b"
POSITIVE = {"Confirmed requirement", "Requested feature", "Preferred requirement"}

# Concept vocabulary: triggers, qualifiers that settle the slot, and adjacent values.
SLOTS = [
    (
        "payments",
        r"\b(?:online |digital )?payments?\b|\bpay online\b",
        "payment methods",
        r"\b(upi|cards?|paypal|wallets?|stripe|razorpay|bank transfer|cash only)\b",
        ("card payments only", "cards", "digital wallets"),
        85,
    ),
    (
        "booking",
        r"\b(?:bookings?|appointments?|reservations?)\b",
        "booking confirmation",
        r"\b(manual approval|manually confirm\w*|instant(?:ly)? confirm\w*|auto(?:matic(?:ally)?)?[- ]?confirm\w*|request.only|staff approval|approval by staff)\b",
        (
            "a request reviewed by staff",
            "one automatically confirmed time slot",
            "a choice of staff or time slots",
        ),
        82,
    ),
    (
        "search",
        r"\b(?:product |site )?search\b",
        "search coverage",
        r"\b(search by|search (?:titles?|names?|skus?|descriptions?)|by (?:name|title|sku))\b",
        ("exact title matches", "partial title matches", "descriptions"),
        70,
    ),
    (
        "notifications",
        r"\bnotifications?|reminders?\b",
        "notification channels",
        r"\b(sms|push notification|email reminder|whatsapp|in.app notification)\b",
        ("one in-app message", "email delivery", "scheduled reminders"),
        62,
    ),
    (
        "reports",
        r"\b(reports?|analytics)\b",
        "reporting detail",
        r"\b(daily summary|weekly summary|csv report|report by|report showing|reports? (?:of|for|on))\b",
        ("one summary view", "a selectable date range", "a downloadable report"),
        58,
    ),
]


def classify(s):
    if has(TENTATIVE, s):
        return "Tentative requirement"
    if has(EXCLUDE, s):
        return "Explicit exclusion"
    if has(PREFERENCE, s):
        return "Preferred requirement"
    if has(
        r"\b(must|required|exactly|shall|need(?:s)?|will (?:provide|supply)|only|must have)\b",
        s,
    ):
        return "Confirmed requirement"
    if has(
        r"\b(build|make|create|include|add|allow|enable|implement|support|want|develop|need|show|let|provide|display|send)\b",
        s,
    ):
        return "Requested feature"
    return "Client statement"


def segments(text):
    # Keep decimal numbers, URL dots, and coordinated lists together.
    sep = r"(?:[.!?](?=\s|$)|[;\r\n]+|\s+(?=without\s)|\s+with\s+(?=no\s)|,\s*(?=(?:no |maybe |but |we (?:also )?(?:need|want|prefer)))|,?\s+(?:but|however|although)\s+|,?\s+and\s+(?=(?:maybe|no\b|without|must\b|do not|we\b|i\b|prefer\b|perhaps|might|only if|should\b|exclude\b)))"
    start = 0
    for m in re.finditer(sep, text, re.I):
        end = m.start() + (1 if m.group(0)[:1] in ".!?" else 0)
        a, b = trim_bounds(text, start, end)
        if a < b:
            yield a, b
        start = m.end()
    a, b = trim_bounds(text, start, len(text))
    if a < b:
        yield a, b


def trim_bounds(text, a, b):
    while a < b and text[a].isspace():
        a += 1
    while b > a and text[b - 1].isspace():
        b -= 1
    return a, b


def make_finding(kind, text, evidence, fields=(), related=()):
    return {
        "id": key(kind, text, *[e["start"] for e in evidence]),
        "kind": kind,
        "text": text,
        "evidence": evidence,
        "fields": list(fields),
        "related": list(related),
        "source": SUGGESTION if not evidence else ORIGINAL,
    }


def analyse(text):
    warning = validate(text)
    findings = []
    for a, b in segments(text):
        s = text[a:b]
        kind = classify(s)
        fields = [f for f, p in FIELDS.items() if has(p, s)]
        findings.append(make_finding(kind, s, [span(text, a, b)], fields))
    originals = findings.copy()
    project_type = next(
        (
            name
            for name, pat in TYPES
            if any(
                has(pat, f["text"])
                and f["kind"] not in {"Explicit exclusion", "Tentative requirement"}
                for f in originals
            )
        ),
        "Uncertain",
    )
    focus = short(
        next(
            (f["text"].strip(".!?") for f in originals if f["kind"] in POSITIVE),
            originals[0]["text"].strip(".!?"),
        ),
        50,
    )
    decisions = []

    def decision(
        tag,
        subject,
        framing,
        why,
        priority,
        links,
        choices,
        kind=None,
        known="",
        dependency=None,
    ):
        if len(set(choices)) != 3 or not all(choices) or not links:
            return
        evidence = [e for f in links for e in f["evidence"]]
        related = [f["id"] for f in links]
        if kind:
            f = make_finding(
                kind,
                subject,
                [] if kind == "Missing decision" else evidence,
                related=related,
            )
            findings.append(f)
            related = [f["id"], *related]
        decisions.append(
            {
                "id": tag,
                "subject": subject,
                "focus": focus,
                "framing": framing,
                "impact": why,
                "priority": priority,
                "related": related,
                "evidence": evidence,
                "known": known,
                "unresolved": subject,
                "constraints": [
                    f["id"] for f in originals if f["kind"] == "Explicit exclusion"
                ],
                "alternatives": choices,
                "dependency": dependency,
            }
        )

    affirmative = [
        f for f in originals if f["kind"] in POSITIVE or f["kind"] == "Client statement"
    ]
    exclusions = [f for f in originals if f["kind"] == "Explicit exclusion"]
    affirmative_text = " ".join(f["text"] for f in affirmative)
    forbidden = " ".join(f["text"] for f in exclusions)
    # Incompatible operating assumptions deserve review even when an exception could reconcile them.
    offline = next(
        (
            f
            for f in affirmative
            if has(
                r"\b(offline.only|entirely offline|fully offline|always offline|without (?:an? )?internet)\b",
                f["text"],
            )
        ),
        None,
    )
    live = next(
        (
            f
            for f in affirmative
            if has(
                r"\b(live sync|real.time (?:sync|updates)|sync (?:in real time|instantly))\b",
                f["text"],
            )
        ),
        None,
    )
    if offline and live:
        decision(
            "connectivity",
            "offline operation and live synchronisation",
            "reconcile",
            "These constraints may need separate online and offline behaviours.",
            96,
            list({f["id"]: f for f in [offline, live]}.values()),
            [
                "Ask the client when live sync must be available",
                "Retain offline operation and queue changes for later sync",
                "Define separate offline and connected workflows",
            ],
            "Possible conflict",
        )
    # Only call a definite page-count conflict when the named set can be enumerated.
    numbers = {
        v: i
        for i, v in enumerate(
            (
                "zero",
                "one",
                "two",
                "three",
                "four",
                "five",
                "six",
                "seven",
                "eight",
                "nine",
                "ten",
            )
        )
    }
    count_pattern = r"\b(?:exactly|only|limited to|must have)\s+(\d+|one|two|three|four|five|six|seven|eight|nine|ten)\s+(?:pages?|screens?)\b"
    page_words = r"home|about(?: us)?|products?|contact(?: us)?|cart|checkout|services|pricing|gallery|portfolio|testimonials|blog|faq|dashboard|profile|settings"
    for f in affirmative:
        match = re.search(count_pattern, f["text"], re.I)
        if not match:
            continue
        value = match.group(1).lower()
        limit = int(value) if value.isdigit() else numbers[value]
        names = {}
        for other in affirmative:
            if other != f and not has(r"\b(pages?|screens?)\b", other["text"]):
                continue
            for n in re.finditer(r"\b(" + page_words + r")\b", other["text"], re.I):
                names.setdefault(n.group().title(), other)
        if len(names) > limit:
            tied = list({x["id"]: x for x in [f, *names.values()]}.values())
            decision(
                "page-count",
                f"{limit} pages and {len(names)} named destinations",
                "reconcile",
                "The page limit and the named destinations describe different scopes.",
                100,
                tied,
                [
                    f"Keep the {limit}-page limit and combine related destinations",
                    f"Keep {limit} pages and defer additional destinations",
                    f"Revise the limit to {len(names)} separate pages: "
                    + ", ".join(names),
                ],
                "Definite conflict",
            )
            break
    # Opposing statements with an identifiable shared feature.
    feature_terms = r"login|registration|accounts?|blog|checkout|cart|payments?|reminders?|bookings?|chat|search|analytics|notifications?|dark mode|newsletter|calendar|wishlist"
    for ex in exclusions:
        for term in re.findall(r"\b(" + feature_terms + r")\b", ex["text"], re.I):
            other = next(
                (
                    f
                    for f in affirmative
                    if f["kind"] in POSITIVE
                    and has(r"\b" + re.escape(term) + r"\b", f["text"])
                ),
                None,
            )
            if other:
                audiences = r"\b(admin(?:istrator)?s?|staff|customers?|guests?|patients?|students?|visitors?)\b"
                groups1 = {
                    v.lower().rstrip("s")
                    for v in re.findall(audiences, other["text"], re.I)
                }
                groups2 = {
                    v.lower().rstrip("s")
                    for v in re.findall(audiences, ex["text"], re.I)
                }
                if groups1 and groups2 and not groups1.intersection(groups2):
                    continue
                decision(
                    "conflict-" + term.lower(),
                    term.lower(),
                    "reconcile",
                    "The source both includes and excludes this feature.",
                    98,
                    [other, ex],
                    [
                        f"Apply the explicit exclusion to {term}",
                        f"Treat {term} as a future change requiring approval",
                        f"Revise the exclusion and include {term} in delivery",
                    ],
                    "Definite conflict",
                )
    for tag, trigger, label, settled, values, priority in SLOTS:
        anchor = next((f for f in affirmative if has(trigger, f["text"])), None)
        if not anchor or has(trigger, forbidden) or has(settled, affirmative_text):
            continue
        if any(
            has(re.escape(v), forbidden)
            for v in re.findall(
                r"\b(?:cards?|wallets?|email|slots?|downloads?|descriptions?|staff|title|report)\b",
                " ".join(values),
                re.I,
            )
        ):
            continue
        term = re.search(trigger, anchor["text"], re.I).group()
        subject = label + " for “" + term + "”"
        decision(
            tag,
            subject,
            "specify",
            "This determines what the implementation must support.",
            priority,
            [anchor],
            [
                f"Keep “{term}” open until the client specifies {label}",
                f"Support {values[0]}",
                f"Support {values[1]} and {values[2]}",
            ],
            "Missing decision",
            term,
        )
    for f in originals:
        if f["kind"] == "Tentative requirement":
            subject = short(
                re.sub(
                    r"^(?:(?:we |i )?(?:may|might|could|maybe|possibly|perhaps)\s+|(?:we are |we.re )?consider(?:ing)?\s+)*(?:add(?:ing)? |includ(?:e|ing) )?",
                    "",
                    f["text"].strip(".!?"),
                    flags=re.I,
                ),
                60,
            )
            subject = re.split(
                r"\s+(?:later|if (?:time|budget|the budget)|in a later phase)\b",
                subject,
                flags=re.I,
            )[0].strip() or short(f["text"], 45)
            decision(
                "tentative-" + f["id"],
                subject,
                "place",
                "Its conditional wording leaves the first-release scope open.",
                73,
                [f],
                [
                    f"Keep {subject} on the future shortlist",
                    f"Exclude {subject} from the first delivery",
                    f"Propose including {subject} in the first delivery",
                ],
            )
        if f["kind"] not in POSITIVE | {"Client statement"}:
            continue
        for m in re.finditer(SUBJECTIVE, f["text"], re.I):
            word = m.group().lower()
            timing = word in {"quickly", "asap", "soon"}
            if has(
                r"\b(means|defined as|specifically|by that|for example)\b", f["text"]
            ):
                continue
            if timing and has(
                r"\b(?:within \d|by (?:\d|next)|\d+ (?:days?|weeks?|months?))",
                affirmative_text,
            ):
                continue
            if not timing and has(
                r"\b(brand guidelines|design reference|brand guide|style guide|reference design)\b",
                affirmative_text,
            ):
                continue
            if any(d["id"] == ("timing" if timing else "design") for d in decisions):
                continue
            quote = span(
                text,
                f["evidence"][0]["start"] + m.start(),
                f["evidence"][0]["start"] + m.end(),
            )
            ambiguous = make_finding(
                "Unclear wording",
                m.group(),
                [quote],
                ["Delivery" if timing else "Design"],
                [f["id"]],
            )
            findings.append(ambiguous)
            subject = f"“{m.group()}”"
            if timing:
                opts = [
                    f"Keep {subject} as a preference with no committed date",
                    "Agree on one delivery date before scheduling",
                    "Agree on separate review and final delivery dates",
                ]
            else:
                opts = [
                    f"Use the client’s reference to define {subject}",
                    f"Review one sample direction for {subject}",
                    f"Compare two design directions before choosing {subject}",
                ]
            decision(
                "timing" if timing else "design",
                subject,
                "interpret",
                (
                    "The wording leaves room for different delivery expectations."
                    if timing
                    else "A shared visual reference makes this description actionable."
                ),
                81 if timing else 65,
                [ambiguous],
                opts,
            )
    if (
        not has(
            r"\b(pages?|screens?|features?|dashboard|cart|bookings?|payments?|sync|updates|search|reports?|login|register|track|export|upload|catalog|form|menu|gallery|checkout|notifications?)\b",
            affirmative_text,
        )
        and len(affirmative_text) < 320
    ):
        decision(
            "scope",
            "first deliverable",
            "scope",
            "The request does not identify a concrete first deliverable.",
            89,
            [originals[0]],
            [
                f"Ask the client to define the scope of “{focus}”",
                "Start with one core user journey",
                "Plan a first release around several agreed user journeys",
            ],
            "Missing decision",
        )
    asset = next((f for f in affirmative if "Content" in f["fields"]), None)
    if asset and not has(
        r"\b(we|i|client|team|designer|company|owner|agency|you|staff|studio|builder|brand|business)\b.{0,28}\b(provid\w*|suppl\w*|writ\w*|creat\w*|send\w*|own\w*|prepar\w*)\b|\b(provided|supplied|written) by\b",
        asset["text"],
    ):
        term = re.search(FIELDS["Content"], asset["text"], re.I).group()
        decision(
            "assets",
            "ownership of " + term,
            "specify",
            "The asset handoff affects what the builder can deliver.",
            61,
            [asset],
            [
                f"Ask the client to supply the {term}",
                f"Have the builder prepare the {term}",
                f"Split the {term} handoff between client and builder",
            ],
            "Missing decision",
        )
    budget = next(
        (
            f
            for f in affirmative
            if has(
                r"\b(cheap|affordable|low.cost|tight budget|low budget|small budget)\b",
                f["text"],
            )
        ),
        None,
    )
    if budget and not has(
        r"[$₹£€]\s*\d|\d[\d,]*\s*(rupees|dollars|euros)|zero budget|no budget",
        affirmative_text,
    ):
        term = re.search(
            r"\b(cheap|affordable|low.cost|tight budget|low budget|small budget)\b",
            budget["text"],
            re.I,
        ).group()
        decision(
            "budget",
            f"the {term} constraint",
            "specify",
            "No spending limit or cost responsibility has been stated.",
            82,
            [budget],
            [
                f"Keep “{term}” as an unpriced preference",
                "Use only tools with no running cost",
                "Agree separate setup and recurring spending limits",
            ],
            "Unclear wording",
        )
    if not any("Acceptance" in f["fields"] for f in affirmative):
        decision(
            "acceptance",
            "approval for the first delivery",
            "agree",
            "The source leaves the completion check open.",
            47,
            [originals[0]],
            [
                f"Review delivery against “{focus}” with the client",
                "Use a walkthrough of the agreed core workflow",
                "Have the client review an itemised deliverables checklist",
            ],
            "Missing decision",
        )
    if (
        not any("Audience" in f["fields"] for f in affirmative)
        and len(affirmative_text) < 200
    ):
        decision(
            "audience",
            "primary audience",
            "identify",
            "The request leaves the intended users unspecified.",
            55,
            [originals[0]],
            [
                f"Ask the client who will use “{focus}”",
                "Design first for one primary user group",
                "Define separate needs for multiple user groups",
            ],
            "Missing decision",
        )
    merged = {}
    for d in decisions:
        identity = (
            d["framing"],
            re.sub(r"[^\w]+", " ", d["subject"].casefold()).strip(),
        )
        if identity not in merged:
            merged[identity] = d
        else:
            existing = merged[identity]
            existing["related"] = list(
                dict.fromkeys(existing["related"] + d["related"])
            )
            spans = {
                (e["start"], e["end"]): e for e in existing["evidence"] + d["evidence"]
            }
            existing["evidence"] = list(spans.values())
    decisions = list(merged.values())
    check_evidence(text, findings)
    return {
        "original": text,
        "projectType": project_type,
        "focus": focus,
        "warning": warning,
        "findings": findings,
        "decisions": sorted(decisions, key=lambda d: -d["priority"]),
    }


# Sentence frames operate on decision records, never on a project-type questionnaire.
def question(d, project_type):
    subject = d["subject"]
    context = d["focus"]
    frame = d["framing"]
    verbs = {
        "reconcile": "How should we reconcile",
        "specify": "What should we specify for",
        "place": "Where should we place",
        "scope": "How should we define the",
        "agree": "How will you handle",
        "identify": "How would you define the",
        "interpret": "What should",
        "handoff": "How should we coordinate",
    }
    if frame == "interpret":
        title = f"{verbs[frame]} {subject} mean for this project?"
    elif frame == "place":
        title = f"Should {subject} be part of the first release?"
    elif frame == "specify" and " for “" in subject:
        topic, term = subject.split(" for “", 1)
        title = (
            f"Which {topic} should “{term} support?"
            if d["id"] in {"payments", "notifications"}
            else f"How should {topic} work for “{term}?"
        )
    elif frame in {"scope", "identify", "agree"}:
        target = short(context, 38)
        if frame == "agree":
            title = f"What would count as completion for “{target}”?"
        else:
            title = f"{verbs[frame]} {subject} for “{target}”?"
    else:
        title = f"{verbs[frame]} {subject}?"
    options = []
    for role, label in zip(("anchored", "narrow", "broad"), d["alternatives"]):
        leave_open = role == "anchored" and (
            label.startswith(
                (
                    "Keep “",
                    "Ask the client who",
                    "Ask the client to define",
                    "Ask the client when",
                )
            )
            or d["id"] == "timing"
            or d["id"].startswith("tentative-")
        )
        options.append(
            {"id": role, "label": label, "open": leave_open, "custom": False}
        )
    options.append(
        {
            "id": "other",
            "label": "Other / not decided yet",
            "open": True,
            "custom": True,
        }
    )
    return {
        "id": d["id"],
        "subject": subject,
        "title": title,
        "reason": d["impact"],
        "options": options,
        "related": d["related"],
        "evidence": d["evidence"],
        "priority": d["priority"],
        "dependency": d["dependency"],
        "projectType": project_type,
    }


def resolve(model, supplied):
    if not isinstance(supplied, dict):
        raise ValueError("Invalid answer collection.")
    questions = []
    active = {}
    decisions = list(model["decisions"])
    covered = {}
    # Link a later gap to an explicit custom statement, using only narrow, domain-specific signals.
    cross_rules = {
        "timing": r"\b(?:deliver|launch|finish|due|deadline)\b.{0,30}\b(?:within \d+ (?:days?|weeks?)|by \w+ \d+)",
        "payments": r"\b(?:accept|support|pay with)\b.{0,14}\b(?:upi|cards?|paypal|wallets?)\b",
        "assets": r"\b(?:client|we|studio|designer|builder)\b.{0,16}\b(?:suppl(?:y|ies)|provide[sd]?)\b.{0,14}\b(?:images?|photos?|copy|content|logos?)\b",
        "acceptance": r"\b(?:complete|done|accepted) when\b",
    }
    for d in decisions:
        linked = None
        if d["id"] not in supplied and d["id"] in cross_rules:
            linked = next(
                (
                    (qid, a)
                    for qid, a in active.items()
                    if a["choice"] == "other"
                    and a["resolved"]
                    and a["custom"].strip()
                    and has(cross_rules[d["id"]], a["custom"])
                ),
                None,
            )
        if linked:
            qid, a = linked
            covered[d["id"]] = {
                "via": qid,
                "subject": d["subject"],
                "value": a["custom"],
                "approved": a["approved"],
                "related": d["related"],
                "source": USER,
            }
            continue
        q = question(d, model["projectType"])
        answer = supplied.get(q["id"])
        q["status"] = "Unanswered"
        if answer is not None:
            if not isinstance(answer, dict):
                raise ValueError("Invalid answer format.")
            opt = next(
                (o for o in q["options"] if o["id"] == answer.get("choice")), None
            )
            if opt is None:
                raise ValueError("Choose one of the four available options.")
            custom = answer.get("custom", "")
            if not isinstance(custom, str) or len(custom) > 2000:
                raise ValueError("Custom details must be at most 2,000 characters.")
            if not opt["custom"]:
                custom = ""
            if not isinstance(answer.get("approved", False), bool):
                raise ValueError("Invalid approval status.")
            explicitly_open = bool(
                re.fullmatch(
                    r"\s*(?:(?:still |currently )?(?:undecided|unknown|tbd|not (?:yet )?(?:decided|sure|confirmed)|to be (?:decided|confirmed)|ask (?:the )?client)(?: yet)?)[.!?\s]*",
                    custom,
                    flags=re.I,
                )
            )
            resolved = not opt["open"] or bool(custom.strip() and not explicitly_open)
            record = {
                "choice": opt["id"],
                "custom": custom,
                "approved": bool(resolved and answer.get("approved")),
                "resolved": resolved,
                "source": USER,
                "value": custom.strip() or opt["label"],
            }
            active[q["id"]] = record
            q["status"] = "Clarified" if resolved else "Still open"
            # Ask for an owner only when the selected expanded handoff introduces
            # a shared responsibility. The dependent answer disappears on reversal.
            if d["id"] == "assets" and opt["id"] == "broad":
                subject = d["subject"].removeprefix("ownership of ")
                child = {
                    **d,
                    "id": "assets-handoff",
                    "subject": "the shared " + subject + " handoff",
                    "framing": "handoff",
                    "dependency": "assets",
                    "impact": "You chose shared ownership. Agreeing on the review sequence prevents duplicate work.",
                    "alternatives": [
                        f"Client drafts the {subject}; builder prepares the final version",
                        f"Builder drafts the {subject}; client reviews once",
                        f"Divide the {subject} into assigned items with joint approval",
                    ],
                    "priority": d["priority"] - 1,
                }
                decisions.append(child)
        questions.append(q)
    return questions, active, covered


def unique(items):
    return list(dict.fromkeys(items))


def list_text(items, empty):
    return "\n".join("• " + v for v in unique(items)) or empty


def section(id, title, body, source="Derived from source"):
    return {"id": id, "title": title, "body": body, "source": source}


def write_brief(model, qs, answers, covered):
    fs = model["findings"]
    src = [
        f
        for f in fs
        if f["kind"]
        in POSITIVE
        | {"Client statement", "Explicit exclusion", "Tentative requirement"}
    ]
    pos = [f for f in src if f["kind"] in POSITIVE]
    excluded = [f["text"] for f in src if f["kind"] == "Explicit exclusion"]
    tentative = [f["text"] for f in src if f["kind"] == "Tentative requirement"]

    def field(name):
        return [
            f["text"]
            for f in src
            if name in f["fields"]
            and f["kind"] not in {"Tentative requirement", "Explicit exclusion"}
        ]

    def answerline(q):
        a = answers[q["id"]]
        status = (
            "Client confirmed"
            if a["approved"]
            else ("Awaiting client confirmation" if a["resolved"] else "Still open")
        )
        return f'{q["title"]}\n  {a["value"]} [{status}]'

    clarifications = [answerline(q) for q in qs if q["id"] in answers]
    clarifications += [
        c["subject"]
        + " · clarified in another answer: "
        + c["value"]
        + (
            " [Client confirmed]"
            if c["approved"]
            else " [Awaiting client confirmation]"
        )
        for c in covered.values()
    ]
    open_q = [q["title"] for q in qs if q["status"] != "Clarified"]
    facts = [f'{f["kind"]} · “{f["text"]}”' for f in pos]
    focus_source = next(
        (
            f["text"]
            for f in pos
            if has(r"\b(build|create|develop|make|design)\b", f["text"])
        ),
        model["focus"],
    )
    focus_line = (
        re.split(r"\s+with\s+|\s+including\s+", focus_source, 1, flags=re.I)[0]
        .strip()
        .rstrip(".!?")
    )
    overview = ["Project type: " + model["projectType"], "Request focus: " + focus_line]
    named = re.search(
        r"\b(?:called|named|project name\s*:)\s*[“\x22]?([A-Z][\w-]*(?: [A-Z][\w-]*){0,3})",
        model["original"],
    )
    if named:
        overview.insert(0, "Project name: " + named.group(1))
    for title, k in [
        ("Business context", "Context"),
        ("Objective", "Purpose"),
        ("Audience", "Audience"),
    ]:
        values = field(k)
        if k == "Audience":
            extracted = []
            for value in values:
                audience = re.search(
                    r"\b(?:for|used by|aimed at|designed for|audience (?:is|includes)|targeting)\s+(.+?)(?=\s+(?:with|who|that|to |so |and (?:it|we|the))|[.;!?]|$)",
                    value,
                    re.I,
                )
                extracted.append(audience.group(1).strip() if audience else value)
            values = extracted
        if k == "Purpose" and not values:
            objective = re.fullmatch(
                r"(?:[Pp]lease )?(?:[Bb]uild|[Mm]ake|[Cc]reate|[Dd]evelop|[Dd]esign)\s+.+",
                focus_line,
            )
            if objective:
                values = [objective.group() + "."]
        overview.append(
            title + ": " + (" ".join(unique(values)) or "Unspecified in the request.")
        )

    def deliverables(f):
        text = f["text"].strip().rstrip(".!?")
        # A coordinated list following a scope verb can be itemised without inferring features.
        match = re.search(
            r"(?:^|\b)(?:must (?:include|have|support)|include|implement|add|with|including)\s+(.+)",
            text,
            re.I,
        )
        if match and not re.search(
            r"\b(?:exactly|only|unless|without|except|provided|if|either|or)\b",
            match.group(1),
            re.I,
        ):
            parts = [
                v.strip()
                for v in re.split(r",\s*(?:and\s+)?|\s+and\s+", match.group(1))
                if v.strip()
            ]
            if 1 < len(parts) <= 12 and all(len(x) < 75 for x in parts):
                return parts
        return [text]

    checklist = []
    for f in pos:
        if (
            not f["fields"]
            or f["kind"] == "Requested feature"
            or has(
                r"\b(build|create|deliver|pages?|screens?|features?|support|include|implement|provide|supply|search|form|cart|list|export|must have)\b",
                f["text"],
            )
        ):
            checklist.extend(f'☐ {item} [{f["kind"]}]' for item in deliverables(f))
    checklist += [
        f'☐ {answers[q["id"]]["value"]} [User clarification · '
        + (
            "client confirmed]"
            if answers[q["id"]]["approved"]
            else "awaiting confirmation]"
        )
        for q in qs
        if q["status"] == "Clarified"
        and q["id"]
        in {
            "scope",
            "payments",
            "booking",
            "search",
            "reports",
            "notifications",
            "page-count",
        }
    ]
    checklist += ["Future / tentative: " + s for s in tentative] + [
        "Excluded: " + s for s in excluded
    ]
    unresolved = []
    for f in fs:
        if f["kind"] not in {
            "Unclear wording",
            "Missing decision",
            "Definite conflict",
            "Possible conflict",
        }:
            continue
        linked = [q for q in qs if f["id"] in q["related"]]
        label = (
            "Clarified by user"
            if (linked and all(q["status"] == "Clarified" for q in linked))
            or any(f["id"] in c["related"] for c in covered.values())
            else "Open"
        )
        unresolved.append(f'{f["kind"]} · {f["text"]} [{label}]')
    functionals = [
        f'{f["text"]} [{f["kind"]}]'
        for f in pos
        if not f["fields"]
        or has(
            r"\b(pages?|screens?|features?|site|app|allow|include|workflow|checkout|cart|search|booking|register|export|display|send)\b",
            f["text"],
        )
    ]
    sections = [
        section("overview", "Project overview", "\n".join(overview)),
        section("original", "Original client request", model["original"], ORIGINAL),
        section(
            "requirements",
            "Original requirements",
            list_text(
                facts + ["Explicit exclusion · “" + s + "”" for s in excluded],
                "No explicit requirement identified.",
            ),
            ORIGINAL,
        ),
        section(
            "clarifications",
            "User-provided clarifications",
            list_text(clarifications, "No clarification recorded."),
            USER,
        ),
        section(
            "functional",
            "Functional requirements",
            list_text(functionals, "Functional behaviour is unspecified."),
        ),
        section(
            "design",
            "Design and UX",
            list_text(
                field("Design")
                + [
                    "Unclear wording: “" + f["text"] + "”"
                    for f in fs
                    if f["kind"] == "Unclear wording" and "Design" in f["fields"]
                ],
                "No design direction specified.",
            ),
        ),
        section(
            "technical",
            "Technical requirements",
            list_text(field("Technical"), "No technology or integration specified."),
        ),
        section(
            "content",
            "Content and asset responsibilities",
            list_text(field("Content"), "Content and asset owners are unspecified."),
        ),
        section(
            "deliverables",
            "Scope and deliverables",
            "\n".join(unique(checklist)) or "Deliverables still need definition.",
        ),
        section(
            "constraints",
            "Constraints and dependencies",
            list_text(
                field("Delivery") + excluded,
                "No explicit budget, date or external dependency identified.",
            ),
        ),
        section(
            "acceptance",
            "Acceptance and completion",
            list_text(
                field("Acceptance"),
                "The original request leaves the definition of done open.",
            ),
        ),
        section(
            "open",
            "Remaining open questions",
            list_text(open_q, "All presented decisions have a clarification.")
            + ("\n\nDecision register\n" + "\n".join(unresolved) if unresolved else ""),
        ),
        section(
            "considerations",
            "Implementation considerations",
            list_text(
                (
                    [
                        "Review the open decisions and unapproved clarifications with the client before committing to scope."
                    ]
                    if open_q or any(not a["approved"] for a in answers.values())
                    else [
                        "Keep the original request with the agreed deliverables for reference."
                    ]
                ),
                "",
            ),
            SUGGESTION,
        ),
    ]
    # Carry clarification provenance into the section it actually refines.
    locations = {
        "scope": "functional",
        "payments": "functional",
        "search": "functional",
        "booking": "functional",
        "notifications": "functional",
        "reports": "functional",
        "page-count": "functional",
        "design": "design",
        "assets": "content",
        "assets-handoff": "content",
        "timing": "constraints",
        "budget": "constraints",
        "connectivity": "technical",
        "acceptance": "acceptance",
        "audience": "overview",
    }
    sections_by_id = {s["id"]: s for s in sections}
    for q in qs:
        a = answers.get(q["id"])
        if not a or not a["resolved"] or q["id"] not in locations:
            continue
        dest = sections_by_id[locations[q["id"]]]
        dest["body"] += (
            "\n\nUser clarification · "
            + ("Client confirmed" if a["approved"] else "Awaiting client confirmation")
            + "\n"
            + a["value"]
        )
        dest["source"] = "Original source and user clarification"
    return sections


def make_prompt(sections):
    lookup = {s["id"]: s for s in sections}
    order = [
        "overview",
        "requirements",
        "functional",
        "design",
        "technical",
        "content",
        "deliverables",
        "constraints",
        "acceptance",
        "clarifications",
        "open",
        "considerations",
    ]
    intro = "Implement the project described below from the agreed scope. Preserve exclusions and conditional items. Verify unapproved clarifications with the client, and leave unresolved choices open."
    return (
        intro
        + "\n\n"
        + "\n\n".join(lookup[k]["title"] + "\n" + lookup[k]["body"] for k in order)
    )


def run(text, answers=None, generate=False):
    model = analyse(text)
    qs, active, covered = resolve(model, {} if answers is None else answers)
    sections = write_brief(model, qs, active, covered) if generate else []
    if generate:
        sections.append(
            section(
                "prompt",
                "Final execution prompt",
                make_prompt(sections),
                "Generated synthesis",
            )
        )
    return {
        **model,
        "questions": qs,
        "answers": active,
        "covered": covered,
        "sections": sections,
    }


# Round 2 proposal workflow. Reuse the established extractor, but do not
# require questionnaire answers or synthesize an execution prompt.
def proposal_run(text):
    model = analyse(text)
    findings = model["findings"]
    decisions = model["decisions"]
    original = [f for f in findings if not f["related"] and f["evidence"]]
    rows = []
    conflict_ids = {i for f in findings if f["kind"] in {"Definite conflict", "Possible conflict"} for i in f["related"]}
    questions = []
    risks = []

    def add(kind, label, evidence, reason, question_text="", priority=50, related=(), source_kind=""):
        item = make_finding(kind, label, evidence, related=related)
        item.update(reason=reason, question=question_text, priority=priority, sourceKind=source_kind)
        if not any(r["kind"] == kind and r["text"].casefold() == label.casefold() and r["evidence"] == evidence for r in rows):
            rows.append(item)
        return item

    for f in original:
        kind = f["kind"]
        if kind == "Tentative requirement":
            continue  # represented by its linked decision below
        if f["id"] in conflict_ids:
            continue  # contradictory statements are not presented as agreed scope
        if not re.search(r"[A-Za-z]{2,}", f["text"]):
            continue
        if kind == "Client statement" and not f["fields"]:
            add("Unclear", f["text"], f["evidence"], "The statement does not identify a reliable requirement or decision.", "What project requirement does this statement describe?", 65, source_kind=kind)
            continue
        # Separate explicit wording from unquantified descriptors. Keep the
        # exact quotation as evidence, rather than fabricating a new quote.
        label = f["text"]
        if kind != "Explicit exclusion":
            label = re.sub(SUBJECTIVE, "", label, flags=re.I)
            label = re.sub(r"\s+([,.!?])", r"\1", label)
            label = re.sub(r"\s{2,}", " ", label).strip(" ,")
            label = re.sub(r",\s*,", ",", label)
            label = re.sub(r"\ba\s*,?\s+(?=app|online|e-commerce)", "an ", label, flags=re.I)
            label = re.sub(r"\ban\s*,?\s+(?=website)", "a ", label, flags=re.I)
        incomplete = bool(re.search(r"\b(?:should be|must be|needs to be|make it|be|is|are|look|feel|a|an|the)[.!?]*$", label, re.I))
        if re.search(r"[A-Za-z]{2,}", label) and not incomplete:
            add("Confirmed", label, f["evidence"], "Explicit source statement; preferences remain preferences and exclusions remain exclusions.", source_kind=kind)
        # Capture every vague term, not only the first one for each slot.
        if kind != "Explicit exclusion":
            for match in re.finditer(SUBJECTIVE, f["text"], re.I):
                word = match.group()
                timing = word.casefold() in {"quickly", "soon", "asap"}
                if re.search(r"\b(means|defined as|specifically)\b", f["text"], re.I):
                    continue
                e = span(text, f["evidence"][0]["start"] + match.start(), f["evidence"][0]["start"] + match.end())
                add("Unclear", word, [e], "The expression lacks a measurable definition.", f'What {"delivery date" if timing else "specific criteria or reference"} should “{word}” mean for this project?', 81 if timing else 65, [f["id"]], "Vague wording")

    lookup = {f["id"]: f for f in findings}
    for d in decisions:
        linked = [lookup[i] for i in d["related"] if i in lookup]
        if d["id"] in {"timing", "design"} and any(f["kind"] == "Unclear wording" for f in linked):
            continue  # already represented by exact individual terms
        missing = any(f["kind"] == "Missing decision" for f in linked)
        q = question(d, model["projectType"])
        add("Missing" if missing else "Unclear", q["title"] if missing else d["subject"], [] if missing else d["evidence"], d["impact"], q["title"], d["priority"], d["related"], "Open decision")

    # Context-aware gaps for typical digital builds. Do not prescribe values.
    combined = " ".join(f["text"] for f in original if f["kind"] not in {"Explicit exclusion", "Tentative requirement"})
    if model["projectType"] in {"Website", "E-commerce", "Booking or service platform", "Mobile application", "Web application / SaaS"}:
        gaps = [
            ("audience", r"\b(audience|target users|for (?:our |college )?(?:students|customers|clients|staff|users|teams|patients|shoppers))\b", "Who are the intended users?", "Audience affects the scope and usability.", 55),
            ("assets", r"\b(provid\w*|suppl\w*|writ\w*|creat\w*)\b.{0,40}\b(content|copy|photos?|images?|assets?)\b|\b(content|copy|photos?|images?|assets?)\b.{0,40}\b(provided|supplied|written)\b", "Who will supply the content and assets?", "Unassigned content ownership can delay delivery.", 61),
            ("timing", r"\b(deadline|delivery date|due|within|by next|by \d|\d+ (?:days?|weeks?|months?)|quickly|asap|soon)\b", "What delivery date should be agreed?", "No delivery date is specified.", 78),
            ("budget", r"\b(budget|cost|affordable|cheap|free|rupees)\b|[₹$€£]", "What budget or spending limit should be agreed?", "Budget can change feasible scope.", 52),
        ]
        for tag, pattern, title, why, priority in gaps:
            if not has(pattern, combined) and not any(d["id"] == tag for d in decisions):
                add("Missing", title, [], why, title, priority)
    if not rows:
        add("Missing", "What project or deliverable is being requested?", [], "Insufficient context for reliable extraction.", "What project or deliverable is being requested?", 90)
    for f in rows:
        if f["kind"] != "Confirmed":
            if not f["question"]:
                f["question"] = "What should be clarified about " + f["text"] + "?"
            questions.append({"id": f["id"], "subject": f["text"], "title": f["question"], "reason": f["reason"], "priority": f["priority"], "related": [f["id"]], "evidence": f["evidence"], "dependency": None, "projectType": model["projectType"], "status": "Open", "options": []})
            risks.append(f)
    questions.sort(key=lambda q: -q["priority"])
    risks.sort(key=lambda f: -f["priority"])
    for f in rows:
        if f["kind"] in {"Confirmed", "Unclear"} and not f["evidence"]:
            raise ValueError("Source-linked classification needs evidence.")
        if f["kind"] == "Missing" and f["evidence"]:
            raise ValueError("Missing decisions cannot have evidence.")
    check_evidence(text, rows)
    def show(f):
        evidence = "\n".join(f'  Source: “{e["quote"]}” [characters {e["start"]}–{e["end"]}]' for e in f["evidence"])
        return "• " + (("[Stated preference] " if f["sourceKind"] == "Preferred requirement" else "[Explicit exclusion] " if f["sourceKind"] == "Explicit exclusion" else "") if f["kind"] == "Confirmed" else "") + f["text"] + ("\n" + evidence if evidence else "") + ("\n  " + f["reason"] if f["kind"] != "Confirmed" else "")
    def group(kind):
        return "\n\n".join(show(f) for f in rows if f["kind"] == kind) or "No items identified by the rules. Review the source manually."
    confirmed = [f for f in rows if f["kind"] == "Confirmed"]
    explicit = [f for f in confirmed if f["sourceKind"] in POSITIVE and f["sourceKind"] != "Preferred requirement"]
    checklist = ["☐ [Source-linked candidate] " + f["text"] for f in explicit]
    checklist += ["☐ [Suggested — confirm] " + f["question"] for f in risks if f["priority"] >= 70]
    sections = [
        section("overview", "Draft project summary", "Project type (rule-based suggestion): " + model["projectType"] + "\n\n" + ("\n".join("• " + f["text"] for f in confirmed[:5]) or "The request does not establish a reliable scope.") + "\n\nDraft only — unresolved decisions require client review.", "Draft · human review required"),
        section("requirements", "Confirmed requirements", group("Confirmed")),
        section("unclear", "Unclear wording", group("Unclear")),
        section("missing", "Missing decisions", group("Missing"), SUGGESTION),
        section("risks", "Scope-risk flags", "\n".join(f'• {f["text"]}: {f["reason"]}' for f in risks) or "No rule-based flags identified; not a guarantee of complete scope.", SUGGESTION),
        section("deliverables", "Deliverables checklist", "\n".join(checklist) or "☐ [Suggested — confirm] Agree the deliverables with the client.", "Source-linked candidates and suggestions"),
        section("questions", "Client clarification questions", "\n".join(f'[{"High" if q["priority"] >= 75 else "Medium" if q["priority"] >= 55 else "Low"} priority] {q["title"]}' for q in questions) or "No questions identified; review the source manually.", SUGGESTION),
        section("original", "Original request", text, ORIGINAL),
    ]
    return {**model, "findings": rows, "questions": questions, "answers": {}, "covered": {}, "sections": sections}
