from datetime import datetime, date
from typing import Literal
from pydantic import BaseModel, ConfigDict, field_validator, EmailStr, model_validator, Field

BoardRole = Literal['owner', 'editor', 'viewer']

class UserCreate(BaseModel):
    email: EmailStr
    password: str
    first_name: str | None = None

    @field_validator('email', mode='before')
    @classmethod
    def email_lower(cls, value: str) -> str:
        return value.strip().lower()


class UserOut(BaseModel):
    id: int
    email: str
    first_name: str | None = None
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class LoginRequest(BaseModel):
    email: EmailStr
    password: str

    @field_validator('email', mode='before')
    @classmethod
    def email_lower(cls, value: str) -> str:
        return value.strip().lower()


class Token(BaseModel):
    access_token: str
    token_type: str

class BoardCreate(BaseModel):
    title: str
    description: str | None = None

    @field_validator('title', mode='before')
    @classmethod
    def trim_title(cls, value: str) -> str:
        return value.strip()

    @field_validator('title', mode='after')
    @classmethod
    def validate_title_length(cls, value: str) -> str:
        if not value or len(value) > 100:
            raise ValueError('Название должно быть от 1 до 100 символов')
        return value

    @field_validator('description', mode='after')
    @classmethod
    def validate_description_length(cls, value: str | None) -> str | None:
        if value is not None and len(value) > 500:
            raise ValueError('Описание не более 500 символов')
        return value


class BoardUpdate(BaseModel):
    title: str | None = None
    description: str | None = None

    @field_validator('title', mode='before')
    @classmethod
    def trim_title(cls, value: str | None) -> str | None:
        if value is not None:
            return value.strip()
        return value

    @field_validator('title', mode='after')
    @classmethod
    def validate_title_length(cls, value: str | None) -> str | None:
        if value is not None and (not value or len(value) > 100):
            raise ValueError('Название должно быть от 1 до 100 символов')
        return value

    @field_validator('description', mode='after')
    @classmethod
    def validate_description_length(cls, value: str | None) -> str | None:
        if value is not None and len(value) > 500:
            raise ValueError('Описание не более 500 символов')
        return value

    @model_validator(mode='after')
    def check_not_empty(self) -> 'BoardUpdate':
        if self.title is None and self.description is None:
            raise ValueError('Должно быть указано хотя бы одно поле')
        return self


class BoardListItem(BaseModel):
    id: int
    title: str
    description: str | None
    my_role: BoardRole
    members_count: int
    created_at: datetime

class BoardOut(BaseModel):
    id: int
    title: str
    description: str | None
    my_role: BoardRole
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)

class MemberOut(BaseModel):
    user_id: int
    email: str
    first_name: str | None = None
    role: BoardRole

    model_config = ConfigDict(from_attributes=True)

class MemberAdd(BaseModel):
    email: EmailStr
    role: BoardRole = 'viewer'

    @field_validator('email', mode='before')
    @classmethod
    def email_lower(cls, value: str) -> str:
        return value.strip().lower()

class MemberRoleUpdate(BaseModel):
    role: BoardRole

class LabelCreate(BaseModel):
    name: str = Field(..., min_length=1, max_length=50)
    color: str = Field(..., pattern=r"^#[0-9A-Fa-f]{6}$")

    @field_validator('name', mode='before')
    @classmethod
    def strip_name(cls, v: str) -> str:
        return v.strip() if isinstance(v, str) else v


class LabelUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=50)
    color: str | None = Field(default=None, pattern=r"^#[0-9A-Fa-f]{6}$")

    @field_validator('name', mode='before')
    @classmethod
    def strip_name(cls, v: str | None) -> str | None:
        return v.strip() if isinstance(v, str) else v


class LabelOut(BaseModel):
    id: int
    board_id: int
    name: str
    color: str

    model_config = ConfigDict(from_attributes=True)


class ColumnCreate(BaseModel):
    title: str = Field(..., min_length=1, max_length=100)

    @field_validator('title', mode='before')
    @classmethod
    def strip_title(cls, v: str) -> str:
        return v.strip() if isinstance(v, str) else v


