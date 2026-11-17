"""
Modelos completos incluyendo sistema de mensajería y amigos.
Reemplaza app/models/models.py completo.
"""
from datetime import datetime, timezone
from sqlalchemy import (
    Boolean, Column, DateTime, Enum, ForeignKey,
    Integer, String, BigInteger, Text
)
from sqlalchemy.orm import relationship
import enum

from ..core.database import Base

# ── Categorías de archivos ──────────────────────────────────────

class FileCategory(str, enum.Enum):
    image    = "image"
    video    = "video"
    audio    = "audio"
    document = "document"
    note     = "note"

# ── Estados de amistad ──────────────────────────────────────

class FriendStatus(str, enum.Enum):
    pending  = "pending"
    accepted = "accepted"
    rejected = "rejected"

# ── Roles en grupo ──────────────────────────────────────

class GroupRole(str, enum.Enum):
    admin  = "admin"
    member = "member"

# ── Tipos de conversación ──────────────────────────────────────

class ConvType(str, enum.Enum):
    direct = "direct"
    group  = "group"

# ── Tipos de mensaje ──────────────────────────────────────

class MsgType(str, enum.Enum):
    text   = "text"
    file   = "file"
    system = "system"

# ── Usuarios ──────────────────────────────────────

class User(Base):
    __tablename__ = "users"

    id               = Column(Integer, primary_key=True, index=True)
    username         = Column(String(50),  unique=True, index=True, nullable=False)
    email            = Column(String(255), unique=True, index=True, nullable=False)
    hashed_password  = Column(String(255), nullable=False)
    first_name       = Column(String(100), nullable=True)
    last_name        = Column(String(100), nullable=True)
    age              = Column(Integer,     nullable=True)
    gender           = Column(String(20),  nullable=True)
    city             = Column(String(100), nullable=True)
    country          = Column(String(100), nullable=True)
    phone            = Column(String(20),  nullable=True)
    recovery_email   = Column(String(255), nullable=True)
    avatar_path      = Column(String(255), nullable=True)
    is_verified      = Column(Boolean, default=False, nullable=False)
    is_active        = Column(Boolean, default=True,  nullable=False)
    visible_en_busqueda = Column(Boolean, default=False, nullable=False)
    bio              = Column(String(300), nullable=True)
    status           = Column(String(50),  nullable=True)  # disponible, ocupado, ausente, no_molestar
    social_links     = Column(String(500), nullable=True)  # JSON string: {"instagram":"...","twitter":"..."}
    privacy_settings = Column(String(500), nullable=True)  # JSON string: {"show_email":"friends",...}
    accent_color     = Column(String(20),  default="#C9A84C")
    theme            = Column(String(10),  default="dark")
    font_size        = Column(String(10),  default="medium")
    sidebar_color    = Column(String(20),  default="#16150F")
    language         = Column(String(10),  default="es")
    trash_days       = Column(Integer,     default=7)
    created_at       = Column(DateTime, default=lambda: datetime.now(timezone.utc))
    updated_at       = Column(DateTime, default=lambda: datetime.now(timezone.utc),
                              onupdate=lambda: datetime.now(timezone.utc))

    files            = relationship("File",             back_populates="owner",    cascade="all, delete")
    quick_access     = relationship("QuickAccess",      back_populates="user",     cascade="all, delete")
    verif_codes      = relationship("VerificationCode", back_populates="user",     cascade="all, delete")
    sent_requests    = relationship("Friendship", foreign_keys="Friendship.sender_id",   back_populates="sender",   cascade="all, delete")
    received_requests= relationship("Friendship", foreign_keys="Friendship.receiver_id", back_populates="receiver", cascade="all, delete")
    group_memberships= relationship("GroupMember",      back_populates="user",     cascade="all, delete")
    messages_sent    = relationship("Message",          back_populates="sender",   cascade="all, delete")
    conv_participations = relationship("ConversationParticipant", back_populates="user", cascade="all, delete")

