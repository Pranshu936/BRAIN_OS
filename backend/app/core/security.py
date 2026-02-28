from passlib.context import CryptContext
from datetime import datetime, timedelta
from jose import jwt
import hashlib
from app.core.config import settings

pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")

SECRET_KEY = settings.SECRET_KEY
ALGORITHM = settings.ALGORITHM
ACCESS_TOKEN_EXPIRE_MINUTES = int(settings.ACCESS_TOKEN_EXPIRE_MINUTES)

# def _prehash_password(password: str) -> str:
#     # SHA-256 → fixed 64 hex chars
#     return hashlib.sha256(password.encode("utf-8")).hexdigest()

def hash_password(password: str) -> str:
    # prehashed = _prehash_password(password)
    # return pwd_context.hash(prehashed)
    return pwd_context.hash(password)

def verify_password(password: str, hashed: str) -> bool:
    # prehashed = _prehash_password(password)
    # return pwd_context.verify(prehashed, hashed)
    return pwd_context.verify(password, hashed)

def create_access_token(data: dict):
    to_encode = data.copy()
    expire = datetime.utcnow() + timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
    to_encode.update({"exp": expire})
    return jwt.encode(to_encode, SECRET_KEY, algorithm=ALGORITHM)