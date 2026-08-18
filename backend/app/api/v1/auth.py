from fastapi import APIRouter, Depends, HTTPException, Response
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select
from app.core.database import get_db
from app.models.user import User
from app.schemas.auth import RegisterRequest, LoginRequest
from app.core.security import hash_password, verify_password, create_access_token
from app.core.errorState import ErrorState
from fastapi.responses import JSONResponse

router = APIRouter(prefix="/auth", tags=["Auth"])

COOKIE_NAME = "access_token"


@router.post("/register")
async def register(data: RegisterRequest, db: AsyncSession = Depends(get_db)):
    try:
        result = await db.execute(select(User).where(User.email == data.email))
        if result.scalar_one_or_none():
            error_res = ErrorState(success=False, message="User already exists", status_code=400)
            return JSONResponse(status_code=400, content=error_res.to_dict())

        user = User(name=data.name, email=data.email, password=hash_password(data.password))
        db.add(user)
        await db.commit()

        success_res = ErrorState(success=True, message="User registered successfully", status_code=200)
        return JSONResponse(status_code=200, content=success_res.to_dict())
    except Exception as e:
        error_res = ErrorState(success=False, message="An unexpected error occurred", status_code=500, details=str(e))
        return JSONResponse(status_code=500, content=error_res.to_dict())


@router.post("/login")
async def login(data: LoginRequest, db: AsyncSession = Depends(get_db)):
    try:
        result = await db.execute(select(User).where(User.email == data.email))
        user = result.scalar_one_or_none()

        if not user or not verify_password(data.password, user.password):
            error_res = ErrorState(success=False, message="Invalid credentials", status_code=401)
            return JSONResponse(status_code=401, content=error_res.to_dict())

        token = create_access_token({"sub": str(user.id)})

        success_res = ErrorState(success=True, message="Login successful", status_code=200, token=token)
        res = JSONResponse(status_code=200, content=success_res.to_dict())
        
        res.set_cookie(
            key=COOKIE_NAME,
            value=token,
            httponly=True,
            secure=False,  # TRUE in production
            samesite="lax",
            max_age=60 * 60,
        )
        return res
    except Exception as e:
        error_res = ErrorState(success=False, message="An unexpected error occurred", status_code=500, details=str(e))
        return JSONResponse(status_code=500, content=error_res.to_dict())


@router.post("/logout")
async def logout():
    success_res = ErrorState(success=True, message="Logged out", status_code=200)
    res = JSONResponse(status_code=200, content=success_res.to_dict())
    res.delete_cookie(COOKIE_NAME)
    return res
