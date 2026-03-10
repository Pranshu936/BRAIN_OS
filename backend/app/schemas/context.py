from pydantic import BaseModel


class ContextRequest(BaseModel):
    url: str
    title: str
    headings: list[str]
    code: list[str]
    text: str
    user_id: str
