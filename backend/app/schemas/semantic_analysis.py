from pydantic import BaseModel
from typing import List

class NoteItem(BaseModel):
    title: str
    path: str
    content: str
    folder_name: str | None = None

class NoteList(BaseModel):
    notes: List[NoteItem]
    
class SearchRequest(BaseModel):
    query: str
    top_k: int = 5