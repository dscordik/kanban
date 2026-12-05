from fastapi import WebSocket
from starlette.websockets import WebSocketDisconnect
from app.database import SessionLocal
from app.models import BoardMember
import anyio

class ConnectionManager:
    active_connections:dict[int, set[tuple[WebSocket, int]]]

    def __init__(self):
        self.active_connections: dict[int, set[tuple[WebSocket, int]]] = {}

    async def connect(self, board_id:int, user_id:int, websocket:WebSocket):
        if board_id not in self.active_connections:
            self.active_connections[board_id] = set()
        self.active_connections[board_id].add((websocket,user_id))

    def disconnect(self, board_id, websocket:WebSocket):
        if board_id not in self.active_connections:
            return
        connections = self.active_connections[board_id]
        for item in list(connections):
            if item[0] == websocket:
                connections.remove(item)
                break
        if not connections:
            del self.active_connections[board_id]

    def _member_ids(self, board_id: int) -> set[int]:
        with SessionLocal() as db:
            rows = db.query(BoardMember.user_id).filter(BoardMember.board_id == board_id).all()
            return {row[0] for row in rows}

    async def broadcast(self, board_id: int, message: dict, notify_user_ids: list[int]):
        if board_id not in self.active_connections:
            return
        member_ids = await anyio.to_thread.run_sync(self._member_ids, board_id)
        allowed_user_ids = member_ids | set(notify_user_ids)
        for item_ws, item_user_id in list(self.active_connections.get(board_id, ())):
            if item_user_id not in allowed_user_ids:
                continue
            try:
                await item_ws.send_json(message)
            except Exception:
                self.disconnect(board_id, item_ws)

    async def disconnect_user(self, board_id:int, user_id:int):
        if board_id not in self.active_connections:
            return
        connections = self.active_connections[board_id]
        for item in list(connections):
            item_ws, item_user_id = item
            if item_user_id == user_id:
                await item_ws.close(code=1008)
                self.disconnect(board_id, item_ws)

    async def disconnect_board(self, board_id:int):
        if board_id not in self.active_connections:
            return
        connections = self.active_connections[board_id]
        for item in list(connections):
            item_ws, item_user_id = item
            await item_ws.close(code=1008)
            self.disconnect(board_id, item_ws)

async def _async_broadcast_dispatcher(board_id: int, message: dict, notify_user_ids: list[int]):
    await manager.broadcast(board_id, message, notify_user_ids)
    if message['type'] == 'member.removed':
        for item in notify_user_ids:
            await manager.disconnect_user(board_id, item)
    elif message['type'] == 'member.left':
        await manager.disconnect_user(board_id, message['actor_id'])
    elif message['type'] == 'board.deleted':
        await manager.disconnect_board(board_id)

manager = ConnectionManager()