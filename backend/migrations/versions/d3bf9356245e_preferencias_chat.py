"""preferencias chat

Revision ID: d3bf9356245e
Revises: febafd9e05a8
Create Date: 2025-01-05 00:00:00
"""
from typing import Sequence, Union
from alembic import op
import sqlalchemy as sa

revision: str = "d3bf9356245e"
down_revision: Union[str, None] = "febafd9e05a8"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # Preferencias de chat por conversación
    op.create_table(
        "chat_preferences",
        sa.Column("id",              sa.Integer(), primary_key=True, autoincrement=True),
        sa.Column("user_id",         sa.Integer(), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
        sa.Column("conversation_id", sa.Integer(), sa.ForeignKey("conversations.id", ondelete="CASCADE"), nullable=False),
        sa.Column("bg_color",        sa.String(20),  nullable=True, server_default="#0E0D0B"),
        sa.Column("msg_color",       sa.String(20),  nullable=True, server_default="#C9A84C"),
        sa.Column("nickname",        sa.String(50),  nullable=True),
        sa.Column("updated_at",      sa.DateTime(),  nullable=True),
    )


def downgrade() -> None:
    op.drop_table("chat_preferences")