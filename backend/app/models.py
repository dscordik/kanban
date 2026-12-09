from sqlalchemy import DateTime, Integer, String, func, ForeignKey, UniqueConstraint, Text, text, Float, Date, Index, JSON
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.database import Base
from datetime import datetime

Roles = ('owner', 'editor', 'viewer')

class User(Base):
    __tablename__ = 'users'

    id:Mapped[int] = mapped_column(Integer, primary_key=True)
    email:Mapped[str] = mapped_column(String, unique=True ,nullable=False, index=True)
    hashed_password:Mapped[str] = mapped_column(String, nullable=False)
    first_name:Mapped[str | None] = mapped_column(String, nullable=True)
    created_at:Mapped[DateTime] = mapped_column(DateTime, server_default=func.now())

class Board(Base):
    __tablename__ = 'boards'

    id:Mapped[int] = mapped_column(Integer, primary_key=True)
    title:Mapped[str] = mapped_column(String(100), nullable=False)
    description:Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[DateTime] = mapped_column(DateTime, server_default=func.now())

    members:Mapped[list['BoardMember']] = relationship('BoardMember', cascade='all, delete-orphan', back_populates='board')
    columns:Mapped[list['Column']] = relationship('Column', cascade='all, delete-orphan', back_populates='board', order_by='Column.position')
    labels:Mapped[list['Label']] = relationship('Label', cascade='all, delete-orphan')
    activities:Mapped[list['Activity']] = relationship('Activity', cascade='all, delete-orphan')

class BoardMember(Base):
    __tablename__ = 'board_members'

    id:Mapped[int] = mapped_column(Integer, primary_key=True)
    board_id:Mapped[int] = mapped_column(Integer, ForeignKey('boards.id'), nullable=False)
    user_id:Mapped[int] = mapped_column(Integer, ForeignKey('users.id'), nullable=False, index=True)
    role:Mapped[str] = mapped_column(String(20), server_default=text("'viewer'"))
    created_at: Mapped[DateTime] = mapped_column(DateTime, server_default=func.now())

    user:Mapped['User'] = relationship('User')
    board:Mapped['Board'] = relationship('Board', back_populates='members')

    __table_args__ = (UniqueConstraint('board_id', 'user_id', name='uq_board_member'),)

class Column(Base):
    __tablename__ = 'columns'

    id:Mapped[int] = mapped_column(Integer, primary_key=True)
    board_id: Mapped[int] = mapped_column(Integer, ForeignKey('boards.id'), nullable=False, index=True)
    title:Mapped[str] = mapped_column(String(100), nullable=False)
    position:Mapped[Float] = mapped_column(Float, nullable=False)
    created_at:Mapped[DateTime] = mapped_column(DateTime, server_default=func.now())

    board:Mapped['Board'] = relationship('Board', back_populates='columns')
    cards:Mapped[list['Card']] = relationship('Card', cascade='all, delete-orphan', order_by='Card.position')

class Card(Base):
    __tablename__ = 'cards'

    id:Mapped[int] = mapped_column(Integer, primary_key=True)
    column_id:Mapped[int] = mapped_column(Integer, ForeignKey('columns.id'), nullable=False)
    board_id:Mapped[int] = mapped_column(Integer, ForeignKey('boards.id'), nullable=False, index=True)
    title:Mapped[str] = mapped_column(String(200), nullable=False)
    description:Mapped[str | None] = mapped_column(Text, nullable=True)
    position:Mapped[Float] = mapped_column(Float, nullable=False)
    assignee_id:Mapped[int] = mapped_column(Integer, ForeignKey('users.id'), nullable=True)
    due_date:Mapped[Date] = mapped_column(Date, nullable=True)
    created_by:Mapped[int] = mapped_column(Integer, ForeignKey('users.id'),nullable=False)
    created_at:Mapped[DateTime] = mapped_column(DateTime, server_default=func.now())
    updated_at: Mapped[DateTime] = mapped_column(DateTime, server_default=func.now(), onupdate=func.now())

    column:Mapped['Column'] = relationship('Column', back_populates='cards')
    labels: Mapped[list['Label']] = relationship('Label', secondary='card_labels', back_populates='cards')
    comments: Mapped[list['Comment']] = relationship('Comment', cascade='all, delete-orphan', back_populates='card')

    __table_args__ = (
        Index('ix_cards_column_position', 'column_id', 'position'),
        Index('ix_cards_assignee_due', 'assignee_id', 'due_date'),  # ← новый
    )

class Label(Base):
    __tablename__ = 'labels'

    id:Mapped[int] = mapped_column(Integer, primary_key=True)
    board_id:Mapped[int] = mapped_column(Integer, ForeignKey('boards.id'), nullable=False, index=True)
    name:Mapped[str] = mapped_column(String(50), nullable=False)
    color:Mapped[str] = mapped_column(String(7), nullable=False)

    cards: Mapped[list['Card']] = relationship('Card', secondary='card_labels', back_populates='labels')

class CardLabel(Base):
    __tablename__ = 'card_labels'

    card_id:Mapped[int] = mapped_column(Integer, ForeignKey('cards.id'), primary_key=True)
    label_id:Mapped[int] = mapped_column(Integer, ForeignKey('labels.id'), primary_key=True)

class Comment(Base):
    __tablename__ = 'comments'

    id:Mapped[int] = mapped_column(Integer, primary_key=True)
    card_id:Mapped[int]  = mapped_column(Integer, ForeignKey('cards.id', ondelete='CASCADE'), nullable=False)
    author_id:Mapped[int] = mapped_column(Integer, ForeignKey('users.id'), nullable=False)
    text:Mapped[str] = mapped_column(String(2000), nullable=False)
    created_at:Mapped[datetime] = mapped_column(DateTime, server_default=func.now())
    updated_at:Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    author:Mapped['User'] = relationship(User)
    card: Mapped['Card'] = relationship('Card', back_populates='comments')
    __table_args__ = (Index('ix_comments_card_id_id', 'card_id', 'id'),)

class Activity(Base):
    __tablename__ = 'activities'

    id:Mapped[int] = mapped_column(Integer, primary_key=True)
    board_id:Mapped[int] = mapped_column(Integer, ForeignKey('boards.id', ondelete='CASCADE'), nullable=False)
    card_id:Mapped[int] = mapped_column(Integer, nullable=True)
    actor_id:Mapped[int] = mapped_column(Integer, ForeignKey('users.id', ondelete='SET NULL'), nullable=True)
    type:Mapped[str] = mapped_column(String(50))
    data:Mapped[dict] = mapped_column(JSON, nullable=False, default=dict)
    created_at:Mapped[datetime] = mapped_column(DateTime, server_default=func.now())
    actor:Mapped['User | None'] = relationship(User)
    __table_args__ = (Index('ix_activities_card_id_id', 'card_id', 'id'), Index('ix_activities_board_id_id', 'board_id', 'id'))