import pytest
from engine.core import run, validate, check_evidence


def byid(m, key):
    return next(q for q in m["questions"] if q["id"] == key)


@pytest.mark.parametrize(
    "n,warn", [(1, False), (9000, False), (9001, True), (10000, True)]
)
def test_unicode_boundaries(n, warn):
    assert validate("🧭" * n) == warn


@pytest.mark.parametrize("text", ["", " \t\r\n", "🙂" * 10001])
def test_reject_invalid(text):
    with pytest.raises(ValueError):
        run(text)


def test_quotes_and_missing_decisions():
    text = "  🧵 We run a shop.\r\nBuild a premium online store. Maybe add a wishlist later.  "
    m = run(text, generate=True)
    assert m["original"] == text
    assert next(s["body"] for s in m["sections"] if s["id"] == "original") == text
    for f in m["findings"]:
        if f["kind"] == "Missing decision":
            assert not f["evidence"]
        for e in f["evidence"]:
            assert text[e["start"] : e["end"]] == e["quote"]
    assert any(
        f["kind"] == "Unclear wording" and f["evidence"][0]["quote"] == "premium"
        for f in m["findings"]
    )
    f = m["findings"][0]
    f["evidence"][0]["quote"] = "altered"
    with pytest.raises(ValueError):
        check_evidence(text, [f])


def test_modality_sources():
    m = run(
        "We run a studio. Build a website for students. It must have product search. We prefer React. No login is needed. Maybe add a blog later.",
        generate=True,
    )
    expected = [
        "Client statement",
        "Requested feature",
        "Confirmed requirement",
        "Preferred requirement",
        "Explicit exclusion",
        "Tentative requirement",
    ]
    assert [f["kind"] for f in m["findings"][:6]] == expected
    assert "login" not in " ".join(q["title"].lower() for q in m["questions"])
    assert "audience" not in {q["id"] for q in m["questions"]}
    assert "React" in next(s["body"] for s in m["sections"] if s["id"] == "technical")
    assert "Maybe add a blog" not in next(
        s["body"] for s in m["sections"] if s["id"] == "requirements"
    )


def test_page_conflict_quotes():
    t = "It must have exactly 4 pages: Home, About, Products and Contact. We also need a Cart page and a Checkout page."
    m = run(t)
    conflict = next(f for f in m["findings"] if f["kind"] == "Definite conflict")
    assert len(conflict["evidence"]) == 2
    assert m["questions"][0]["id"] == "page-count"
    assert "6 separate pages" in byid(m, "page-count")["options"][2]["label"]


@pytest.mark.parametrize(
    "text,kind",
    [
        ("Build a website. Include login. No login is needed.", "Definite conflict"),
        (
            "Build an app. It must work fully offline. It must show real-time updates.",
            "Possible conflict",
        ),
    ],
)
def test_conflict_types(text, kind):
    assert kind in {f["kind"] for f in run(text)["findings"]}


@pytest.mark.parametrize(
    "text,kind",
    [
        ("Build a website.", "Website"),
        ("Build an Android app.", "Mobile application"),
        ("Make an online store.", "E-commerce"),
        ("Build a booking website.", "Booking or service platform"),
        ("Build a web app.", "Web application / SaaS"),
        ("Design a brochure.", "General / other"),
        ("🧭", "Uncertain"),
    ],
)
def test_project_types(text, kind):
    assert run(text)["projectType"] == kind


def test_contextual_questions_and_links():
    a = run("Build a clothing store with online payments and product search.")
    b = run(
        "Build a clothing store with UPI and card payments. Staff provide product photos. Maybe add weekly reports."
    )
    assert "payments" in {q["id"] for q in a["questions"]}
    assert "payments" not in {q["id"] for q in b["questions"]}
    assert "assets" not in {q["id"] for q in b["questions"]}
    for m in (a, b):
        ids = {f["id"] for f in m["findings"]}
        assert len({q["id"] for q in m["questions"]}) == len(m["questions"])
        for q in m["questions"]:
            assert q["related"] and set(q["related"]) <= ids
            assert len(q["options"]) == len({o["label"] for o in q["options"]}) == 4
            assert [o["custom"] for o in q["options"]] == [False, False, False, True]
            assert q["evidence"]


def test_detailed_has_fewer_questions():
    vague = run("Build a modern website quickly.")
    detailed = run(
        "Build a website for students. Include a contact form. We will supply all copy. Deliver in 2 weeks. It is complete when the form delivers an email."
    )
    assert len(detailed["questions"]) < len(vague["questions"])


