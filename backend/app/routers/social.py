"""
Router social — app/routers/social.py

"""
from datetime import datetime, timezone, timedelta
from typing import Optional, List
from fastapi import APIRouter, Depends, HTTPException, UploadFile, File
from fastapi.responses import Response
from sqlalchemy.orm import Session
from pathlib import Path
import uuid

from ..core.database import get_db
from ..core.dependencies import get_current_user
from ..core.config import settings
from ..core.encryption import encrypt_file, decrypt_file
from ..services.storage_service import save_encrypted_file, read_encrypted_file
from ..models.models import (
    User, Friendship, FriendStatus, Group, GroupMember, GroupRole,
    Conversation, ConversationParticipant, Message, ConvType, MsgType,
    File as FileModel, FileCategory
)

router = APIRouter(prefix="/social", tags=["Social"])

EXT_CAT = {
    "jpg":"image","jpeg":"image","png":"image","gif":"image","webp":"image",
    "mp4":"video","mov":"video","avi":"video","mp3":"audio","wav":"audio",
    "m4a":"audio","ogg":"audio","pdf":"document","docx":"document",
    "xlsx":"document","txt":"note","md":"note"
}

def _upload_dir(user_id: int) -> Path:
    p = settings.upload_path / str(user_id)
    p.mkdir(parents=True, exist_ok=True)
    return p

def _is_participant(conv_id: int, user_id: int, db: Session) -> bool:
    return db.query(ConversationParticipant).filter(
        ConversationParticipant.conversation_id == conv_id,
        ConversationParticipant.user_id == user_id,
    ).first() is not None

