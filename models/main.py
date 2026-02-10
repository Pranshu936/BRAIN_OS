from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from typing import List
from Symentic_Analysis_Pipeline.LLM import infer_semantic_text
from Symentic_Analysis_Pipeline.ml_utils import model

@app.get("/infer_semantic_text")
def infer_semantic(content: str):
    return infer_semantic_text(content)

@app.get("/text_embedding")
def text_embedding(content: str):
    return model.encode(content).tolist()

if __name__ == "__main__":
    uvicorn.run(app, host="[IP_ADDRESS]", port=8000)