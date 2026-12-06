from fastapi.testclient import TestClient
from api.app import app

client = TestClient(app)


def test_analysis_and_generation():
    t = "Build an online store with online payments."
    res = client.post("/api/analyse", json={"text": t})
    assert res.status_code == 200
    assert res.json()["original"] == t
    res = client.post(
        "/api/brief",
        json={
            "text": t,
            "answers": {
                "payments": {"choice": "other", "custom": "UPI", "approved": False}
            },
        },
    )
    assert res.status_code == 200 and len(res.json()["sections"]) == 14
    assert res.json()["answers"]["payments"]["value"] == "UPI"


def test_errors():
    for t in ["   ", "🧭" * 10001]:
        assert client.post("/api/analyse", json={"text": t}).status_code == 422
    assert (
        client.post(
            "/api/analyse",
            json={"text": "Build a website.", "answers": {"scope": {"choice": "oops"}}},
        ).status_code
        == 422
    )
    assert client.post("/api/analyse", content=b"x" * 270000).status_code == 413


def test_api_unicode():
    assert (
        client.post("/api/analyse", json={"text": "🧭" * 10000}).json()["warning"]
        is True
    )