class ColumnUpdate(BaseModel):
    title: str | None = Field(default=None, min_length=1, max_length=100)

    @model_validator(mode='after')
    def fields_not_null(self) -> 'CardUpdate': 
        if 'title' in self.model_fields_set and self.title is None:
            raise ValueError('Название не может быть пустым')
        return self


class ColumnOut(BaseModel):
    id: int
    board_id: int
    title: str
    position: float

    model_config = ConfigDict(from_attributes=True)

class CardCreate(BaseModel):
    title: str = Field(..., min_length=1, max_length=200)
    description: str | None = Field(default=None, max_length=2000)

    @field_validator('title', mode='before')
    @classmethod
    def strip_title(cls, v: str) -> str:
        return v.strip() if isinstance(v, str) else v


class CardUpdate(BaseModel):
    title: str | None = Field(default=None, min_length=1, max_length=200)
    description: str | None = Field(default=None, max_length=2000)
    assignee_id: int | None = None
    due_date: date | None = None
    label_ids: list[int] | None = None

    @field_validator('title', mode='before')
    @classmethod
    def strip_title(cls, v: str | None) -> str | None:
        return v.strip() if isinstance(v, str) else v

    @model_validator(mode='after')
    def fields_not_null(self):
        if 'title' in self.model_fields_set and self.title is None:
            raise ValueError('Название не может быть пустым')
        return self

class MoveCard(BaseModel):
    column_id: int
    before_id:int | None = None
    after_id:int | None = None

    @model_validator(mode='after')
    def move_card(self):
        if self.before_id is not None and self.after_id is not None and self.before_id == self.after_id:
            raise ValueError('before_id и after_id не могут совпадать')
        return self

class MoveColumn(BaseModel):
    before_id:int | None = None
    after_id:int | None = None

    @model_validator(mode='after')
    def move_column(self):
        if self.before_id is not None and self.after_id is not None and self.before_id == self.after_id:
            raise ValueError('before_id и after_id не могут совпадать')
        return self


class CardOut(BaseModel):
    id: int
    column_id: int
    title: str
    description: str | None
    position: float
    assignee_id: int | None
    due_date: date | None
    labels: list[LabelOut]
    created_by: int
    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)

class ColumnWithCards(ColumnOut):
    cards: list[CardOut]


class BoardContent(BaseModel):
    columns: list[ColumnWithCards]
    labels: list[LabelOut]

class CommentCreate(BaseModel):
    text: str = Field(min_length=1,  max_length=2000)

    @field_validator('text', mode='before')
    @classmethod
    def strip_text(cls, v):
        if isinstance(v, str):
            return v.strip()
        return v

class CommentUpdate(BaseModel):
    text: str = Field(min_length=1,  max_length=2000)

    @field_validator('text', mode='before')
    @classmethod
    def strip_text(cls, v):
        if isinstance(v, str):
            return v.strip()
        return v

class AuthorOut(BaseModel):
    id:int
    first_name:str | None
    email:str

    model_config = ConfigDict(from_attributes=True)

class CommentOut(BaseModel):
    id:int
    card_id:int
    text:str
    created_at:datetime
    updated_at:datetime | None
    author: AuthorOut

    model_config = ConfigDict(from_attributes=True)

class CommentList(BaseModel):
    items:list[CommentOut]
    has_more:bool

class ActivityOut(BaseModel):
    id:int
    type:str
    card_id:int | None
    actor:AuthorOut | None
    data:dict
    created_at:datetime

    model_config = ConfigDict(from_attributes=True)

class ActivityList(BaseModel):
    items:list[ActivityOut]
    has_more:bool

class MyCardBoard(BaseModel):
    id:int
    title:str

class MyCardColumn(BaseModel):
    id:int
    title:str

class MyCardOut(BaseModel):
    id:int
    title:str
    due_date:date | None
    board:MyCardBoard
    column:MyCardColumn

class MyCardList(BaseModel):
    items:list[MyCardOut]