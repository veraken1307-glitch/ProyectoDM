"""sistema mensajeria amigos

Revision ID: febafd9e05a8
Revises: 003_perfil_extendido
Create Date: 2025-01-04 00:00:00
"""
from typing import Sequence, Union
from alembic import op
import sqlalchemy as sa

revision: str = "febafd9e05a8"
down_revision: Union[str, None] = "003_perfil_extendido"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # ── Amistades ─────────────────────────────────────────────
    op.create_table(
        "friendships",
        sa.Column("id",         sa.Integer(), primary_key=True, autoincrement=True),
        sa.Column("sender_id",  sa.Integer(), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
        sa.Column("receiver_id",sa.Integer(), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
        sa.Column("status",     sa.Enum("pending", "accepted", "rejected", name="friendstatus"), nullable=False, server_default="pending"),
        sa.Column("created_at", sa.DateTime(), nullable=True),
        sa.Column("updated_at", sa.DateTime(), nullable=True),
    )

    # ── Grupos ────────────────────────────────────────────────
    op.create_table(
        "groups",
        sa.Column("id",          sa.Integer(), primary_key=True, autoincrement=True),
        sa.Column("name",        sa.String(100), nullable=False),
        sa.Column("description", sa.String(255), nullable=True),
        sa.Column("owner_id",    sa.Integer(), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
        sa.Column("avatar_path", sa.String(255), nullable=True),
        sa.Column("created_at",  sa.DateTime(), nullable=True),
    )

    # ── Miembros de grupo ─────────────────────────────────────
    op.create_table(
        "group_members",
        sa.Column("id",        sa.Integer(), primary_key=True, autoincrement=True),
        sa.Column("group_id",  sa.Integer(), sa.ForeignKey("groups.id", ondelete="CASCADE"), nullable=False),
        sa.Column("user_id",   sa.Integer(), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
        sa.Column("role",      sa.Enum("admin", "member", name="grouprole"), nullable=False, server_default="member"),
        sa.Column("joined_at", sa.DateTime(), nullable=True),
    )

    # ── Conversaciones ────────────────────────────────────────
    op.create_table(
        "conversations",
        sa.Column("id",         sa.Integer(), primary_key=True, autoincrement=True),
        sa.Column("type",       sa.Enum("direct", "group", name="convtype"), nullable=False, server_default="direct"),
        sa.Column("group_id",   sa.Integer(), sa.ForeignKey("groups.id", ondelete="CASCADE"), nullable=True),
        sa.Column("created_at", sa.DateTime(), nullable=True),
        sa.Column("updated_at", sa.DateTime(), nullable=True),
    )

    # ── Participantes de conversación ─────────────────────────
    op.create_table(
        "conversation_participants",
        sa.Column("id",              sa.Integer(), primary_key=True, autoincrement=True),
        sa.Column("conversation_id", sa.Integer(), sa.ForeignKey("conversations.id", ondelete="CASCADE"), nullable=False),
        sa.Column("user_id",         sa.Integer(), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
        sa.Column("joined_at",       sa.DateTime(), nullable=True),
        sa.Column("last_read_at",    sa.DateTime(), nullable=True),
    )

    # ── Mensajes ──────────────────────────────────────────────
    op.create_table(
        "messages",
        sa.Column("id",              sa.Integer(), primary_key=True, autoincrement=True),
        sa.Column("conversation_id", sa.Integer(), sa.ForeignKey("conversations.id", ondelete="CASCADE"), nullable=False),
        sa.Column("sender_id",       sa.Integer(), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
        sa.Column("content",         sa.Text(), nullable=True),
        sa.Column("type",            sa.Enum("text", "file", name="msgtype"), nullable=False, server_default="text"),
        sa.Column("file_id",         sa.Integer(), sa.ForeignKey("files.id", ondelete="SET NULL"), nullable=True),
        sa.Column("is_read",         sa.Boolean(), nullable=False, server_default="0"),
        sa.Column("created_at",      sa.DateTime(), nullable=True),
        sa.Column("deleted_at",      sa.DateTime(), nullable=True),
    )


def downgrade() -> None:
    op.drop_table("messages")
    op.drop_table("conversation_participants")
    op.drop_table("conversations")
    op.drop_table("group_members")
    op.drop_table("groups")
    op.drop_table("friendships")