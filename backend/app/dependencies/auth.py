from datetime import datetime, timezone
from typing import Annotated
import uuid

from fastapi import Depends, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.exceptions import GatherlyException
from app.core.security import decode_access_token
from app.models.user import User, UserRole
from app.repositories.user_repository import TokenRepository, UserRepository

_bearer_scheme = HTTPBearer(auto_error=False)


def get_token_claims(
    credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(_bearer_scheme)],
    db: Annotated[Session, Depends(get_db)],
) -> dict[str, object]:
    """Extract and verify JWT bearer token claims and ensure token is not revoked."""
    if credentials is None or credentials.scheme.lower() != "bearer":
        raise GatherlyException(
            "Authentication credentials were not provided",
            status_code=status.HTTP_401_UNAUTHORIZED,
            error_code="NOT_AUTHENTICATED",
        )

    payload = decode_access_token(credentials.credentials)
    jti = str(payload["jti"])
    if TokenRepository(db).is_access_token_revoked(jti):
        raise GatherlyException(
            "Token has been revoked",
            status_code=status.HTTP_401_UNAUTHORIZED,
            error_code="TOKEN_REVOKED",
        )
    return payload


def get_current_user(
    claims: Annotated[dict[str, object], Depends(get_token_claims)],
    db: Annotated[Session, Depends(get_db)],
) -> User:
    """Resolve the currently authenticated User from verified JWT claims."""
    try:
        user_id = uuid.UUID(str(claims["sub"]))
    except ValueError as exc:
        raise GatherlyException(
            "Invalid user identifier in token",
            status_code=status.HTTP_401_UNAUTHORIZED,
            error_code="INVALID_TOKEN",
        ) from exc

    user = UserRepository(db).get_by_id(user_id)
    if user is None:
        raise GatherlyException(
            "Authenticated user no longer exists",
            status_code=status.HTTP_401_UNAUTHORIZED,
            error_code="USER_NOT_FOUND",
        )
    return user


def require_admin(
    current_user: Annotated[User, Depends(get_current_user)],
) -> User:
    """Require administrator role for protected admin routes."""
    if current_user.role != UserRole.ADMIN.value:
        raise GatherlyException(
            "Administrator privileges required",
            status_code=status.HTTP_403_FORBIDDEN,
            error_code="FORBIDDEN",
        )
    return current_user


def claims_expiration_datetime(claims: dict[str, object]) -> datetime:
    """Convert numeric JWT exp claim to UTC-aware datetime."""
    exp_ts = int(claims["exp"])  # type: ignore[arg-type]
    return datetime.fromtimestamp(exp_ts, tz=timezone.utc)
