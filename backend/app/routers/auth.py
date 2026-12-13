from typing import Annotated

from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.dependencies.auth import (
    claims_expiration_datetime,
    get_current_user,
    get_token_claims,
    require_admin,
)
from app.models.user import User
from app.schemas.auth import (
    AuthTokenResponse,
    ForgotPasswordRequest,
    LoginRequest,
    LogoutRequest,
    MessageResponse,
    RefreshTokenRequest,
    RegisterRequest,
    ResetPasswordRequest,
    UpdateProfileRequest,
    UserResponse,
    VerificationDispatchResponse,
    VerifyEmailRequest,
)
from app.services.auth_service import AuthService

router = APIRouter(prefix="/auth", tags=["Authentication"])


@router.post(
    "/register",
    response_model=AuthTokenResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Register a new user account",
)
def register(
    payload: RegisterRequest,
    db: Annotated[Session, Depends(get_db)],
) -> AuthTokenResponse:
    return AuthService(db).register(payload)


@router.post(
    "/login",
    response_model=AuthTokenResponse,
    summary="Authenticate user and issue JWT access + refresh tokens",
)
def login(
    payload: LoginRequest,
    db: Annotated[Session, Depends(get_db)],
) -> AuthTokenResponse:
    return AuthService(db).login(payload)


@router.post(
    "/refresh",
    response_model=AuthTokenResponse,
    summary="Rotate refresh token and issue a fresh JWT access token",
)
def refresh_tokens(
    payload: RefreshTokenRequest,
    db: Annotated[Session, Depends(get_db)],
) -> AuthTokenResponse:
    return AuthService(db).refresh(payload.refresh_token)


@router.post(
    "/logout",
    response_model=MessageResponse,
    summary="Revoke current access token and refresh token",
)
def logout(
    payload: LogoutRequest,
    claims: Annotated[dict[str, object], Depends(get_token_claims)],
    db: Annotated[Session, Depends(get_db)],
) -> MessageResponse:
    AuthService(db).logout(
        access_jti=str(claims["jti"]),
        access_exp=claims_expiration_datetime(claims),
        raw_refresh_token=payload.refresh_token,
    )
    return MessageResponse(message="Logged out successfully")


@router.get(
    "/me",
    response_model=UserResponse,
    summary="Get current authenticated user profile",
)
def get_me(
    current_user: Annotated[User, Depends(get_current_user)],
) -> UserResponse:
    return UserResponse.model_validate(current_user)


@router.patch(
    "/me",
    response_model=UserResponse,
    summary="Update current authenticated user profile",
)
def update_me(
    payload: UpdateProfileRequest,
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
) -> UserResponse:
    return AuthService(db).update_profile(current_user, payload)


@router.post(
    "/forgot-password",
    response_model=MessageResponse,
    summary="Request a password reset email",
)
def forgot_password(
    payload: ForgotPasswordRequest,
    db: Annotated[Session, Depends(get_db)],
) -> MessageResponse:
    AuthService(db).initiate_password_reset(payload.email)
    return MessageResponse(
        message="If an account matches that email, a password reset link has been sent."
    )


@router.post(
    "/reset-password",
    response_model=MessageResponse,
    summary="Reset password with a valid one-time reset token",
)
def reset_password(
    payload: ResetPasswordRequest,
    db: Annotated[Session, Depends(get_db)],
) -> MessageResponse:
    AuthService(db).reset_password(payload)
    return MessageResponse(message="Password has been reset successfully")


@router.post(
    "/resend-verification",
    response_model=VerificationDispatchResponse,
    summary="Send or resend email verification token for the current user",
)
def resend_verification(
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
) -> VerificationDispatchResponse:
    return AuthService(db).resend_verification(current_user)


@router.post(
    "/verify-email",
    response_model=UserResponse,
    summary="Verify email address using verification token",
)
def verify_email(
    payload: VerifyEmailRequest,
    db: Annotated[Session, Depends(get_db)],
) -> UserResponse:
    return AuthService(db).verify_email(payload.token)


@router.get(
    "/admin-check",
    response_model=UserResponse,
    summary="Verify administrator RBAC access",
)
def admin_check(
    admin_user: Annotated[User, Depends(require_admin)],
) -> UserResponse:
    return UserResponse.model_validate(admin_user)
