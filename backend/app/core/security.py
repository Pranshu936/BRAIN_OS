import bcrypt
from datetime import datetime, timedelta, timezone
from jose import jwt
import hashlib
from app.core.config import settings

SECRET_KEY = settings.SECRET_KEY
ALGORITHM = settings.ALGORITHM
ACCESS_TOKEN_EXPIRE_MINUTES = int(settings.ACCESS_TOKEN_EXPIRE_MINUTES)


def _prehash_password(password: str) -> bytes:
    """
    Hash password with SHA256 first to avoid bcrypt 72 byte limit.
    Produces a fixed 64-char hex string encoded as bytes.
    """
    return hashlib.sha256(password.encode("utf-8")).hexdigest().encode("utf-8")


def hash_password(password: str) -> str:
    prehashed = _prehash_password(password)
    return bcrypt.hashpw(prehashed, bcrypt.gensalt()).decode("utf-8")


def verify_password(password: str, hashed: str) -> bool:
    prehashed = _prehash_password(password)
    return bcrypt.checkpw(prehashed, hashed.encode("utf-8"))


def create_access_token(data: dict):
    to_encode = data.copy()

    expire = datetime.now(timezone.utc) + timedelta(
        minutes=ACCESS_TOKEN_EXPIRE_MINUTES
    )

    to_encode.update({"exp": expire})

    return jwt.encode(to_encode, SECRET_KEY, algorithm=ALGORITHM)