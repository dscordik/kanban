from fastapi import APIRouter, Depends
from fastapi.params import Query
from sqlalchemy.orm import Session, joinedload
from app.deps import get_db
from app.models import BoardMember, Activity, Card
from app.permissions import require_board_role, require_card_role
from app.schemas import ActivityList

router = APIRouter()

@router.get('/boards/{board_id}/activity', response_model=ActivityList)
def get_activities(
        board_id:int,
        limit:int = Query(default=30, ge=1, le=100),
        before_id:int | None = Query(default=None),
        member:BoardMember = Depends(require_board_role('viewer')),
        db:Session = Depends(get_db)):
    activity = db.query(Activity).options(joinedload(Activity.actor)).filter(Activity.board_id == board_id)
    if before_id is not None:
        activity = activity.filter(Activity.id < before_id)
    activities = activity.order_by(Activity.id.desc()).limit(limit + 1).all()
    has_more = len(activities) > limit
    if has_more:
        activities = activities[:limit]
    return ActivityList(items=activities, has_more=has_more)

@router.get('/cards/{card_id}/activity')
def get_card_activities(
        card_id:int,
        limit:int = Query(default=30, ge=1, le=100),
        before_id:int | None = Query(default=None),
        member_and_card:tuple[BoardMember, Card] = Depends(require_card_role('viewer')),
        db:Session = Depends(get_db)):
    member, card = member_and_card
    query = db.query(Activity).options(joinedload(Activity.actor)).filter(Activity.card_id == card_id)
    if before_id is not None:
        query = query.filter(Activity.id < before_id)
    queries = query.order_by(Activity.id.desc()).limit(limit + 1).all()
    has_more = len(queries) > limit
    if has_more:
        queries = queries[:limit]
    return ActivityList(items=queries, has_more=has_more)