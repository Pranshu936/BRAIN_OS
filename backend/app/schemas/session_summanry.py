from pydantic import BaseModel

class SessionSummary(BaseModel):
    session: list[dict]