from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from starlette import status
from app.activity import record_event
from app.deps import get_db
from app.models import BoardMember, Label
from app.permissions import require_board_role, require_label_role
from app.schemas import LabelOut, LabelCreate, LabelUpdate

router = APIRouter()

@router.post('/boards/{board_id}/labels', response_model=LabelOut, status_code=status.HTTP_201_CREATED)
def create_label(board_id:int, data:LabelCreate, member:BoardMember = Depends(require_board_role('editor')), db:Session = Depends(get_db)):
    label = Label(
        board_id=board_id,
        name=data.name,
        color=data.color
    )
    db.add(label)
    db.flush()
    record_event(
        db=db,
        event_type='label.changed',
        board_id=board_id,
        actor_id=member.user_id,
        data={'label_id':label.id},
        save_history=False
    )
    db.commit()
    db.refresh(label)
    return label

@router.patch('/labels/{label_id}', response_model=LabelOut)
def update_label(label_id:int, data:LabelUpdate, member_and_label:tuple[BoardMember, Label] = Depends(require_label_role('editor')), db:Session = Depends(get_db)):
    member, label = member_and_label
    changed = False
    if 'name' in data.model_fields_set:
        label.name = data.name
        changed = True
    if 'color' in data.model_fields_set:
        label.color = data.color
        changed = True
    if changed:
        record_event(
            db=db,
            event_type='label.changed',
            board_id=label.board_id,
            actor_id=member.user_id,
            data={'label_id':label.id},
            save_history=False
        )
    db.commit()
    db.refresh(label)
    return label

@router.delete('/labels/{label_id}', status_code=status.HTTP_204_NO_CONTENT)
def delete_label(label_id:int, member_and_label:tuple[BoardMember, Label] = Depends(require_label_role('editor')), db:Session = Depends(get_db)):
    member,label = member_and_label
    record_event(
        db=db,
        event_type='label.changed',
        board_id=label.board_id,
        actor_id=member.user_id,
        data={'label_id': label.id},
        save_history=False
    )
    db.delete(label)
    db.commit()