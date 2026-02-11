from transformers import AutoModelForCausalLM, AutoTokenizer

import torch

MODEL_NAME = "Qwen/Qwen2.5-1.5B-Instruct"

tokenizer = None
model = None

def load_model():
    global tokenizer, model
    if model is None:
        tokenizer = AutoTokenizer.from_pretrained(MODEL_NAME)
        model = AutoModelForCausalLM.from_pretrained(
            MODEL_NAME,
            torch_dtype="auto",
            device_map="auto"
        )

def infer_semantic_text(content: str):
    if not content.strip():
        return "No content provided."

    load_model()

    messages = [
        {"role": "system", "content": "You summarize text or code in one clear sentence."},
        {"role": "user", "content": content[:2000]}
    ]

    text_input = tokenizer.apply_chat_template(
        messages,
        tokenize=False,
        add_generation_prompt=True
    )

    with torch.no_grad():
        inputs = tokenizer([text_input], return_tensors="pt").to(model.device)
        outputs = model.generate(
            **inputs,
            max_new_tokens=60,
            temperature=0.3,
            do_sample=True
        )

    response = tokenizer.decode(
        outputs[0][inputs.input_ids.shape[-1]:],
        skip_special_tokens=True
    )

    return response.strip()