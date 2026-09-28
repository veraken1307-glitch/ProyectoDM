"""
Servidor de señalización WebRTC — app/routers/signaling.py

Flujo:
  1. Llamante abre WS /ws/call/{conv_id}  con token en query param
  2. Envía   { type: "call",    callType: "audio"|"video", to: user_id }
  3. Receptor recibe { type: "incoming_call", from, callType, convId }
  4. Receptor acepta: { type: "answer_call" }  → llamante recibe "call_accepted"
  5. Intercambio de offer / answer / ice-candidate hasta conexión P2P directa
  6. Cualquiera envía { type: "end_call" } → ambos cierran
"""
import json
from typing import Dict, Set
from fastapi import APIRouter, WebSocket, WebSocketDisconnect, Query, Depends
from sqlalchemy.orm import Session

from ..core.database import get_db
from ..core.security import decode_token
from ..models.models import User, ConversationParticipant

router = APIRouter(tags=["Señalización WebRTC"])

# conv_id → set de WebSockets activos en esa sala
_rooms: Dict[int, Dict[int, WebSocket]] = {}   # conv_id → { user_id: ws }
_online: Dict[int, WebSocket] = {}             # user_id → ws  (sala global)


def _get_user_from_token(token: str, db: Session) -> User | None:
    payload = decode_token(token)
    if not payload:
        return None
    user = db.query(User).filter(User.id == int(payload["sub"])).first()
    return user if user and user.is_active else None


def _is_participant(conv_id: int, user_id: int, db: Session) -> bool:
    return db.query(ConversationParticipant).filter(
        ConversationParticipant.conversation_id == conv_id,
        ConversationParticipant.user_id == user_id,
    ).first() is not None


async def _send(ws: WebSocket, data: dict):
    try:
        await ws.send_text(json.dumps(data))
    except Exception:
        pass


@router.websocket("/ws/signal")
async def global_signal(
    websocket: WebSocket,
    token: str = Query(...),
    db: Session = Depends(get_db),
):
    """Canal global: cada usuario conectado recibe llamadas entrantes aquí."""
    user = _get_user_from_token(token, db)
    if not user:
        await websocket.close(code=4001)
        return
    await websocket.accept()
    _online[user.id] = websocket
    try:
        while True:
            await websocket.receive_text()
    except WebSocketDisconnect:
        pass
    finally:
        # Solo limpiar si este WS sigue siendo el registrado (evita borrar otro tab)
        if _online.get(user.id) is websocket:
            _online.pop(user.id, None)


@router.websocket("/ws/call/{conv_id}")
async def call_signaling(
    conv_id: int,
    websocket: WebSocket,
    token: str = Query(...),
    db: Session = Depends(get_db),
):
    # Autenticar
    user = _get_user_from_token(token, db)
    if not user:
        await websocket.close(code=4001)
        return

    # Verificar participación
    if not _is_participant(conv_id, user.id, db):
        await websocket.close(code=4003)
        return

    await websocket.accept()

    # Registrar en la sala
    if conv_id not in _rooms:
        _rooms[conv_id] = {}
    _rooms[conv_id][user.id] = websocket

    try:
        while True:
            raw = await websocket.receive_text()
            try:
                msg = json.loads(raw)
            except json.JSONDecodeError:
                continue

            msg_type = msg.get("type")
            room = _rooms.get(conv_id, {})

            # ── Iniciar llamada ──────────────────────────────────────
            if msg_type == "call":
                payload = {
                    "type": "incoming_call",
                    "from": user.id,
                    "fromUsername": user.username,
                    "fromFirstName": user.first_name,
                    "callType": msg.get("callType", "audio"),
                    "convId": conv_id,
                }
                # Notificar en la sala de la conv (si ya está conectado)
                for uid, ws in room.items():
                    if uid != user.id:
                        await _send(ws, payload)
                # También notificar por canal global (para recibir en cualquier página)
                target_id = msg.get("to")
                if target_id and target_id in _online and target_id not in room:
                    await _send(_online[target_id], payload)

            # ── Aceptar llamada ──────────────────────────────────────
            elif msg_type == "answer_call":
                caller_id = msg.get("to")
                if caller_id and caller_id in room:
                    await _send(room[caller_id], {
                        "type": "call_accepted",
                        "from": user.id,
                        "fromUsername": user.username,
                    })

            # ── Rechazar / colgar ────────────────────────────────────
            elif msg_type == "end_call":
                for uid, ws in room.items():
                    if uid != user.id:
                        await _send(ws, {
                            "type": "call_ended",
                            "from": user.id,
                        })

            # ── SDP offer / answer ───────────────────────────────────
            elif msg_type in ("offer", "answer"):
                target_id = msg.get("to")
                if target_id and target_id in room:
                    await _send(room[target_id], {
                        "type": msg_type,
                        "from": user.id,
                        "sdp": msg.get("sdp"),
                    })

            # ── ICE candidate ────────────────────────────────────────
            elif msg_type == "ice-candidate":
                target_id = msg.get("to")
                if target_id and target_id in room:
                    await _send(room[target_id], {
                        "type": "ice-candidate",
                        "from": user.id,
                        "candidate": msg.get("candidate"),
                    })

    except WebSocketDisconnect:
        pass
    finally:
        # Snapshot antes de modificar para evitar RuntimeError al iterar
        room = _rooms.get(conv_id, {})
        room.pop(user.id, None)
        notify_targets = list(room.items())
        for uid, ws in notify_targets:
            await _send(ws, {"type": "call_ended", "from": user.id})
        if not room:
            _rooms.pop(conv_id, None)
