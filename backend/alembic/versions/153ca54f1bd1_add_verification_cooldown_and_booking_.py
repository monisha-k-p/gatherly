"""add verification cooldown and booking email tracking columns

Revision ID: 153ca54f1bd1
Revises: e1758906ea43
Create Date: 2026-12-13 13:47:54.029352

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '153ca54f1bd1'
down_revision: Union[str, None] = 'e1758906ea43'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column('bookings', sa.Column('idempotency_key', sa.String(length=80), nullable=True))
    op.add_column('bookings', sa.Column('confirmation_email_status', sa.String(length=20), server_default='pending', nullable=False))
    op.add_column('bookings', sa.Column('confirmation_email_sent_at', sa.DateTime(timezone=True), nullable=True))
    op.add_column('bookings', sa.Column('confirmation_email_error', sa.Text(), nullable=True))
    op.create_unique_constraint('uq_bookings_idempotency_key', 'bookings', ['idempotency_key'])
    op.add_column('users', sa.Column('verification_sent_at', sa.DateTime(timezone=True), nullable=True))


def downgrade() -> None:
    op.drop_column('users', 'verification_sent_at')
    op.drop_constraint('uq_bookings_idempotency_key', 'bookings', type_='unique')
    op.drop_column('bookings', 'confirmation_email_error')
    op.drop_column('bookings', 'confirmation_email_sent_at')
    op.drop_column('bookings', 'confirmation_email_status')
    op.drop_column('bookings', 'idempotency_key')
