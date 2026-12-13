"""GET /api/me/cards: только мои карточки и только с досок, где я участник."""
from datetime import date, timedelta

from app.main import app
from app.deps import get_current_user
from app.models import Board, BoardMember, Column, Card


def make_board(db_session, title, members):
    board = Board(title=title)
    db_session.add(board)
    db_session.flush()
    for user, role in members:
        db_session.add(BoardMember(board_id=board.id, user_id=user.id, role=role))
    column = Column(board_id=board.id, title=f"{title}-колонка", position=1000)
    db_session.add(column)
    db_session.flush()
    db_session.commit()
    return board, column


def make_card(db_session, board, column, title, assignee, due=None, creator=None):
    card = Card(
        board_id=board.id, column_id=column.id, title=title, position=1000,
        assignee_id=assignee.id if assignee else None, due_date=due,
        created_by=(creator or assignee).id,
    )
    db_session.add(card)
    db_session.commit()
    return card


def test_my_cards_across_boards_with_board_and_column(client, db_session, test_user, make_user):
    other = make_user("other@t.dev")
    b1, c1 = make_board(db_session, "Alpha", [(test_user, "editor")])
    b2, c2 = make_board(db_session, "Beta", [(test_user, "viewer"), (other, "owner")])
    make_card(db_session, b1, c1, "one", test_user)
    make_card(db_session, b2, c2, "two", test_user, creator=other)

    items = client.get("/api/me/cards").json()["items"]

    assert {i["title"] for i in items} == {"one", "two"}
    by_title = {i["title"]: i for i in items}
    assert by_title["one"]["board"] == {"id": b1.id, "title": "Alpha"}
    assert by_title["one"]["column"] == {"id": c1.id, "title": "Alpha-колонка"}
    assert by_title["two"]["board"]["id"] == b2.id


def test_other_assignee_cards_are_not_returned(client, db_session, test_user, make_user):
    other = make_user("other@t.dev")
    b, c = make_board(db_session, "Alpha", [(test_user, "editor"), (other, "editor")])
    make_card(db_session, b, c, "mine", test_user)
    make_card(db_session, b, c, "theirs", other)
    make_card(db_session, b, c, "nobody", None, creator=test_user)

    items = client.get("/api/me/cards").json()["items"]
    assert [i["title"] for i in items] == ["mine"]


def test_cards_from_boards_where_i_am_not_member_are_hidden(client, db_session, test_user, make_user):
    other = make_user("other@t.dev")
    b, c = make_board(db_session, "Closed", [(other, "owner")])
    # assignee_id остался, а участником меня уже нет
    make_card(db_session, b, c, "leftover", test_user, creator=other)

    assert client.get("/api/me/cards").json()["items"] == []


def test_sorted_by_due_date_nulls_last(client, db_session, test_user):
    b, c = make_board(db_session, "Alpha", [(test_user, "owner")])
    today = date.today()
    make_card(db_session, b, c, "no-date", test_user)
    make_card(db_session, b, c, "later", test_user, due=today + timedelta(days=10))
    make_card(db_session, b, c, "overdue", test_user, due=today - timedelta(days=3))
    make_card(db_session, b, c, "soon", test_user, due=today + timedelta(days=1))

    titles = [i["title"] for i in client.get("/api/me/cards").json()["items"]]
    assert titles == ["overdue", "soon", "later", "no-date"]


def test_limit_is_respected(client, db_session, test_user):
    b, c = make_board(db_session, "Alpha", [(test_user, "owner")])
    for i in range(5):
        make_card(db_session, b, c, f"c{i}", test_user)
    assert len(client.get("/api/me/cards", params={"limit": 2}).json()["items"]) == 2


def test_requires_auth(client):
    app.dependency_overrides.pop(get_current_user, None)
    assert client.get("/api/me/cards").status_code in (401, 403)
