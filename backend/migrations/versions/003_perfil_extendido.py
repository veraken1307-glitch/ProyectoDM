"""Agregar campos de perfil extendido: nombre, apellido, celular, correo recuperacion, foto

Revision ID: 003_perfil_extendido
Revises: 002_trash
Create Date: 2025-01-03 00:00:00
"""
from typing import Sequence, Union
from alembic import op
import sqlalchemy as sa

revision: str = "003_perfil_extendido"
down_revision: Union[str, None] = "002_trash"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column("users", sa.Column("first_name",      sa.String(100), nullable=True))
    op.add_column("users", sa.Column("last_name",       sa.String(100), nullable=True))
    op.add_column("users", sa.Column("phone",           sa.String(20),  nullable=True))
    op.add_column("users", sa.Column("recovery_email",  sa.String(255), nullable=True))
    op.add_column("users", sa.Column("avatar_path",     sa.String(255), nullable=True))
    op.add_column("users", sa.Column("font_size",       sa.String(10),  nullable=True, server_default="medium"))
    op.add_column("users", sa.Column("sidebar_color",   sa.String(20),  nullable=True, server_default="#16150F"))
    op.add_column("users", sa.Column("language",        sa.String(10),  nullable=True, server_default="es"))


def downgrade() -> None:
    op.drop_column("users", "first_name")
    op.drop_column("users", "last_name")
    op.drop_column("users", "phone")
    op.drop_column("users", "recovery_email")
    op.drop_column("users", "avatar_path")
    op.drop_column("users", "font_size")
    op.drop_column("users", "sidebar_color")
    op.drop_column("users", "language")
