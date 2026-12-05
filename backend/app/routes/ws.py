import anyio
from fastapi import APIRouter, Query, WebSocket
from starlette.websockets import WebSocketDisconnect
from app.database import SessionLocal
from app.models import BoardMember, User
from app.realtime import manager
from app.security import decode_access_token

router = APIRouter()


def _get_member_user_id(token: str, board_id: int) -> int | None:
    payload = decode_access_token(token)
    if not payload or not payload.get('sub'):
        return None
    with SessionLocal() as db:
        user = db.query(User).filter(User.email == payload['sub']).first()
        if user is None:
            return None
        member = db.query(BoardMember).filter(
            BoardMember.board_id == board_id, BoardMember.user_id == user.id
        ).first()
        return user.id if member else None


@router.websocket('/ws/boards/{board_id}')
async def ws_endpoint(board_id: int, websocket: WebSocket, token: str = Query(default='')):
    await websocket.accept()
    user_id = await anyio.to_thread.run_sync(_get_member_user_id, token, board_id)
    if user_id is None:
        await websocket.close(code=1008)
        return
    await manager.connect(board_id, user_id, websocket)
    try:
        while True:
            data = await websocket.receive_text()
            if data == 'ping':
                await websocket.send_json({'type': 'pong'})
    except WebSocketDisconnect:
        pass
    finally:
        manager.disconnect(board_id, websocket)