from fastapi import APIRouter, Depends
from fastapi.responses import JSONResponse
from app.core.auth_dependency import get_current_user
from app.models.user import User
from app.core.errorState import ErrorState

router = APIRouter(prefix="/users", tags=["Users"])


@router.get("/me")
async def me(current_user: User = Depends(get_current_user)):
    try:
        user_data = {
            "id": str(current_user.id),
            "email": current_user.email,
            "name": current_user.name,
        }
        success_res = ErrorState(success=True, message="User retrieved successfully", status_code=200, user=user_data)
        return JSONResponse(status_code=200, content=success_res.to_dict())
    except Exception as e:
        error_res = ErrorState(success=False, message="An unexpected error occurred", status_code=500, details=str(e))
        return JSONResponse(status_code=500, content=error_res.to_dict())
