"""История: перемещение между колонками пишет событие, «пустые» изменения нет."""
from app.models import Activity


def events(db_session, event_type=None):
    db_session.expire_all()
    q = db_session.query(Activity)
    if event_type:
        q = q.filter(Activity.type == event_type)
    return q.order_by(Activity.id).all()


def test_move_to_other_column_writes_event(client, db_session, team, login_as):
    login_as(team.editor)
    r = client.post(f"/api/cards/{team.card.id}/move", json={"column_id": team.col2.id})
    assert r.status_code == 200
    found = events(db_session, "card.moved")
    assert len(found) == 1
    assert found[0].card_id == team.card.id
    assert found[0].actor_id == team.editor.id
    assert found[0].data["from_column"] == "К1"
    assert found[0].data["to_column"] == "К2"


def test_move_inside_same_column_writes_nothing(client, db_session, team, login_as):
    login_as(team.editor)
    r = client.post(f"/api/cards/{team.card.id}/move", json={"column_id": team.col1.id})
    assert r.status_code == 200
    assert events(db_session, "card.moved") == []


def test_patch_with_same_values_writes_nothing(client, db_session, team, login_as):
    login_as(team.editor)
    r = client.patch(f"/api/cards/{team.card.id}", json={"title": team.card.title})
    assert r.status_code == 200
    assert events(db_session, "card.updated") == []


def test_patch_with_new_title_writes_event(client, db_session, team, login_as):
    login_as(team.editor)
    r = client.patch(f"/api/cards/{team.card.id}", json={"title": "Новое имя"})
    assert r.status_code == 200
    found = events(db_session, "card.updated")
    assert len(found) == 1
    assert found[0].data["changes"]["title"] == {"from": "Задача", "to": "Новое имя"}


def test_patch_empty_body_is_422(client, team, login_as):
    login_as(team.editor)
    assert client.patch(f"/api/cards/{team.card.id}", json={}).status_code == 422


def test_create_column_writes_event(client, db_session, team, login_as):
    login_as(team.editor)
    r = client.post(f"/api/boards/{team.board.id}/columns", json={"title": "Готово"})
    assert r.status_code == 201
    found = events(db_session, "column.created")
    assert len(found) == 1
    assert found[0].data["column_title"] == "Готово"


def test_board_history_newest_first_with_pagination(client, team, login_as):
    login_as(team.editor)
    for i in range(3):
        client.post(f"/api/boards/{team.board.id}/columns", json={"title": f"C{i}"})

    first = client.get(f"/api/boards/{team.board.id}/activity", params={"limit": 2}).json()
    assert len(first["items"]) == 2
    assert first["has_more"] is True
    assert first["items"][0]["id"] > first["items"][1]["id"]

    second = client.get(
        f"/api/boards/{team.board.id}/activity",
        params={"limit": 2, "before_id": first["items"][-1]["id"]},
    ).json()
    assert second["has_more"] is False
    assert all(item["id"] < first["items"][-1]["id"] for item in second["items"])


def test_history_is_read_only(client, team, login_as):
    login_as(team.owner)
    assert client.post(f"/api/boards/{team.board.id}/activity", json={}).status_code == 405