@router.get("/users/search")
def search_users(q: str, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    if len(q) < 2: raise HTTPException(400, "Escribe al menos 2 caracteres.")
    users = db.query(User).filter(User.id != current_user.id, User.is_verified == True, User.visible_en_busqueda == True, User.username.ilike(f"%{q}%")).limit(20).all()
    return [{"id": u.id, "username": u.username, "first_name": u.first_name, "last_name": u.last_name, "avatar_path": u.avatar_path} for u in users]

@router.get("/users/{user_id}/profile")
def get_user_profile(user_id: int, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    """Devuelve el perfil público de un usuario filtrado por su configuración de privacidad."""
    import json
    target = db.query(User).filter(User.id == user_id, User.is_active == True).first()
    if not target: raise HTTPException(404, "Usuario no encontrado.")

    friendship = db.query(Friendship).filter(
        Friendship.status == FriendStatus.accepted,
        ((Friendship.sender_id == current_user.id) & (Friendship.receiver_id == user_id)) |
        ((Friendship.sender_id == user_id) & (Friendship.receiver_id == current_user.id))
    ).first()
    is_friend = friendship is not None
    is_self   = current_user.id == user_id

    try:
        priv = json.loads(target.privacy_settings or '{}')
    except Exception:
        priv = {}

    defaults = {
        "show_email":        "friends",
        "show_phone":        "nobody",
        "show_age":          "everyone",
        "show_gender":       "everyone",
        "show_location":     "everyone",
        "show_bio":          "everyone",
        "show_social_links": "everyone",
        "show_status":       "everyone",
    }
    priv = {**defaults, **priv}

    def visible(key):
        v = priv.get(key, "everyone")
        if is_self:         return True
        if v == "everyone": return True
        if v == "friends":  return is_friend
        return False

    return {
        "id":           target.id,
        "username":     target.username,
        "first_name":   target.first_name,
        "last_name":    target.last_name,
        "avatar_path":  target.avatar_path,
        "status":       target.status       if visible("show_status")       else None,
        "bio":          target.bio          if visible("show_bio")          else None,
        "social_links": target.social_links if visible("show_social_links") else None,
        "email":        target.email        if visible("show_email")        else None,
        "phone":        target.phone        if visible("show_phone")        else None,
        "age":          target.age          if visible("show_age")          else None,
        "gender":       target.gender       if visible("show_gender")       else None,
        "city":         target.city         if visible("show_location")     else None,
        "country":      target.country      if visible("show_location")     else None,
        "is_friend":    is_friend,
    }

# ── Amigos ────────────────────────────────────────────────────

@router.get("/friends")
def get_friends(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    fs = db.query(Friendship).filter(Friendship.status == FriendStatus.accepted,
        (Friendship.sender_id == current_user.id) | (Friendship.receiver_id == current_user.id)).all()
    friends = [f.receiver if f.sender_id == current_user.id else f.sender for f in fs]
    return [{"id": u.id, "username": u.username, "first_name": u.first_name, "last_name": u.last_name, "avatar_path": u.avatar_path} for u in friends]

@router.get("/friends/requests")
def get_friend_requests(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    fs = db.query(Friendship).filter(Friendship.receiver_id == current_user.id, Friendship.status == FriendStatus.pending).all()
    return [{"id": f.id, "status": f.status, "sender": {"id": f.sender.id, "username": f.sender.username, "first_name": f.sender.first_name, "last_name": f.sender.last_name, "avatar_path": f.sender.avatar_path}, "created_at": f.created_at} for f in fs]

@router.post("/friends/request")
def send_friend_request(receiver_id: int, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    if receiver_id == current_user.id: raise HTTPException(400, "No puedes enviarte solicitud a ti mismo.")
    receiver = db.query(User).filter(User.id == receiver_id).first()
    if not receiver: raise HTTPException(404, "Usuario no encontrado.")
    existing = db.query(Friendship).filter(
        ((Friendship.sender_id == current_user.id) & (Friendship.receiver_id == receiver_id)) |
        ((Friendship.sender_id == receiver_id) & (Friendship.receiver_id == current_user.id))
    ).first()
    if existing:
        if existing.status == FriendStatus.accepted: raise HTTPException(400, "Ya son amigos.")
        if existing.status == FriendStatus.pending: raise HTTPException(400, "Solicitud pendiente.")
    db.add(Friendship(sender_id=current_user.id, receiver_id=receiver_id, status=FriendStatus.pending))
    db.commit()
    return {"message": f"Solicitud enviada a {receiver.username}."}

@router.put("/friends/{fid}/accept")
def accept_request(fid: int, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    f = db.query(Friendship).filter(Friendship.id == fid, Friendship.receiver_id == current_user.id, Friendship.status == FriendStatus.pending).first()
    if not f: raise HTTPException(404, "Solicitud no encontrada.")
    f.status = FriendStatus.accepted; db.commit()
    return {"message": "Solicitud aceptada."}

@router.put("/friends/{fid}/reject")
def reject_request(fid: int, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    f = db.query(Friendship).filter(Friendship.id == fid, Friendship.receiver_id == current_user.id, Friendship.status == FriendStatus.pending).first()
    if not f: raise HTTPException(404, "Solicitud no encontrada.")
    f.status = FriendStatus.rejected; db.commit()
    return {"message": "Solicitud rechazada."}

@router.delete("/friends/{fid}")
def remove_friend(fid: int, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    f = db.query(Friendship).filter(Friendship.id == fid, Friendship.status == FriendStatus.accepted,
        (Friendship.sender_id == current_user.id) | (Friendship.receiver_id == current_user.id)).first()
    if not f: raise HTTPException(404, "Amistad no encontrada.")
    db.delete(f); db.commit()
    return {"message": "Amistad eliminada."}

# ── Grupos ────────────────────────────────────────────────────

@router.get("/groups")
def get_groups(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    ms = db.query(GroupMember).filter(GroupMember.user_id == current_user.id).all()
    return [{"id": m.group.id, "name": m.group.name, "description": m.group.description, "owner_id": m.group.owner_id, "created_at": m.group.created_at,
             "member_count": db.query(GroupMember).filter(GroupMember.group_id == m.group.id).count()} for m in ms]

@router.post("/groups")
def create_group(name: str, description: Optional[str] = None, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    g = Group(name=name, description=description, owner_id=current_user.id)
    db.add(g); db.flush()
    db.add(GroupMember(group_id=g.id, user_id=current_user.id, role=GroupRole.admin))
    conv = Conversation(type=ConvType.group, group_id=g.id)
    db.add(conv); db.flush()
    db.add(ConversationParticipant(conversation_id=conv.id, user_id=current_user.id))
    db.commit(); db.refresh(g)
    return {"id": g.id, "name": g.name, "description": g.description, "owner_id": g.owner_id, "created_at": g.created_at, "member_count": 1}

@router.post("/groups/{gid}/members")
def add_member(gid: int, user_id: int, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    g = db.query(Group).filter(Group.id == gid).first()
    if not g: raise HTTPException(404, "Grupo no encontrado.")
    if g.owner_id != current_user.id: raise HTTPException(403, "Solo el dueño puede agregar miembros.")
    if db.query(GroupMember).filter(GroupMember.group_id == gid, GroupMember.user_id == user_id).first(): raise HTTPException(400, "Ya es miembro.")
    u = db.query(User).filter(User.id == user_id).first()
    if not u: raise HTTPException(404, "Usuario no encontrado.")
    db.add(GroupMember(group_id=gid, user_id=user_id))
    conv = db.query(Conversation).filter(Conversation.group_id == gid).first()
    if conv: db.add(ConversationParticipant(conversation_id=conv.id, user_id=user_id))
    db.commit()
    return {"message": f"{u.username} agregado."}

# ── Conversaciones ────────────────────────────────────────────

@router.get("/conversations")
def get_conversations(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    ps = db.query(ConversationParticipant).filter(ConversationParticipant.user_id == current_user.id).all()
    result = []
    for p in ps:
        conv = p.conversation
        participants = [{"id": cp.user.id, "username": cp.user.username, "first_name": cp.user.first_name,
                         "last_name": cp.user.last_name, "avatar_path": cp.user.avatar_path}
                        for cp in conv.participants if cp.user_id != current_user.id]
        last = db.query(Message).filter(Message.conversation_id == conv.id, Message.deleted_at == None).order_by(Message.created_at.desc()).first()
        unread = db.query(Message).filter(Message.conversation_id == conv.id, Message.sender_id != current_user.id,
                                          Message.is_read == False, Message.deleted_at == None).count()
        result.append({"id": conv.id, "type": conv.type, "group_id": conv.group_id,
            "updated_at": conv.updated_at or conv.created_at, "participants": participants,
            "last_message": {"id": last.id, "content": last.content, "type": last.type,
                "created_at": last.created_at, "file_id": last.file_id,
                "sender": {"id": last.sender.id, "username": last.sender.username}} if last else None,
            "unread_count": unread})
    return sorted(result, key=lambda x: x["updated_at"], reverse=True)

@router.post("/conversations")
def create_conversation(receiver_id: int, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    if not db.query(User).filter(User.id == receiver_id).first(): raise HTTPException(404, "Usuario no encontrado.")
    for conv in db.query(Conversation).join(ConversationParticipant).filter(
            Conversation.type == ConvType.direct, ConversationParticipant.user_id == current_user.id).all():
        if any(p.user_id == receiver_id for p in conv.participants): return {"id": conv.id, "existing": True}
    conv = Conversation(type=ConvType.direct); db.add(conv); db.flush()
    for uid in [current_user.id, receiver_id]: db.add(ConversationParticipant(conversation_id=conv.id, user_id=uid))
    db.commit()
    return {"id": conv.id, "existing": False}

@router.get("/conversations/{cid}/messages")
def get_messages(cid: int, skip: int = 0, limit: int = 50, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    if not _is_participant(cid, current_user.id, db): raise HTTPException(403, "No eres participante.")
    msgs = db.query(Message).filter(Message.conversation_id == cid, Message.deleted_at == None).order_by(Message.created_at.desc()).offset(skip).limit(limit).all()
    db.query(Message).filter(Message.conversation_id == cid, Message.sender_id != current_user.id, Message.is_read == False).update({"is_read": True})
    db.commit()
    return [{"id": m.id, "conversation_id": m.conversation_id,
             "sender": {"id": m.sender.id, "username": m.sender.username, "first_name": m.sender.first_name, "last_name": m.sender.last_name, "avatar_path": m.sender.avatar_path},
             "content": m.content, "type": m.type, "file_id": m.file_id,
             "file_name": m.shared_file.original_name if m.file_id and m.shared_file else None,
             "file_mime": m.shared_file.mime_type if m.file_id and m.shared_file else None,
             "is_read": m.is_read, "created_at": m.created_at} for m in reversed(msgs)]

@router.post("/conversations/{cid}/messages")
def send_message(cid: int, content: Optional[str] = None, file_id: Optional[int] = None,
                 db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    if not _is_participant(cid, current_user.id, db): raise HTTPException(403, "No eres participante.")
    if not content and not file_id: raise HTTPException(400, "Mensaje vacío.")
    if file_id and not db.query(FileModel).filter(FileModel.id == file_id, FileModel.owner_id == current_user.id).first():
        raise HTTPException(404, "Archivo no encontrado.")
    msg = Message(conversation_id=cid, sender_id=current_user.id, content=content,
                  type=MsgType.file if file_id else MsgType.text, file_id=file_id)
    db.add(msg)
    conv = db.query(Conversation).filter(Conversation.id == cid).first()
    conv.updated_at = datetime.now(timezone.utc)
    db.commit(); db.refresh(msg)
    return {"id": msg.id, "conversation_id": msg.conversation_id,
            "sender": {"id": current_user.id, "username": current_user.username, "first_name": current_user.first_name, "last_name": current_user.last_name, "avatar_path": current_user.avatar_path},
            "content": msg.content, "type": msg.type, "file_id": msg.file_id,
            "file_name": msg.shared_file.original_name if msg.file_id and msg.shared_file else None,
            "file_mime": msg.shared_file.mime_type if msg.file_id and msg.shared_file else None,
            "is_read": msg.is_read, "created_at": msg.created_at}

# ── Subir archivo del dispositivo y compartir en chat ─────────

@router.post("/conversations/{cid}/upload")
async def upload_and_share(cid: int, file: UploadFile = File(...),
                            db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    """Sube un archivo del dispositivo y lo comparte en el chat."""
    if not _is_participant(cid, current_user.id, db): raise HTTPException(403, "No eres participante.")
    content = await file.read()
    if len(content) > settings.max_file_size_bytes: raise HTTPException(413, f"Archivo muy grande (máx {settings.MAX_FILE_SIZE_MB}MB).")
    ext = (file.filename or "").rsplit(".", 1)[-1].lower()
    cat = FileCategory(EXT_CAT.get(ext, "document"))
    encrypted = encrypt_file(content)
    stored_name = f"{uuid.uuid4().hex}.enc"
    save_encrypted_file(current_user.id, stored_name, encrypted)
    db_file = FileModel(owner_id=current_user.id, original_name=file.filename, stored_name=stored_name,
                        category=cat, mime_type=file.content_type, size_bytes=len(content), is_encrypted=True)
    db.add(db_file); db.flush()
    msg = Message(conversation_id=cid, sender_id=current_user.id, type=MsgType.file, file_id=db_file.id)
    db.add(msg)
    conv = db.query(Conversation).filter(Conversation.id == cid).first()
    conv.updated_at = datetime.now(timezone.utc)
    db.commit()
    return {"message": "Archivo compartido.", "file_id": db_file.id}

# ── Ver archivo compartido en mensaje ─────────────────────────

@router.get("/messages/{mid}/file")
def view_shared_file(mid: int, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    msg = db.query(Message).filter(Message.id == mid, Message.deleted_at == None).first()
    if not msg: raise HTTPException(404, "Mensaje no encontrado.")
    if not _is_participant(msg.conversation_id, current_user.id, db): raise HTTPException(403, "Sin acceso.")
    f = db.query(FileModel).filter(FileModel.id == msg.file_id).first()
    if not f: raise HTTPException(404, "Archivo no encontrado.")
    encrypted_data = read_encrypted_file(f.owner_id, f.stored_name)
    if encrypted_data is None: raise HTTPException(404, "Archivo físico no encontrado.")
    data = decrypt_file(encrypted_data)
    return Response(content=data, media_type=f.mime_type or "application/octet-stream",
        headers={"Content-Disposition": f'inline; filename="{f.original_name}"'})

# ── Eliminar mensaje (límite 1 minuto) ────────────────────────

@router.delete("/messages/{mid}")
def delete_message(mid: int, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    m = db.query(Message).filter(Message.id == mid, Message.sender_id == current_user.id, Message.deleted_at == None).first()
    if not m: raise HTTPException(404, "Mensaje no encontrado.")
    now = datetime.now(timezone.utc)
    created = m.created_at.replace(tzinfo=timezone.utc) if m.created_at.tzinfo is None else m.created_at
    if (now - created) > timedelta(minutes=1):
        raise HTTPException(400, "Solo puedes eliminar mensajes dentro del primer minuto.")
    m.deleted_at = now; db.commit()
    return {"message": "Mensaje eliminado."}

# ── Preferencias de chat ──────────────────────────────────────

@router.get("/conversations/{cid}/preferences")
def get_chat_preferences(cid: int, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    from ..models.models import ChatPreference
    if not _is_participant(cid, current_user.id, db): raise HTTPException(403, "Sin acceso.")
    pref = db.query(ChatPreference).filter(ChatPreference.conversation_id == cid, ChatPreference.user_id == current_user.id).first()
    if not pref:
        return {"bg_color": "#0E0D0B", "msg_color": "#C9A84C", "nickname": None}
    return {"bg_color": pref.bg_color, "msg_color": pref.msg_color, "nickname": pref.nickname}

@router.put("/conversations/{cid}/preferences")
def update_chat_preferences(
    cid: int,
    bg_color: Optional[str] = None,
    msg_color: Optional[str] = None,
    nickname: Optional[str] = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    from ..models.models import ChatPreference
    if not _is_participant(cid, current_user.id, db): raise HTTPException(403, "Sin acceso.")
    pref = db.query(ChatPreference).filter(ChatPreference.conversation_id == cid, ChatPreference.user_id == current_user.id).first()
    if not pref:
        pref = ChatPreference(user_id=current_user.id, conversation_id=cid)
        db.add(pref)

    old_nickname = pref.nickname
    if bg_color:  pref.bg_color  = bg_color
    if msg_color: pref.msg_color = msg_color
    if nickname is not None: pref.nickname = nickname
    db.commit()

    # Mensaje de sistema si cambió el apodo
    system_msg_data = None
    if nickname is not None and nickname != old_nickname and nickname.strip():
        try:
            other = db.query(ConversationParticipant).filter(
                ConversationParticipant.conversation_id == cid,
                ConversationParticipant.user_id != current_user.id
            ).first()
            other_name = other.user.username if other else "alguien"
            system_text = f"{current_user.username} le puso el apodo '{nickname}' a {other_name}"
            sys_msg = Message(
                conversation_id=cid,
                sender_id=current_user.id,
                content=system_text,
                type=MsgType.system
            )
            db.add(sys_msg)
            conv = db.query(Conversation).filter(Conversation.id == cid).first()
            conv.updated_at = datetime.now(timezone.utc)
            db.commit()
            db.refresh(sys_msg)
            system_msg_data = {
                "id": sys_msg.id,
                "conversation_id": sys_msg.conversation_id,
                "sender": {"id": current_user.id, "username": current_user.username,
                           "first_name": current_user.first_name, "last_name": current_user.last_name,
                           "avatar_path": current_user.avatar_path},
                "content": sys_msg.content,
                "type": sys_msg.type.value if hasattr(sys_msg.type, "value") else sys_msg.type,
                "file_id": None, "file_name": None, "file_mime": None,
                "is_read": False, "created_at": sys_msg.created_at
            }
        except Exception:
            db.rollback()

    return {"message": "Preferencias guardadas.", "bg_color": pref.bg_color, "msg_color": pref.msg_color,
            "nickname": pref.nickname, "system_message": system_msg_data}

@router.get("/conversations/{cid}/nickname/{user_id}")
def get_nickname(cid: int, user_id: int, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    """Obtiene el apodo que current_user le puso a user_id en esta conversación."""
    from ..models.models import ChatPreference
    pref = db.query(ChatPreference).filter(ChatPreference.conversation_id == cid, ChatPreference.user_id == current_user.id).first()
    return {"nickname": pref.nickname if pref else None}