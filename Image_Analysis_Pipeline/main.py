import traceback
from fastapi import FastAPI , UploadFile, File, HTTPException
import requests
import dotenv
import os
from typing import List
from fastapi.middleware.cors import CORSMiddleware
from insert import insert_image

dotenv.load_dotenv()

app = FastAPI()
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

OCR_API_KEY = os.getenv("OCR_API_KEY")

url = "https://api.ocr.space/parse/image"
payload = {
    "apikey": OCR_API_KEY,
    "language": "eng",
    "isOverlayRequired": False,
}


@app.post("/image")
async def analyze_image(image: UploadFile = File(...)):
    try:
        print("Image: ", image.filename)
        response = requests.post(url, files={"file": (image.filename, image.file, image.content_type)}, data=payload)
        result = response.json()
        # print("Result: ", result)
        text = result["ParsedResults"][0]["ParsedText"]
        data = insert_image(
            file_name=image.filename,
            text=text,
            path=f"{image.filename}"
        )
        return {
            "message": "Image analyzed and data inserted successfully",
            "inserted": data
            }
    except Exception as e:
        traceback.print_exc()
        raise HTTPException(status_code=500, detail=str(e))
    

@app.get("/")
def read_root():
    return {"message": "Welcome to the Image Analysis API"}

if __name__ == "__main__":
    uvicorn.run(app, host="127.0.0.1", port=8080)

