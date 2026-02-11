from huggingface_hub import InferenceClient
from dotenv import load_dotenv
import time
import os

load_dotenv()

# import torch
HF_TOKEN = os.getenv("HF_TOKEN")

MODEL_NAME = "Qwen/Qwen2.5-1.5B-Instruct"

def infer_semantic_text(content: str):
    if not content or not content.strip():
        return "No content provided."

    snippet = content.strip()[:3000]

    client = InferenceClient(token=HF_TOKEN)

    messages = [
        {"role": "system", "content": "You summarize text or code in one clear sentence."},
        {"role": "user", "content": snippet}
    ]

    for attempt in range(3):
        try:
            response = client.chat_completion(
                messages=messages,
                model=MODEL_NAME,
                max_tokens=100,
                temperature=0.3
            )
            summary = response.choices[0].message.content.strip()
            return summary

        except Exception as e:
            error_msg = str(e)

            if "503" in error_msg or "loading" in error_msg.lower():
                print(f"   ⏳ Model loading... (Attempt {attempt+1}/3)")
                time.sleep(15)
                continue
            
            if "404" in error_msg or "400" in error_msg:
                print(f"   ❌ Model not found or incompatible. Check the model ID and your access rights.")
                return "Model not available."
            
            else:
                print(f"   ❌ An unexpected error occurred: {error_msg}")
                return "An error occurred during inference."
    
    return "Server is busy. Please try again later."
