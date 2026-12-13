"""Права: viewer, editor, посторонний, последний владелец."""


# ---------- viewer: читает, но не меняет ----------

def test_viewer_can_read_board_content(client, team, login_as):
    login_as(team.viewer)
    assert client.get(f"/api/boards/{team.board.id}/content").status_code == 200


def test_viewer_cannot_create_column(client, team, login_as):
    login_as(team.viewer)
    r = client.post(f"/api/boards/{team.board.id}/columns", json={"title": "Новая"})
    assert r.status_code == 403


def test_viewer_cannot_create_card(client, team, login_as):
    login_as(team.viewer)
    r = client.post(f"/api/columns/{team.col1.id}/cards", json={"title": "Новая"})
    assert r.status_code == 403


def test_viewer_cannot_move_card(client, team, login_as):
    login_as(team.viewer)
    r = client.post(f"/api/cards/{team.card.id}/move", json={"column_id": team.col2.id})
    assert r.status_code == 403


def test_viewer_cannot_edit_card(client, team, login_as):
    login_as(team.viewer)
    r = client.patch(f"/api/cards/{team.card.id}", json={"title": "Взлом"})
    assert r.status_code == 403


def test_viewer_cannot_delete_card(client, team, login_as):
    login_as(team.viewer)
    assert client.delete(f"/api/cards/{team.card.id}").status_code == 403


# ---------- посторонний: доски для него не существует ----------

def test_stranger_gets_404_on_content(client, team, login_as):
    login_as(team.stranger)
    assert client.get(f"/api/boards/{team.board.id}/content").status_code == 404


def test_stranger_gets_404_on_create_column(client, team, login_as):
    login_as(team.stranger)
    r = client.post(f"/api/boards/{team.board.id}/columns", json={"title": "X"})
    assert r.status_code == 404


def test_stranger_gets_404_on_activity(client, team, login_as):
    login_as(team.stranger)
    assert client.get(f"/api/boards/{team.board.id}/activity").status_code == 404


def test_stranger_gets_404_on_card(client, team, login_as):
    login_as(team.stranger)
    assert client.patch(f"/api/cards/{team.card.id}", json={"title": "X"}).status_code == 404


# ---------- editor не управляет участниками ----------

def test_editor_cannot_add_member(client, team, login_as):
    login_as(team.editor)
    r = client.post(f"/api/boards/{team.board.id}/members", json={"email": team.stranger.email, "role": "viewer"})
    assert r.status_code == 403


def test_editor_cannot_change_role(client, team, login_as):
    login_as(team.editor)
    r = client.patch(f"/api/boards/{team.board.id}/members/{team.viewer.id}", json={"role": "editor"})
    assert r.status_code == 403


# ---------- последний владелец ----------

def test_cannot_remove_last_owner(client, team, login_as):
    login_as(team.owner)
    r = client.delete(f"/api/boards/{team.board.id}/members/{team.owner.id}")
    assert r.status_code == 409


def test_last_owner_cannot_leave(client, team, login_as):
    login_as(team.owner)
    assert client.post(f"/api/boards/{team.board.id}/leave").status_code == 409


def test_cannot_demote_last_owner(client, team, login_as):
    login_as(team.owner)
    r = client.patch(f"/api/boards/{team.board.id}/members/{team.owner.id}", json={"role": "editor"})
    assert r.status_code == 409


def test_owner_can_leave_when_there_is_another_owner(client, team, login_as):
    login_as(team.owner)
    r = client.patch(f"/api/boards/{team.board.id}/members/{team.editor.id}", json={"role": "owner"})
    assert r.status_code == 200
    assert client.post(f"/api/boards/{team.board.id}/leave").status_code == 204