def test_adaptive_and_approval():
    text = "Build a website with photos and a contact form."
    broad = {
        "assets": {"choice": "broad"},
        "assets-handoff": {
            "choice": "other",
            "custom": "Studio drafts the photos.",
            "approved": True,
        },
    }
    m = run(text, broad, True)
    assert byid(m, "assets-handoff")["dependency"] == "assets"
    assert m["answers"]["assets-handoff"]["approved"]
    assert m["answers"]["assets"]["approved"] is False
    broad["assets"]["choice"] = "narrow"
    m = run(text, broad)
    assert "assets-handoff" not in {q["id"] for q in m["questions"]}
    assert "assets-handoff" not in m["answers"]


def test_answer_can_resolve_later_decision():
    t = "Build a website quickly with online payments."
    m = run(
        t,
        {
            "payments": {
                "choice": "other",
                "custom": "Accept cards and launch within 3 weeks.",
            }
        },
        True,
    )
    assert "timing" not in {q["id"] for q in m["questions"]}
    assert m["covered"]["timing"]["via"] == "payments"
    assert "timing" in {
        q["id"] for q in run(t, {"payments": {"choice": "narrow"}})["questions"]
    }


def test_unresolved_and_prompt():
    text = "Build a website quickly. No login. Maybe add a blog."
    m = run(text, {"timing": {"choice": "other", "custom": "", "approved": True}}, True)
    assert (
        not m["answers"]["timing"]["resolved"]
        and not m["answers"]["timing"]["approved"]
    )
    assert len(m["sections"]) == 14
    prompt = m["sections"][-1]["body"]
    for expected in [
        "Remaining open questions",
        "Explicit exclusion",
        "tentative",
        "No login",
        "Still open",
    ]:
        assert expected.lower() in prompt.lower()
    assert (
        "timing"
        not in next(s["body"] for s in m["sections"] if s["id"] == "original").lower()
    )


@pytest.mark.parametrize(
    "answer",
    [
        {"choice": "unknown"},
        {"choice": "other", "custom": 100},
        {"choice": "other", "custom": "x" * 2001},
        {"choice": "other", "approved": "yes"},
    ],
)
def test_reject_invalid_answers(answer):
    with pytest.raises(ValueError):
        run("Build a website.", {"scope": answer})


def test_long_input():
    t = "🙂" * 9960 + " Build a modern website."
    m = run(t)
    check_evidence(t, m["findings"])


def test_distinct_user_groups_are_not_a_definite_conflict():
    m = run("Admins must have login. No customer login is required.")
    assert not any(f["kind"] == "Definite conflict" for f in m["findings"])


def test_itemised_deliverables_and_clarified_section():
    m = run(
        "Build a website for students with a portfolio, gallery and contact form. We need online payments.",
        {"payments": {"choice": "other", "custom": "UPI only."}},
        True,
    )
    doc = {s["id"]: s["body"] for s in m["sections"]}
    assert "☐ gallery" in doc["deliverables"]
    assert "Audience: students" in doc["overview"]
    assert (
        "Awaiting client confirmation" in doc["functional"]
        and "UPI only." in doc["functional"]
    )


def test_missing_is_linked_to_source_without_becoming_client_wording():
    m = run("Build a website with photos.")
    owner = next(
        f
        for f in m["findings"]
        if f["kind"] == "Missing decision" and "ownership" in f["text"]
    )
    assert (
        owner["related"]
        and owner["evidence"] == []
        and owner["source"] == "System-generated suggestion"
    )


def test_inline_exclusions_and_repeated_suggestions():
    m = run(
        "Build a booking website without login. Maybe add a blog later. Maybe add a blog later."
    )
    assert m["projectType"] == "Booking or service platform"
    assert any(
        f["kind"] == "Explicit exclusion" and "without login" in f["text"]
        for f in m["findings"]
    )
    tentative = [q for q in m["questions"] if q["id"].startswith("tentative-")]
    assert len(tentative) == 1 and len(tentative[0]["evidence"]) == 2


def test_explicitly_undecided_custom_answer():
    m = run(
        "Build a website quickly.",
        {"timing": {"choice": "other", "custom": "Not decided yet.", "approved": True}},
    )
    assert (
        byid(m, "timing")["status"] == "Still open"
        and not m["answers"]["timing"]["approved"]
    )
