from sqlalchemy import Column, Integer, String, ForeignKey
from app.db import Base

class MemorialPhoto(Base):
    __tablename__ = "memorial_photos"

    id = Column(Integer, primary_key=True, index=True)
    room_id = Column(Integer, ForeignKey("memorial_rooms.id", ondelete="CASCADE"))
    image_url = Column(String(255))