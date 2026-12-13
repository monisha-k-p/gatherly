from fastapi import APIRouter, Depends
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.core.database import get_db

router = APIRouter(tags=["Health"])


@router.get("/health", summary="API and database health check")
def health_check(db: Session = Depends(get_db)) -> dict[str, str]:
    """Verify that the API server and PostgreSQL connection are operational."""
    db.execute(text("SELECT 1"))
    return {"status": "ok", "database": "connected"}
