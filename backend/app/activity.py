from datetime import datetime, timezone
import anyio
from sqlalchemy import event
from sqlalchemy.orm import Session
from app.models import Activity
from app.realtime import _async_broadcast_dispatcher

def record_event(
        db:Session,
        board_id:int,
        actor_id:int,
        event_type:str,
        *,
        card_id:int | None = None,
        column_id:int | None = None,
        data:dict | None = None,
        save_history:bool = True,
        notify_user_ids:list[int] | None = None):
    if save_history:
        activity= Activity(
            board_id=board_id,
            card_id=card_id,
            actor_id=actor_id,
            type=event_type,
            data=data or {}
        )
        db.add(activity)
        db.flush()
        activity_id = activity.id
    else:
        activity_id = None
    message = {
        'type': event_type,
        'board_id':board_id,
        'actor_id':actor_id,
        'card_id':card_id or None,
        'column_id':column_id or None,
        'activity_id':activity_id,
        'data':data or {},
        'created_at':datetime.now(timezone.utc).isoformat()
    }
    pending = db.info.setdefault('pending_events', [])
    pending.append({
        'board_id':board_id,
        'message':message,
        'notify_user_ids':notify_user_ids or []
    })

@event.listens_for(Session,'after_commit')
def _dispatch_events_on_commit(session:Session):
    pending_events = session.info.pop('pending_events', [])
    if not pending_events:
        return
    for event_data in pending_events:
        try:
            anyio.from_thread.run(
                _async_broadcast_dispatcher,
                board_id=event_data['board_id'],
                message=event_data['message'],
                notify_user_ids=event_data['notify_user_ids']
            )
        except RuntimeError:
            pass

@event.listens_for(Session, 'after_rollback')
def _clear_events_on_rollback(session:Session):
    session.info.pop('pending_events', None)