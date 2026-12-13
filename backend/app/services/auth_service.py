from datetime import datetime, timedelta, timezone
import uuid

from fastapi import status
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.exceptions import GatherlyException
from app.core.security import (
    create_access_token,
    generate_opaque_token,
    hash_password,
    hash_token,
    mask_email,
    verify_password,
)
from app.models.user import AuthToken, RefreshToken, User, UserRole
from app.repositories.user_repository import TokenRepository, UserRepository
from app.schemas.auth import (
    AuthTokenResponse,
    LoginRequest,
    RegisterRequest,
    ResetPasswordRequest,
    UpdateProfileRequest,
    UserResponse,
    VerificationDispatchResponse,
)
from app.services.email_service import EmailService, get_email_service


class AuthService:
    """Authentication, token lifecycle, and profile management service."""

    def __init__(
        self,
        db: Session,
        email_service: EmailService | None = None,
    ) -> None:
        self.db = db
        self.users = UserRepository(db)
        self.tokens = TokenRepository(db)
        self.email_service = email_service or get_email_service()
        self.settings = get_settings()

    def _issue_token_bundle(self, user: User) -> AuthTokenResponse:
        access_token, _jti, _exp = create_access_token(user.id, user.role)
        raw_refresh = generate_opaque_token()
        refresh_expires = datetime.now(timezone.utc) + timedelta(
            days=self.settings.jwt_refresh_token_expire_days
        )
        self.tokens.create_refresh_token(
            RefreshToken(
                user_id=user.id,
                token_hash=hash_token(raw_refresh),
                expires_at=refresh_expires,
            )
        )
        return AuthTokenResponse(
            access_token=access_token,
            refresh_token=raw_refresh,
            user=UserResponse.model_validate(user),
        )

    def _create_one_time_token(self, user: User, purpose: str) -> str:
        raw_token = generate_opaque_token()
        expires_at = datetime.now(timezone.utc) + timedelta(
            minutes=self.settings.auth_token_expire_minutes
        )
        self.tokens.create_auth_token(
            AuthToken(
                user_id=user.id,
                token_hash=hash_token(raw_token),
                purpose=purpose,
                expires_at=expires_at,
            )
        )
        return raw_token

    def register(self, payload: RegisterRequest) -> AuthTokenResponse:
        if self.users.get_by_email(payload.email) is not None:
            raise GatherlyException(
                "An account with this email already exists",
                status_code=status.HTTP_409_CONFLICT,
                error_code="EMAIL_ALREADY_EXISTS",
            )

        user = User(
            full_name=payload.full_name,
            email=payload.email,
            password_hash=hash_password(payload.password),
            role=UserRole.USER.value,
            is_verified=False,
        )
        self.users.create(user)
        verify_token = self._create_one_time_token(user, "verify_email")
        bundle = self._issue_token_bundle(user)
        self.db.commit()
        self.db.refresh(user)
        bundle.user = UserResponse.model_validate(user)

        self.email_service.send_verification_email(
            user.email, user.full_name, verify_token
        )
        return bundle

    def login(self, payload: LoginRequest) -> AuthTokenResponse:
        user = self.users.get_by_email(payload.email)
        if user is None or not verify_password(payload.password, user.password_hash):
            raise GatherlyException(
                "Invalid email or password",
                status_code=status.HTTP_401_UNAUTHORIZED,
                error_code="INVALID_CREDENTIALS",
            )

        bundle = self._issue_token_bundle(user)
        self.db.commit()
        return bundle

    def refresh(self, raw_refresh_token: str) -> AuthTokenResponse:
        token_record = self.tokens.get_refresh_token_by_hash(
            hash_token(raw_refresh_token)
        )
        now = datetime.now(timezone.utc)
        if (
            token_record is None
            or token_record.revoked_at is not None
            or token_record.expires_at <= now
        ):
            raise GatherlyException(
                "Invalid or expired refresh token",
                status_code=status.HTTP_401_UNAUTHORIZED,
                error_code="INVALID_REFRESH_TOKEN",
            )

        user = self.users.get_by_id(token_record.user_id)
        if user is None:
            raise GatherlyException(
                "User account not found",
                status_code=status.HTTP_401_UNAUTHORIZED,
                error_code="INVALID_REFRESH_TOKEN",
            )

        # Rotate refresh token to prevent replay attacks
        token_record.revoked_at = now
        bundle = self._issue_token_bundle(user)
        self.db.commit()
        return bundle

    def logout(
        self,
        access_jti: str,
        access_exp: datetime,
        raw_refresh_token: str | None = None,
    ) -> None:
        self.tokens.revoke_access_token(access_jti, access_exp)
        if raw_refresh_token:
            token_record = self.tokens.get_refresh_token_by_hash(
                hash_token(raw_refresh_token)
            )
            if token_record is not None and token_record.revoked_at is None:
                token_record.revoked_at = datetime.now(timezone.utc)
        self.db.commit()

    def update_profile(
        self, user: User, payload: UpdateProfileRequest
    ) -> UserResponse:
        user.full_name = payload.full_name
        self.db.commit()
        self.db.refresh(user)
        return UserResponse.model_validate(user)

    def initiate_password_reset(self, email: str) -> None:
        user = self.users.get_by_email(email)
        if user is None:
            return
        token = self._create_one_time_token(user, "reset_password")
        self.db.commit()
        self.email_service.send_password_reset_email(
            user.email, user.full_name, token
        )

    def reset_password(self, payload: ResetPasswordRequest) -> None:
        now = datetime.now(timezone.utc)
        record = self.tokens.get_auth_token_by_hash(
            hash_token(payload.token), "reset_password"
        )
        if record is None or record.used_at is not None or record.expires_at <= now:
            raise GatherlyException(
                "Invalid or expired password reset token",
                status_code=status.HTTP_400_BAD_REQUEST,
                error_code="INVALID_RESET_TOKEN",
            )

        user = self.users.get_by_id(record.user_id)
        if user is None:
            raise GatherlyException(
                "User account not found",
                status_code=status.HTTP_404_NOT_FOUND,
                error_code="USER_NOT_FOUND",
            )

        user.password_hash = hash_password(payload.new_password)
        record.used_at = now
        self.tokens.revoke_all_user_refresh_tokens(user.id)
        self.db.commit()

    def resend_verification(self, user: User) -> VerificationDispatchResponse:
        if user.is_verified:
            raise GatherlyException(
                "Email address is already verified",
                status_code=status.HTTP_400_BAD_REQUEST,
                error_code="ALREADY_VERIFIED",
            )

        now = datetime.now(timezone.utc)
        cooldown = self.settings.verification_resend_cooldown_seconds
        if user.verification_sent_at is not None:
            elapsed = (now - user.verification_sent_at).total_seconds()
            if elapsed < cooldown:
                remaining = max(1, int(cooldown - elapsed))
                raise GatherlyException(
                    f"Please wait {remaining} seconds before requesting another verification email",
                    status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                    error_code="VERIFICATION_COOLDOWN",
                )

        self.tokens.invalidate_unused_auth_tokens(user.id, "verify_email")
        token = self._create_one_time_token(user, "verify_email")
        user.verification_sent_at = now
        self.db.commit()
        self.email_service.send_verification_email(user.email, user.full_name, token)
        return VerificationDispatchResponse(
            message="Verification email sent successfully!",
            masked_email=mask_email(user.email),
            cooldown_seconds=cooldown,
        )

    def verify_email(self, raw_token: str) -> UserResponse:
        now = datetime.now(timezone.utc)
        record = self.tokens.get_auth_token_by_hash(
            hash_token(raw_token), "verify_email"
        )
        if record is None or record.used_at is not None or record.expires_at <= now:
            raise GatherlyException(
                "Invalid or expired verification token",
                status_code=status.HTTP_400_BAD_REQUEST,
                error_code="INVALID_VERIFICATION_TOKEN",
            )

        user = self.users.get_by_id(record.user_id)
        if user is None:
            raise GatherlyException(
                "User account not found",
                status_code=status.HTTP_404_NOT_FOUND,
                error_code="USER_NOT_FOUND",
            )

        user.is_verified = True
        record.used_at = now
        self.db.commit()
        self.db.refresh(user)
        return UserResponse.model_validate(user)

    def get_user_by_id(self, user_id: uuid.UUID) -> User | None:
        return self.users.get_by_id(user_id)
