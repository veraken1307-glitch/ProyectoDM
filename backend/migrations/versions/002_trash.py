"""Agregar deleted_at a files y trash_days a users para papelera

Revision ID: 002_trash
Revises: 001_initial
Create Date: 2025-01-02 00:00:00
"""
from typing import Sequence, Union
from alembic import op
import sqlalchemy as sa

revision: str = "002_trash"
down_revision: Union[str, None] = "001_initial"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # Columna para papelera en files
    op.add_column("files", sa.Column("deleted_at", sa.DateTime(), nullable=True))
    # Días de retención en papelera (default 7, min 1, max 7)
    op.add_column("users", sa.Column("trash_days", sa.Integer(), nullable=True, server_default="7"))


def downgrade() -> None:
    op.drop_column("files", "deleted_at")
    op.drop_column("users", "trash_days")