# ── Códigos de verificación ──────────────────────────────────────

class VerificationCode(Base):
    __tablename__ = "verification_codes"
    id         = Column(Integer, primary_key=True)
    user_id    = Column(Integer, ForeignKey("users.id"), nullable=False)
    code       = Column(String(10), nullable=False)
    expires_at = Column(DateTime,   nullable=False)
    used       = Column(Boolean,    default=False)
    user = relationship("User", back_populates="verif_codes")

# ── Archivos ──────────────────────────────────────

class File(Base):
    __tablename__ = "files"
    id            = Column(Integer,    primary_key=True, index=True)
    owner_id      = Column(Integer,    ForeignKey("users.id"), nullable=False)
    original_name = Column(String(255), nullable=False)
    stored_name   = Column(String(255), nullable=False)
    category      = Column(Enum(FileCategory), nullable=False)
    mime_type     = Column(String(100), nullable=True)
    size_bytes    = Column(BigInteger,  default=0)
    note_content  = Column(Text,        nullable=True)
    is_encrypted  = Column(Boolean,     default=True)
    is_quick      = Column(Boolean,     default=False)
    deleted_at    = Column(DateTime,    nullable=True)
    created_at    = Column(DateTime,    default=lambda: datetime.now(timezone.utc))
    updated_at    = Column(DateTime,    default=lambda: datetime.now(timezone.utc),
                           onupdate=lambda: datetime.now(timezone.utc))
    owner         = relationship("User",        back_populates="files")
    quick_entries = relationship("QuickAccess", back_populates="file", cascade="all, delete")

# ── Acceso rápido ──────────────────────────────────────

class QuickAccess(Base):
    __tablename__ = "quick_access"
    id       = Column(Integer, primary_key=True)
    user_id  = Column(Integer, ForeignKey("users.id"), nullable=False)
    file_id  = Column(Integer, ForeignKey("files.id"), nullable=False)
    added_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))
    user = relationship("User", back_populates="quick_access")
    file = relationship("File", back_populates="quick_entries")

# ── Amistad ──────────────────────────────────────

class Friendship(Base):
    __tablename__ = "friendships"
    id          = Column(Integer, primary_key=True)
    sender_id   = Column(Integer, ForeignKey("users.id"), nullable=False)
    receiver_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    status      = Column(Enum(FriendStatus), default=FriendStatus.pending, nullable=False)
    created_at  = Column(DateTime, default=lambda: datetime.now(timezone.utc))
    updated_at  = Column(DateTime, default=lambda: datetime.now(timezone.utc),
                         onupdate=lambda: datetime.now(timezone.utc))
    sender   = relationship("User", foreign_keys=[sender_id],   back_populates="sent_requests")
    receiver = relationship("User", foreign_keys=[receiver_id], back_populates="received_requests")

# ── Grupos ──────────────────────────────────────

class Group(Base):
    __tablename__ = "groups"
    id          = Column(Integer, primary_key=True)
    name        = Column(String(100), nullable=False)
    description = Column(String(255), nullable=True)
    owner_id    = Column(Integer, ForeignKey("users.id"), nullable=False)
    avatar_path = Column(String(255), nullable=True)
    created_at  = Column(DateTime, default=lambda: datetime.now(timezone.utc))
    owner   = relationship("User")
    members = relationship("GroupMember", back_populates="group", cascade="all, delete")

# ── Miembros de grupo ──────────────────────────────────────

class GroupMember(Base):
    __tablename__ = "group_members"
    id        = Column(Integer, primary_key=True)
    group_id  = Column(Integer, ForeignKey("groups.id"), nullable=False)
    user_id   = Column(Integer, ForeignKey("users.id"),  nullable=False)
    role      = Column(Enum(GroupRole), default=GroupRole.member, nullable=False)
    joined_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))
    group = relationship("Group",  back_populates="members")
    user  = relationship("User",   back_populates="group_memberships")

# ── Conversaciones ──────────────────────────────────────

