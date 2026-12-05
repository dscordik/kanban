from fastapi import APIRouter, Depends, HTTPException, Response
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, joinedload
from starlette import status
from app.activity import record_event
from app.deps import get_db, get_current_user
from app.models import BoardMember, User, Card
from app.permissions import require_board_role, count_owners
from app.schemas import MemberOut, MemberAdd, MemberRoleUpdate

router = APIRouter()

def member_out(member:BoardMember, user:User)-> MemberOut:
    return MemberOut(
        user_id=user.id,
        email=user.email,
        first_name=user.first_name,
        role=member.role
    )

@router.get('/boards/{board_id}/members', response_model=list[MemberOut])
def get_board_members(board_id:int, member:BoardMember = Depends(require_board_role('viewer')), db:Session = Depends(get_db)):
    rows = db.query(BoardMember).options(joinedload(BoardMember.user)).filter(BoardMember.board_id == board_id).order_by(BoardMember.created_at.asc(), BoardMember.id.asc()).all()
    return [member_out(row, row.user) for row in rows]

@router.post('/boards/{board_id}/members', response_model=MemberOut, status_code=status.HTTP_201_CREATED)
def add_member(board_id:int, member_data:MemberAdd , member:BoardMember = Depends(require_board_role('owner')), db:Session = Depends(get_db)):
    user = db.query(User).filter(User.email == member_data.email).first()
    if user is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail='Пользователь с таким email не найден')
    find_user_by_id = db.query(BoardMember).filter(BoardMember.board_id == board_id, BoardMember.user_id == user.id).first()
    if find_user_by_id:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail='Пользователь уже участвует в доске')
    new_member = BoardMember(
        board_id=board_id,
        user_id=user.id,
        role=member_data.role
    )
    db.add(new_member)
    db.flush()
    record_event(
        db=db,
        event_type='member.added',
        board_id=board_id,
        actor_id=member.user_id,
        data={'user_id':new_member.user_id, 'user_name':user.first_name or user.email, 'role':new_member.role}
    )
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail='Пользователь уже участвует в доске')
    return member_out(new_member, user)

@router.patch('/boards/{board_id}/members/{user_id}', response_model=MemberOut)
def update_member_role(board_id:int, user_id:int, role_data:MemberRoleUpdate, member:BoardMember = Depends(require_board_role('owner')), db:Session = Depends(get_db)):
    find_member = db.query(BoardMember).options(joinedload(BoardMember.user)).filter(BoardMember.board_id == board_id, BoardMember.user_id == user_id).first()
    if find_member is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail='Участник не найден')
    old_role = find_member.role
    if find_member.role == 'owner' and role_data.role != 'owner' and count_owners(db, board_id) <= 1:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail='Нельзя оставить доску без владельца. Сначала назначьте другого владельца')
    if find_member.role != role_data.role:
        find_member.role = role_data.role
        if old_role != role_data.role:
            record_event(
                db=db,
                event_type='member.role_changed',
                board_id=board_id,
                actor_id=member.user_id,
                data={'user_id':find_member.user_id, 'user_name':find_member.user.first_name or find_member.user.email, 'from_role':old_role, 'to_role':role_data.role}
            )
        db.commit()
        db.refresh(find_member)
    return member_out(find_member, find_member.user)


@router.delete('/boards/{board_id}/members/{user_id}', status_code=status.HTTP_204_NO_CONTENT)
def delete_member(board_id: int,user_id: int,member: BoardMember = Depends(require_board_role('viewer')),db: Session = Depends(get_db)):
    find_member = db.query(BoardMember).options(joinedload(BoardMember.user)).filter(BoardMember.board_id == board_id,BoardMember.user_id == user_id).first()
    if find_member is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail='Участник не найден')
    if find_member.user_id != member.user_id and member.role != 'owner':
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail='Недостаточно прав')
    if find_member.role == 'owner' and count_owners(db, board_id) <= 1:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT,detail='Нельзя оставить доску без владельца. Сначала назначьте другого владельца')
    db.query(Card).filter(Card.board_id == board_id,Card.assignee_id == user_id).update({Card.assignee_id: None})
    record_event(
        db=db,
        event_type='member.removed',
        board_id=board_id,
        actor_id=member.user_id,
        data={'user_id':find_member.user_id, 'user_name':find_member.user.first_name or find_member.user.email},
        notify_user_ids=[find_member.user_id]
    )
    db.delete(find_member)
    db.commit()

@router.post('/boards/{board_id}/leave', status_code=status.HTTP_204_NO_CONTENT)
def leave_from_board(board_id:int, user:User = Depends(get_current_user),member:BoardMember = Depends(require_board_role('viewer')), db:Session = Depends(get_db)):
    if member.role == 'owner' and count_owners(db, board_id) <= 1:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail='Нельзя оставить доску без владельца')
    user_id = member.user_id
    user_name = user.first_name or user.email
    record_event(
        db=db,
        event_type='member.left',
        board_id=board_id,
        actor_id=user.id,
        data={'user_id':user_id, 'user_name':user_name}
    )
    db.delete(member)
    db.commit()