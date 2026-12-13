from datetime import datetime, timezone
import uuid

from sqlalchemy import select, update
from sqlalchemy.orm import Session

from app.models.user import AuthToken, RefreshToken, RevokedAccessToken, User


class UserRepository:
    """Data-access layer for User persistence."""

    def __init__(self, db: Session) -> None:
        self.db = db

    def get_by_id(self, user_id: uuid.UUID) -> User | None:
        return self.db.scalar(select(User).where(User.id == user_id))

    def get_by_email(self, email: str) -> User | None:
        return self.db.scalar(select(User).where(User.email == email.lower()))

    def create(self, user: User) -> User:
        self.db.add(user)
        self.db.flush()
        return user


class TokenRepository:
    """Data-access layer for refresh, revoked access, and one-time auth tokens."""

    def __init__(self, db: Session) -> None:
        self.db = db

    def create_refresh_token(self, token: RefreshToken) -> RefreshToken:
        self.db.add(token)
        self.db.flush()
        return token

    def get_refresh_token_by_hash(self, token_hash: str) -> RefreshToken | None:
        return self.db.scalar(
            select(RefreshToken).where(RefreshToken.token_hash == token_hash)
        )

    def revoke_all_user_refresh_tokens(self, user_id: uuid.UUID) -> None:
        now = datetime.now(timezone.utc)
        self.db.execute(
            update(RefreshToken)
            .where(RefreshToken.user_id == user_id, RefreshToken.revoked_at.is_(None))
            .values(revoked_at=now)
        )

    def revoke_access_token(self, jti: str, expires_at: datetime) -> None:
        existing = self.db.scalar(
            select(RevokedAccessToken).where(RevokedAccessToken.jti == jti)
        )
        if existing is None:
            self.db.add(RevokedAccessToken(jti=jti, expires_at=expires_at))

    def is_access_token_revoked(self, jti: str) -> bool:
        return (
            self.db.scalar(
                select(RevokedAccessToken.id).where(RevokedAccessToken.jti == jti)
            )
            is not None
        )

    def create_auth_token(self, auth_token: AuthToken) -> AuthToken:
        self.db.add(auth_token)
        self.db.flush()
        return auth_token

    def get_auth_token_by_hash(
        self, token_hash: str, purpose: str
    ) -> AuthToken | None:
        return self.db.scalar(
            select(AuthToken).where(
                AuthToken.token_hash == token_hash,
                AuthToken.purpose == purpose,
            )
        )

    def invalidate_unused_auth_tokens(
        self, user_id: uuid.UUID, purpose: str
    ) -> None:
        now = datetime.now(timezone.utc)
        self.db.execute(
            update(AuthToken)
            .where(
                AuthToken.user_id == user_id,
                AuthToken.purpose == purpose,
                AuthToken.used_at.is_(None),
            )
            .values(used_at=now)
        )