class Conversation(Base):
    __tablename__ = "conversations"
    id         = Column(Integer, primary_key=True)
    type       = Column(Enum(ConvType), default=ConvType.direct, nullable=False)
    group_id   = Column(Integer, ForeignKey("groups.id"), nullable=True)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))
    updated_at = Column(DateTime, default=lambda: datetime.now(timezone.utc),
                        onupdate=lambda: datetime.now(timezone.utc))
    participants = relationship("ConversationParticipant", back_populates="conversation", cascade="all, delete")
    messages     = relationship("Message", back_populates="conversation", cascade="all, delete")

# ── Participantes de conversación ──────────────────────────────

class ConversationParticipant(Base):
    __tablename__ = "conversation_participants"
    id              = Column(Integer, primary_key=True)
    conversation_id = Column(Integer, ForeignKey("conversations.id"), nullable=False)
    user_id         = Column(Integer, ForeignKey("users.id"),         nullable=False)
    joined_at       = Column(DateTime, default=lambda: datetime.now(timezone.utc))
    last_read_at    = Column(DateTime, nullable=True)
    conversation = relationship("Conversation", back_populates="participants")
    user         = relationship("User",         back_populates="conv_participations")

# ── Mensajes ──────────────────────────────────────

class Message(Base):
    __tablename__ = "messages"
    id              = Column(Integer, primary_key=True)
    conversation_id = Column(Integer, ForeignKey("conversations.id"), nullable=False)
    sender_id       = Column(Integer, ForeignKey("users.id"),         nullable=False)
    content         = Column(Text,    nullable=True)
    type            = Column(Enum(MsgType), default=MsgType.text, nullable=False)
    file_id         = Column(Integer, ForeignKey("files.id"), nullable=True)
    is_read         = Column(Boolean, default=False, nullable=False)
    created_at      = Column(DateTime, default=lambda: datetime.now(timezone.utc))
    deleted_at      = Column(DateTime, nullable=True)
    conversation = relationship("Conversation", back_populates="messages")
    sender       = relationship("User",         back_populates="messages_sent")
    shared_file  = relationship("File")

# ── Preferencias de chat ──────────────────────────────────────

class ChatPreference(Base):
    __tablename__ = "chat_preferences"
    id              = Column(Integer, primary_key=True)
    user_id         = Column(Integer, ForeignKey("users.id"), nullable=False)
    conversation_id = Column(Integer, ForeignKey("conversations.id"), nullable=False)
    bg_color        = Column(String(20),  default="#0E0D0B")
    msg_color       = Column(String(20),  default="#C9A84C")
    nickname        = Column(String(50),  nullable=True)
    updated_at      = Column(DateTime, default=lambda: datetime.now(timezone.utc),
                             onupdate=lambda: datetime.now(timezone.utc))
    user         = relationship("User")
    conversation = relationship("Conversation")


# ── Enlaces compartidos temporales ──────────────────────────────

class SharedLink(Base):
    __tablename__ = "shared_links"
    id             = Column(Integer, primary_key=True, index=True)
    token          = Column(String(64), unique=True, index=True, nullable=False)
    file_id        = Column(Integer, ForeignKey("files.id", ondelete="CASCADE"), nullable=False)
    user_id        = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    expires_at     = Column(DateTime, nullable=False)
    download_count = Column(Integer, default=0, nullable=False)
    password_hash  = Column(String(255), nullable=True)
    created_at     = Column(DateTime, default=lambda: datetime.now(timezone.utc))

    file = relationship("File")
    user = relationship("User")


# ── Historial de actividad (Auditoría) ───────────────────────────

class ActivityLog(Base):
    __tablename__ = "activity_logs"
    id          = Column(Integer, primary_key=True, index=True)
    user_id     = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    action      = Column(String(50), nullable=False)
    description = Column(String(255), nullable=False)
    ip_address  = Column(String(50), nullable=True)
    created_at  = Column(DateTime, default=lambda: datetime.now(timezone.utc), index=True)

    user = relationship("User")
