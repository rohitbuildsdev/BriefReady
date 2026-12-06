"""Optional same-origin API; the default browser build runs the same engine locally."""

from pathlib import Path
from fastapi import FastAPI, HTTPException
from fastapi.staticfiles import StaticFiles
from fastapi.responses import JSONResponse
from fastapi.exceptions import RequestValidationError
from pydantic import BaseModel, Field, ConfigDict, field_validator
from engine.core import run, validate, proposal_run


class InputAnswer(BaseModel):
    model_config = ConfigDict(extra="forbid")
    choice: str
    custom: str = Field("", max_length=2000)
    approved: bool = False


class RequestModel(BaseModel):
    model_config = ConfigDict(extra="forbid")
    text: str
    answers: dict[str, InputAnswer] = Field(default_factory=dict, max_length=600)

    @field_validator("text")
    @classmethod
    def valid_text(cls, value):
        validate(value)
        return value


class Evidence(BaseModel):
    start: int = Field(ge=0)
    end: int = Field(gt=0)
    quote: str


class Finding(BaseModel):
    id: str
    kind: str
    text: str
    evidence: list[Evidence]
    fields: list[str]
    related: list[str]
    source: str
    reason: str = ""
    question: str = ""
    priority: int = 50
    sourceKind: str = ""


class Option(BaseModel):
    id: str
    label: str
    open: bool
    custom: bool


class Question(BaseModel):
    id: str
    subject: str
    title: str
    reason: str
    options: list[Option] = Field(max_length=4)
    related: list[str] = Field(min_length=1)
    evidence: list[Evidence]
    priority: int
    dependency: str | None
    projectType: str
    status: str


class Answer(InputAnswer):
    resolved: bool
    source: str
    value: str


class Section(BaseModel):
    id: str
    title: str
    body: str
    source: str


class Output(BaseModel):
    original: str
    projectType: str
    focus: str
    warning: bool
    findings: list[Finding]
    decisions: list[dict]
    questions: list[Question]
    answers: dict[str, Answer]
    covered: dict[str, dict]
    sections: list[Section]


app = FastAPI(title="BriefReady", docs_url=None, redoc_url=None)


# Bound streamed bodies even if Content-Length is absent.
class BodyLimit:
    def __init__(self, app):
        self.app = app

    async def __call__(self, scope, receive, send):
        if scope["type"] != "http" or scope["method"] != "POST":
            return await self.app(scope, receive, send)
        body = bytearray()
        while True:
            message = await receive()
            if message["type"] == "http.disconnect":
                return
            body.extend(message.get("body", b""))
            if len(body) > 262144:
                return await JSONResponse(
                    {"detail": "Request exceeds the size limit."}, 413
                )(scope, receive, send)
            if not message.get("more_body"):
                break

        async def replay():
            return {"type": "http.request", "body": bytes(body), "more_body": False}

        await self.app(scope, replay, send)


app.add_middleware(BodyLimit)

@app.exception_handler(RequestValidationError)
async def safe_validation_error(request, exc):
    return JSONResponse({"detail": "Invalid request. Enter 1–10,000 characters of project text."}, status_code=422)

@app.middleware("http")
async def security_headers(request, call_next):
    response = await call_next(request)
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["Referrer-Policy"] = "no-referrer"
    if request.url.path.startswith("/api/"):
        response.headers["Cache-Control"] = "no-store"
    return response


def handle(data, generate):
    try:
        return run(
            data.text, {k: v.model_dump() for k, v in data.answers.items()}, generate
        )
    except ValueError as e:
        raise HTTPException(422, str(e)) from e


@app.post("/api/analyse", response_model=Output)
def analyse_request(data: RequestModel):
    return handle(data, False)


@app.post("/api/brief", response_model=Output)
def build_brief(data: RequestModel):
    return handle(data, True)


@app.post("/api/proposal", response_model=Output)
def proposal(data: RequestModel):
    try:
        return proposal_run(data.text)
    except ValueError as e:
        raise HTTPException(422, str(e)) from e


root = Path(__file__).resolve().parents[1] / "dist"
if root.exists():
    app.mount("/", StaticFiles(directory=str(root), html=True), name="site")
