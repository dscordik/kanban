from fastapi import APIRouter, Depends
from sqlalchemy import func
from sqlalchemy.orm import Session, selectinload, joinedload
from starlette import status
from starlette.exceptions import HTTPException

from app.activity import record_event
from app.deps import get_db
from app.models import BoardMember, Column, Card, Label, User
from app.move_service import calculate_new_position
from app.permissions import require_column_role, require_card_role
from app.schemas import CardOut, CardCreate, CardUpdate, MoveCard

router = APIRouter()

@router.post('/columns/{column_id}/cards', response_model=CardOut, status_code=status.HTTP_201_CREATED)
def create_card(column_id:int, data:CardCreate, member_and_column:tuple[BoardMember, Column] = Depends(require_column_role('editor')), db:Session = Depends(get_db)):
    member,column = member_and_column
    position = db.query(func.max(Card.position)).filter(Card.column_id == column_id).scalar()
    if position is None:
        new_position = 1000
    else:
        new_position = position + 1000
    card = Card(
        column_id=column.id,
        board_id=column.board_id,
        title=data.title,
        description=data.description,
        position=new_position,
        created_by = member.user_id
    )
    db.add(card)
    db.flush()
    record_event(
        db=db,
        event_type='card.created',
        board_id=column.board_id,
        actor_id=member.user_id,
        card_id=card.id,
        data={'card_title':card.title, 'column_title':column.title}
    )
    db.commit()
    db.refresh(card)
    return card

@router.patch('/cards/{card_id}', response_model=CardOut)
def update_card(card_id:int, data:CardUpdate, member_and_card:tuple[BoardMember, Card] = Depends(require_card_role('editor')), db:Session = Depends(get_db)):
    if not data.model_fields_set:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_CONTENT, detail='Пустое тело запроса')
    member,card = member_and_card
    old_title = card.title
    old_description = card.description
    old_due_date = card.due_date
    old_assignee_id = card.assignee_id
    old_labels = set(label.name for label in card.labels)
    if 'title' in data.model_fields_set:
        card.title = data.title
    if 'description' in data.model_fields_set:
        card.description = data.description
    if 'due_date' in data.model_fields_set:
        card.due_date = data.due_date
    if 'assignee_id' in data.model_fields_set:
        if data.assignee_id is None:
            card.assignee_id = None
        else:
            assignee_member = db.query(BoardMember).filter(
                BoardMember.board_id == card.board_id,
                BoardMember.user_id == data.assignee_id
            ).first()
            if assignee_member is None:
                raise HTTPException(status_code=400, detail='Исполнитель не участвует в доске')
            card.assignee_id = data.assignee_id
    if 'label_ids' in data.model_fields_set:
        ids = list(set(data.label_ids or []))
        labels = db.query(Label).filter(Label.id.in_(ids), Label.board_id == card.board_id).all() if ids else []
        if len(labels) != len(ids):
            raise HTTPException(status_code=400, detail='Метка не найдена на этой доске')
        card.labels = labels
    changes = {}
    if 'title' in data.model_fields_set and old_title != data.title:
        changes['title'] = {'from': old_title, 'to': data.title}
    if 'description' in data.model_fields_set and old_description != data.description:
        changes['description'] = True
    if 'due_date' in data.model_fields_set and old_due_date != data.due_date:
        changes['due_date'] = {
            'from':old_due_date.isoformat() if old_due_date else None,
            'to':data.due_date.isoformat() if data.due_date else None
        }
    if 'assignee_id' in data.model_fields_set and old_assignee_id != data.assignee_id:
        old_assignee_name = None
        if old_assignee_id:
            old_user = db.query(User).filter(User.id == old_assignee_id).first()
            old_assignee_name = old_user.first_name or old_user.email if old_user else None
        new_assignee_name = None
        if data.assignee_id:
            new_user = db.query(User).filter(User.id == data.assignee_id).first()
            new_assignee_name = new_user.first_name or new_user.email if new_user else None
        changes['assignee'] = {'from':old_assignee_name, 'to':new_assignee_name}
    if 'label_ids' in data.model_fields_set:
        new_labels = set(label.name for label in card.labels)
        added = new_labels - old_labels
        removed = old_labels - new_labels
        if added or removed:
            changes['labels'] = {
                'added':list(added),
                'removed':list(removed)
            }
    if changes:
        record_event(
            db=db,
            event_type='card.updated',
            board_id=card.board_id,
            actor_id=member.user_id,
            card_id=card_id,
            data={'card_title': card.title, 'changes': changes}
        )
    db.commit()
    card = db.query(Card).options(selectinload(Card.labels)).filter(Card.id == card.id).first()
    return card

@router.delete('/cards/{card_id}', status_code=status.HTTP_204_NO_CONTENT)
def delete_card(card_id:int, member_and_card:tuple[BoardMember, Card] = Depends(require_card_role('editor')), db:Session = Depends(get_db)):
    member, card = member_and_card
    card_title = card.title
    column_title = card.column.title
    record_event(
        db=db,
        event_type='card.deleted',
        board_id=card.board_id,
        actor_id=member.user_id,
        card_id=card_id,
        data={'card_title':card_title, 'column_title':column_title}
    )
    db.delete(card)
    db.commit()

def _load_card_neighbor(db: Session, neighbor_id: int | None, card: Card, target_column_id: int) -> Card | None:
    if neighbor_id is None:
        return None
    if neighbor_id == card.id:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail='Нельзя указать перемещаемый элемент соседом')
    neighbor = db.query(Card).filter(Card.id == neighbor_id, Card.board_id == card.board_id).first()
    if neighbor is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail='Карточка не найдена')
    if neighbor.column_id != target_column_id:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail='Порядок изменился. Обновите страницу')
    return neighbor


@router.post('/cards/{card_id}/move', response_model=CardOut)
def move_card(card_id: int, body: MoveCard, member_and_card: tuple[BoardMember, Card] = Depends(require_card_role('editor')), db: Session = Depends(get_db)):
    member, card = member_and_card
    old_column_id = card.column_id
    old_column_title = card.column.title
    target = db.query(Column).filter(Column.id == body.column_id).first()
    if target is None or target.board_id != card.board_id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail='Колонка не найдена')
    db.query(Column).filter(Column.id.in_({card.column_id, body.column_id})).order_by(Column.id).with_for_update().all()
    after = _load_card_neighbor(db, body.after_id, card, body.column_id)
    before = _load_card_neighbor(db, body.before_id, card, body.column_id)
    if after is not None and before is not None and after.position >= before.position:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail='Порядок изменился. Обновите страницу')
    target_cards = db.query(Card).filter(Card.column_id == body.column_id, Card.id != card.id).order_by(Card.position, Card.id).all()
    card.position = calculate_new_position(db, target_cards, after, before)
    card.column_id = body.column_id
    column_changed = old_column_id != body.column_id
    record_event(
        db=db,
        event_type='card.moved',
        board_id=card.board_id,
        actor_id=member.user_id,
        card_id=card_id,
        column_id=card.column_id,
        data={'card_title':card.title, 'from_column':old_column_title, 'to_column':target.title},
        save_history=column_changed
    )
    db.commit()
    return db.query(Card).options(selectinload(Card.labels)).filter(Card.id == card_id).first()