from fastapi import APIRouter
from fastapi import WebSocket
from fastapi.params import Query
from starlette.websockets import WebSocketDisconnect
from app.database import SessionLocal
from app.models import BoardMember
from app.realtime import manager
from app.security import decode_access_token

router = APIRouter()

@router.websocket('/ws/boards/{board_id}')
async def ws_endpoint(board_id:int, websocket:WebSocket, token: str = Query(...)):
    try:
        payload = decode_access_token(token)
        if not payload:
            await websocket.close(code=1008)
            return
        user_id = int(payload['sub'])
        with SessionLocal() as db:
            member = db.query(BoardMember).filter(BoardMember.board_id == board_id, BoardMember.user_id == user_id).filter(BoardMember.role.in_(['viewer', 'editor', 'owner'])).first()
            if member is None:
                await websocket.close(code=1008)
                return
        await websocket.accept()
        await manager.connect(board_id, user_id, websocket)
        while True:
            data = await websocket.receive_text()
            if data == 'ping':
                await websocket.send_json({'type':'pong'})
    except WebSocketDisconnect:
        pass
    except Exception as e:
        print(f'Websocket error {e}')
    finally:
        manager.disconnect(board_id, websocket)