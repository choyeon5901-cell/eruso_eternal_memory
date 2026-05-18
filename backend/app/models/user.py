# app/models/user.py

from sqlalchemy import Column, Integer, String, DateTime
from datetime import datetime
from app.db import Base

class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    login_id = Column(String(100), unique=True, nullable=False)
    email = Column(String(255), unique=True, nullable=False)
    password = Column(String(255), nullable=False)
    name = Column(String(255))
    phone = Column(String(255))
    provider = Column(String(50))
    provider_id = Column(String(255))
    user_type = Column(String(50), default="visitor")
    verification_level = Column(String(50), default="level1_view")
    relation_to_deceased = Column(String(50))
    created_at = Column(DateTime, default=datetime.utcnow)
