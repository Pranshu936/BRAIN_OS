from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
import httpx
import os
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select

router = APIRouter(prefix="/auth", tags=["OAuth"])

GOOGLE_CLIENT_ID = os.getenv("GOOGLE_CLIENT_ID")
GOOGLE_CLIENT_SECRET = os.getenv("GOOGLE_CLIENT_SECRET")

REDIRECT_URI = "http://localhost:4850/callback"


class GoogleCode(BaseModel):
    code: str


@router.post("/google")
async def google_auth(data: GoogleCode):

    code = data.code
    async with httpx.AsyncClient() as client:

        # Exchange code for token
        token_res = await client.post(
            "https://oauth2.googleapis.com/token",
            data={
                "code": code,
                "client_id": GOOGLE_CLIENT_ID,
                "client_secret": GOOGLE_CLIENT_SECRET,
                "redirect_uri": REDIRECT_URI,
                "grant_type": "authorization_code",
            },
        )

        token_data = token_res.json()

        if "access_token" not in token_data:
            raise HTTPException(400, "Google token exchange failed")

        access_token = token_data["access_token"]

        # Fetch user info
        user_res = await client.get(
            "https://www.googleapis.com/oauth2/v2/userinfo",
            headers={"Authorization": f"Bearer {access_token}"},
        )

        user_data = user_res.json()

    email = user_data["email"]
    name = user_data["name"]
    profile = user_data.get("picture")

    # TODO: create or fetch user from DB
    result = await db.execute(select(User).where(User.email == email))
    user = result.scalar_one_or_none()

    if not user:
        user = User(email=email, name=name, profile=profile)
        db.add(user)
        await db.commit()

    token = create_access_token({"sub": str(user.id)})

    return {"success": True, "user": user, "token": token}
