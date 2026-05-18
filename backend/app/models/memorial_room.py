from sqlalchemy import Column, Integer, String, ForeignKey, DateTime
from sqlalchemy.orm import relationship
from datetime import datetime
from app.db import Base

class MemorialRoom(Base):
    __tablename__ = "memorial_rooms"

    id = Column(Integer, primary_key=True, index=True)
    title = Column(String(100))
    description = Column(String(255))
    image_url = Column(String(255), nullable=True)
    owner_user_id = Column(Integer, nullable=True, index=True)
    visitor_message = Column(String(1000), nullable=True)
    template = Column(String(20), default='classic', nullable=False)  # New template field

    deceased_id = Column(Integer, ForeignKey("deceased.id"))

    created_at = Column(DateTime, default=datetime.utcnow)

    deceased = relationship("Deceased", back_populates="memorial_rooms")
    messages = relationship("Message", back_populates="memorial_room")
    media_items = relationship("Media", back_populates="memorial_room")
