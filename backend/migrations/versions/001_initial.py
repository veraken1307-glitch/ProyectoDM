"""Crear tablas iniciales: users, verification_codes, files, quick_access

Revision ID: 001_initial
Revises: 
Create Date: 2025-01-01 00:00:00
"""
from typing import Sequence, Union
from alembic import op
import sqlalchemy as sa

revision: str = "001_initial"
down_revision: Union[str, None] = None
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # ── users ────────────────────────────────────────────────────────────────
    op.create_table(
        "users",
        sa.Column("id",              sa.Integer(),     primary_key=True, autoincrement=True),
        sa.Column("username",        sa.String(50),    nullable=False),
        sa.Column("email",           sa.String(255),   nullable=False),
        sa.Column("hashed_password", sa.String(255),   nullable=False),
        sa.Column("age",             sa.Integer(),     nullable=True),
        sa.Column("gender",          sa.String(20),    nullable=True),
        sa.Column("city",            sa.String(100),   nullable=True),
        sa.Column("country",         sa.String(100),   nullable=True),
        sa.Column("is_verified",     sa.Boolean(),     nullable=False, server_default="0"),
        sa.Column("is_active",       sa.Boolean(),     nullable=False, server_default="1"),
        sa.Column("accent_color",    sa.String(20),    nullable=True,  server_default="#C9A84C"),
        sa.Column("theme",           sa.String(10),    nullable=True,  server_default="dark"),
        sa.Column("created_at",      sa.DateTime(),    nullable=True),
        sa.Column("updated_at",      sa.DateTime(),    nullable=True),
    )
    op.create_index("ix_users_username", "users", ["username"], unique=True)
    op.create_index("ix_users_email",    "users", ["email"],    unique=True)
    op.create_index("ix_users_id",       "users", ["id"])

    # ── verification_codes ───────────────────────────────────────────────────
    op.create_table(
        "verification_codes",
        sa.Column("id",         sa.Integer(),  primary_key=True, autoincrement=True),
        sa.Column("user_id",    sa.Integer(),  sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
        sa.Column("code",       sa.String(10), nullable=False),
        sa.Column("expires_at", sa.DateTime(), nullable=False),
        sa.Column("used",       sa.Boolean(),  nullable=False, server_default="0"),
    )

    # ── files ────────────────────────────────────────────────────────────────
    op.create_table(
        "files",
        sa.Column("id",            sa.Integer(),    primary_key=True, autoincrement=True),
        sa.Column("owner_id",      sa.Integer(),    sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
        sa.Column("original_name", sa.String(255),  nullable=False),
        sa.Column("stored_name",   sa.String(255),  nullable=False),
        sa.Column("category",      sa.Enum(
            "image", "video", "audio", "document", "note",
            name="filecategory"
        ), nullable=False),
        sa.Column("mime_type",     sa.String(100),  nullable=True),
        sa.Column("size_bytes",    sa.BigInteger(), nullable=True, server_default="0"),
        sa.Column("note_content",  sa.Text(),       nullable=True),
        sa.Column("is_encrypted",  sa.Boolean(),    nullable=False, server_default="1"),
        sa.Column("is_quick",      sa.Boolean(),    nullable=False, server_default="0"),
        sa.Column("created_at",    sa.DateTime(),   nullable=True),
        sa.Column("updated_at",    sa.DateTime(),   nullable=True),
    )
    op.create_index("ix_files_id",       "files", ["id"])
    op.create_index("ix_files_owner_id", "files", ["owner_id"])

    # ── quick_access ─────────────────────────────────────────────────────────
    op.create_table(
        "quick_access",
        sa.Column("id",       sa.Integer(), primary_key=True, autoincrement=True),
        sa.Column("user_id",  sa.Integer(), sa.ForeignKey("users.id",  ondelete="CASCADE"), nullable=False),
        sa.Column("file_id",  sa.Integer(), sa.ForeignKey("files.id",  ondelete="CASCADE"), nullable=False),
        sa.Column("added_at", sa.DateTime(), nullable=True),
    )


def downgrade() -> None:
    """Elimina todas las tablas en orden inverso (respeta claves foráneas)."""
    op.drop_table("quick_access")
    op.drop_index("ix_files_owner_id", table_name="files")
    op.drop_index("ix_files_id",       table_name="files")
    op.drop_table("files")
    op.drop_table("verification_codes")
    op.drop_index("ix_users_email",    table_name="users")
    op.drop_index("ix_users_username", table_name="users")
    op.drop_index("ix_users_id",       table_name="users")
    op.drop_table("users")
