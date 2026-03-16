import os
from dotenv import load_dotenv

load_dotenv(os.path.join(os.path.dirname(__file__), "../../.env"))

class Settings:
    def __init__(self):
        self.SECRET_KEY = os.getenv("SECRET_KEY")
        self.ALGORITHM = os.getenv("JWT_ALGORITHM", "HS256")
        self.ACCESS_TOKEN_EXPIRE_MINUTES = os.getenv("ACCESS_TOKEN_EXPIRE_MINUTES")
        self.DATABASE_URL = os.getenv("DATABASE_URL")
        self.HF_TOKEN = os.getenv("HF_TOKEN")
        self.OCR_API_KEY = os.getenv("OCR_API_KEY")
        self.GAPI_KEY = os.getenv("GAPI_KEY")

settings = Settings()