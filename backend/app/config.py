from pathlib import Path
from pydantic import field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

class Settings(BaseSettings):
    DATABASE_URL:str
    SECRET_KEY:str
    ACCESS_TOKEN:int=30
    ALGORITHM:str='HS256'
    CORS_ORIGINS: str = 'http://localhost:5173'
    SEED_DEMO: bool = False

    model_config = SettingsConfigDict(env_file=Path(__file__).parent.parent / '.env')

    @field_validator('DATABASE_URL')
    @classmethod
    def fix_postgres_scheme(cls, value: str) -> str:
        if value.startswith('postgres://'):
            value = 'postgresql://' + value[len('postgres://'):]
        if value.startswith('postgresql://'):
            value = 'postgresql+psycopg2://' + value[len('postgresql://'):]
        return value

settings = Settings()