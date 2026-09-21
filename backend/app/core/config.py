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
        self.GROQ_API_KEY = os.getenv("GROQ_API_KEY")
        self.OPEN_ROUTRE_KEY = os.getenv("OPEN_ROUTRE_KEY")
        self.NVIDIA_API_KEY = os.getenv("NVIDIA_API_KEY")
        self.REQUEST_TIMEOUT_SECONDS = int(os.getenv("REQUEST_TIMEOUT_SECONDS", "30"))
        self.GROQ_API_URL = os.getenv("GROQ_API_URL")
        self.GROQ_MODEL = os.getenv("GROQ_MODEL")
        self.QWEN_MODEL = os.getenv("QWEN_MODEL")

        self.RAG_DATABASE_URL = os.getenv("RAG_DATABASE_URL")
        self.RAG_REDIS_URL = os.getenv("RAG_REDIS_URL")
        self.OPENAI_API_KEY = os.getenv("OPENAI_API_KEY")
        self.IMPORTANCE_THRESHOLD = float(os.getenv("IMPORTANCE_THRESHOLD", "0.4"))
        self.CONFIDENCE_THRESHOLD = float(os.getenv("CONFIDENCE_THRESHOLD", "0.75"))
        self.CONFLICT_THRESHOLD = float(os.getenv("CONFLICT_THRESHOLD", "0.85"))

    @property
    def llm_api_key(self) -> str:
        return self.GAPI_KEY or self.OPENAI_API_KEY

settings = Settings()


