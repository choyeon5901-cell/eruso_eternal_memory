# app/schemas/memorial_room.py

from pydantic import BaseModel

class MemorialRoomCreate(BaseModel):
    title: str
    description: str

class MemorialRoomResponse(BaseModel):
    id: int
    title: str
    description: str

    class Config:
        from_attributes = True