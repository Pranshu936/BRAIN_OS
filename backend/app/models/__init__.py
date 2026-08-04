# Import all models here so SQLAlchemy's mapper can resolve
# cross-model relationships (e.g. User.notes -> Note) at startup.
from app.models.user import User   # noqa: F401
from app.models.note import Note   # noqa: F401
from app.models.context import BrowserContext, TerminalContext # noqa: F401