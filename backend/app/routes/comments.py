from fastapi import APIRouter, Depends, Query
from sqlalchemy import func
from sqlalchemy.orm import Session, joinedload
from starlette import status
from starlette.exceptions import HTTPException
from app.activity import record_event
from app.deps import get_db, get_current_user
from app.models import BoardMember, Card, Comment, User
from app.permissions import require_card_role, require_comment_role
from app.schemas import CommentList, CommentOut, CommentCreate, CommentUpdate

router = APIRouter()

@router.get('/cards/{card_id}/comments', response_model=CommentList)
def get_comments(
        card_id:int,
        limit:int = Query(default=30, ge=1, le=100),
        before_id:int | None = Query(default=None),
        member_and_card: tuple[BoardMember, Card] =  Depends(require_card_role('viewer')),
        db:Session = Depends(get_db)):
    member, card = member_and_card
    query = db.query(Comment).options(joinedload(Comment.author)).filter(Comment.card_id == card_id)
    if before_id is not None:
        query = query.filter(Comment.id < before_id)
    comments = query.order_by(Comment.id.desc()).limit(limit + 1).all()
    has_more = len(comments) > limit
    if has_more:
        comments = comments[:limit]
    return CommentList(items=comments, has_more=has_more)

@router.post('/cards/{card_id}/comments', response_model=CommentOut, status_code=status.HTTP_201_CREATED)
def create_comment(card_id:int, data:CommentCreate, user:User = Depends(get_current_user), member_and_card:tuple[BoardMember, Card] = Depends(require_card_role('editor')), db:Session = Depends(get_db)):
    member, card = member_and_card
    comment = Comment(
        card_id=card_id,
        author_id=user.id,
        text=data.text
    )
    db.add(comment)
    db.flush()
    record_event(
        db=db,
        event_type='comment.added',
        board_id=card.board_id,
        actor_id=user.id,
        card_id=card_id,
        data={'card_title': card.title, 'comment_id': comment.id, 'excerpt': data.text[:100]}
    )
    db.commit()
    db.refresh(comment)
    return comment

@router.patch('/comments/{comment_id}', response_model=CommentOut, status_code=status.HTTP_200_OK)
def edit_comment(comment_id:int, data:CommentUpdate, user:User = Depends(get_current_user), member_and_comment:tuple[BoardMember, Comment] = Depends(require_comment_role('editor')),  db:Session = Depends(get_db)):
    member, comment = member_and_comment
    if comment.author_id != user.id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail='Можно изменять только свои комментарии')
    old_text = comment.text.strip()
    new_text = data.text
    if old_text == new_text:
        return comment
    else:
        comment.text = new_text
        comment.updated_at = func.now()
        record_event(
            db=db,
            event_type='comment.edited',
            board_id=member.board_id,
            actor_id=user.id,
            card_id=comment.card_id,
            data={'card_title': comment.card.title, 'comment_id': comment.id}
        )
        db.commit()
        db.refresh(comment)
        return comment

@router.delete('/comments/{comment_id}', status_code=status.HTTP_204_NO_CONTENT)
def delete_comment(comment_id:int, user:User = Depends(get_current_user), member_and_comment:tuple[BoardMember, Comment] = Depends(require_comment_role('editor')), db:Session = Depends(get_db)):
    member, comment = member_and_comment
    is_author = comment.author_id == user.id
    is_owner = member.role == 'owner'
    if not (is_author or is_owner):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail='Можно удалять только свои комментарии')
    record_event(
        db=db,
        event_type='comment.deleted',
        board_id=member.board_id,
        actor_id=user.id,
        card_id=comment.card_id,
        data={'card_title': comment.card.title, 'comment_id': comment.id}
    )
    db.delete(comment)
    db.commit()