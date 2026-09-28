"""visibilidad usuario

Revision ID: c73b312a68fd
Revises: 95b2bd5c61ae
Create Date: 2026-05-27 12:29:42.779814

"""
from typing import Sequence, Union
from alembic import op
import sqlalchemy as sa

revision: str = 'c73b312a68fd'
down_revision: Union[str, None] = '95b2bd5c61ae'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column('users', sa.Column(
        'visible_en_busqueda',
        sa.Boolean(),
        nullable=False,
        server_default='0'
    ))


def downgrade() -> None:
    op.drop_column('users', 'visible_en_busqueda')