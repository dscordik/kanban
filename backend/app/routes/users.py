from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from app.deps import get_current_user, get_db
from app.models import User, Column, Board, Card, BoardMember
from app.schemas import UserOut, MyCardList, MyCardBoard, MyCardColumn, MyCardOut

router = APIRouter()

@router.get('/me', response_model=UserOut)
def current_user(user:User=Depends(get_current_user)):
    return user

@router.get('/me/cards', response_model=MyCardList)
def get_my_cards(limit:int = 200, user:User = Depends(get_current_user), db:Session = Depends(get_db)):
    if limit > 500:
        limit = 500
    res = ((db.query(Card, Board, Column)
           .join(BoardMember, BoardMember.board_id == Card.board_id))
           .join(Board, Board.id == Card.board_id)
           .join(Column, Column.id == Card.column_id)
           .filter(BoardMember.user_id == user.id, Card.assignee_id == user.id)
           .order_by(Card.due_date.asc().nulls_last(), Card.id)
           .limit(limit)
           .all()
    )
    items = []
    for card, board, column in res:
        my_board=MyCardBoard(id=board.id, title=board.title)
        my_column=MyCardColumn(id=column.id, title=column.title)
        my_card=MyCardOut(
            id=card.id,
            title=card.title,
            due_date=card.due_date,
            board=my_board,
            column=my_column
        )
        items.append(my_card)

    return MyCardList(items=items)