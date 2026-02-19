from fastapi import FastAPI
import app.models  # noqa: F401
from app.api.v1.auth import router as auth_router
from app.api.v1.users import router as user_router

app = FastAPI()

app.include_router(auth_router)
app.include_router(user_router)