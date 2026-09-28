"""add system msgtype

Revision ID: 95b2bd5c61ae
Revises: d3bf9356245e
Create Date: 2026-05-26 22:36:39.205634

"""
from typing import Sequence, Union
from alembic import op

# revision identifiers, used by Alembic.
revision: str = '95b2bd5c61ae'
down_revision: Union[str, None] = 'd3bf9356245e'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.execute("ALTER TABLE messages MODIFY COLUMN type ENUM('text','file','system') NOT NULL DEFAULT 'text'")


def downgrade() -> None:
    op.execute("ALTER TABLE messages MODIFY COLUMN type ENUM('text','file') NOT NULL DEFAULT 'text'")