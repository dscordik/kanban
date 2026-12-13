from datetime import date, timedelta
from app.activity import record_event
from app.config import settings
from app.database import SessionLocal
from app.models import Board, BoardMember, Card, Column, Comment, Label, User
from app.security import hash_password

DEMO_PASSWORD = 'Demo12345'
BOARD_TITLE = 'Демо-проект'

DEMO_USERS = [
    ('owner', 'owner@kanban.demo', 'Анна'),
    ('editor', 'editor@kanban.demo', 'Игорь'),
    ('viewer', 'viewer@kanban.demo', 'Мария'),
]


def get_or_create_user(db, email, name):
    user = db.query(User).filter(User.email == email).first()
    if user is None:
        user = User(email=email, first_name=name, hashed_password=hash_password(DEMO_PASSWORD))
        db.add(user)
        db.flush()
    return user


def seed(db) -> None:
    users = {role: get_or_create_user(db, email, name) for role, email, name in DEMO_USERS}
    owner, editor, viewer = users['owner'], users['editor'], users['viewer']

    exists = (
        db.query(Board)
        .join(BoardMember, BoardMember.board_id == Board.id)
        .filter(Board.title == BOARD_TITLE, BoardMember.user_id == owner.id, BoardMember.role == 'owner')
        .first()
    )
    if exists:
        db.commit()  # пользователи могли быть созданы только что
        print('Demo board exists, seed skipped')
        return

    board = Board(title=BOARD_TITLE, description='Пример доски: колонки, карточки, метки, комментарии и история')
    db.add(board)
    db.flush()
    for role, user in users.items():
        db.add(BoardMember(board_id=board.id, user_id=user.id, role=role))
        record_event(db=db, board_id=board.id, actor_id=owner.id, event_type='member.added',
                     data={'user_id': user.id, 'user_name': user.first_name, 'role': role})

    columns = {}
    for i, title in enumerate(['К выполнению', 'В работе', 'На проверке', 'Готово'], start=1):
        column = Column(board_id=board.id, title=title, position=i * 1000)
        db.add(column)
        db.flush()
        columns[title] = column
        record_event(db=db, board_id=board.id, actor_id=owner.id, event_type='column.created',
                     column_id=column.id, data={'column_title': title})

    labels = {}
    for name, color in [('Баг', '#E5484D'), ('Фича', '#30A46C'), ('Дизайн', '#3E63DD')]:
        label = Label(board_id=board.id, name=name, color=color)
        db.add(label)
        db.flush()
        labels[name] = label

    today = date.today()
    end_of_week = today + timedelta(days=6 - today.weekday())  # воскресенье

    # (колонка, название, описание, исполнитель, срок, метки)
    plan = [
        ('К выполнению', 'Починить вход через Safari', 'Не сохраняется токен после логина', owner, today - timedelta(days=3), ['Баг']),
        ('К выполнению', 'Сделать страницу «О проекте»', None, None, None, ['Фича']),
        ('К выполнению', 'Обновить иконки', None, editor, end_of_week, ['Дизайн']),
        ('В работе', 'Фильтры на доске', 'Исполнитель, метка, срок, текст', owner, today, ['Фича']),
        ('В работе', 'Тёмная тема', None, editor, today - timedelta(days=1), ['Дизайн']),
        ('В работе', 'Экспорт доски в CSV', None, None, today + timedelta(days=14), ['Фича']),
        ('На проверке', 'Уведомления в реальном времени', None, editor, None, ['Фича']),
        ('На проверке', 'Исправить сдвиг даты в карточке', None, owner, None, ['Баг']),
        ('Готово', 'Авторизация и роли', None, owner, None, []),
        ('Готово', 'Перетаскивание карточек', None, editor, None, ['Фича']),
    ]
    cards = {}
    counters = {}
    for column_title, title, description, assignee, due, label_names in plan:
        column = columns[column_title]
        counters[column_title] = counters.get(column_title, 0) + 1
        card = Card(
            board_id=board.id, column_id=column.id, title=title, description=description,
            position=counters[column_title] * 1000,
            assignee_id=assignee.id if assignee else None, due_date=due, created_by=owner.id,
        )
        card.labels = [labels[n] for n in label_names]
        db.add(card)
        db.flush()
        cards[title] = card
        record_event(db=db, board_id=board.id, actor_id=owner.id, event_type='card.created', card_id=card.id,
                     data={'card_title': title, 'column_title': column_title})

    # пара перемещений для ленты истории
    for title, from_title, to_title in [
        ('Тёмная тема', 'К выполнению', 'В работе'),
        ('Авторизация и роли', 'В работе', 'Готово'),
    ]:
        record_event(db=db, board_id=board.id, actor_id=editor.id, event_type='card.moved',
                     card_id=cards[title].id, column_id=cards[title].column_id,
                     data={'card_title': title, 'from_column': from_title, 'to_column': to_title})

    for card_title, author, text in [
        ('Фильтры на доске', owner, 'Фильтры хранятся в адресной строке, ссылкой можно поделиться'),
        ('Фильтры на доске', editor, 'Проверил перетаскивание при включённом фильтре, всё ок'),
        ('Починить вход через Safari', viewer, 'У меня воспроизводится на iPhone'),
        ('Тёмная тема', owner, 'Нужны ещё цвета для меток'),
    ]:
        card = cards[card_title]
        db.add(Comment(card_id=card.id, author_id=author.id, text=text))
        record_event(db=db, board_id=board.id, actor_id=author.id, event_type='comment.added',
                     card_id=card.id, data={'card_title': card_title, 'excerpt': text[:100]})

    db.commit()
    print(f'Demo seed created. Accounts: {", ".join(e for _, e, _ in DEMO_USERS)} / password: {DEMO_PASSWORD}')


def main() -> None:
    if not settings.SEED_DEMO:
        print('Seed skipped (SEED_DEMO is not true)')
        return
    with SessionLocal() as db:
        try:
            seed(db)
        except Exception:
            db.rollback()
            raise


if __name__ == '__main__':
    main()
