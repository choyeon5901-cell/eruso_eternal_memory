import os
import shutil
from datetime import datetime, timedelta
from typing import List
from uuid import uuid4

from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, UploadFile, status
from pydantic import BaseModel
from sqlalchemy import or_
from sqlalchemy.orm import Session

from app.db import get_db
from app.models.memorial_room import MemorialRoom
from app.models.memorial_room_change_log import MemorialRoomChangeLog
from app.models.sms_notification_outbox import SmsNotificationOutbox
from app.models.user import User
from app.services.auth_service import InvalidPasswordHashError, verify_password


router = APIRouter(prefix="/api/memorial-rooms", tags=["MemorialRooms"])

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
UPLOAD_DIR = os.path.join(BASE_DIR, "uploads")


class MemorialRoomResponse(BaseModel):
    id: int
    title: str
    description: str
    image_url: str | None = None
    owner_user_id: int | None = None
    visitor_message: str | None = None
    template: str | None = 'classic'
    scheduled_sms_change_count: int = 0


class ImageUrlRequest(BaseModel):
    image_url: str
    actor_user_id: int | None = None
    actor_verification_method: str | None = None
    actor_verification_code: str | None = None
    actor_verification_confirmed: bool = False


class VisitorMessageRequest(BaseModel):
    visitor_message: str
    actor_user_id: int | None = None
    actor_verification_method: str | None = None
    actor_verification_code: str | None = None
    actor_verification_confirmed: bool = False


def serialize_room(room: MemorialRoom) -> dict:
    return {
        "id": room.id,
        "title": room.title,
        "description": room.description,
        "image_url": room.image_url,
        "owner_user_id": room.owner_user_id,
        "visitor_message": room.visitor_message,
        "template": getattr(room, 'template', 'classic'),
        "scheduled_sms_change_count": 0,
    }


def save_image(image: UploadFile | None) -> str | None:
    if not image:
        return None

    os.makedirs(UPLOAD_DIR, exist_ok=True)
    filename = f"{uuid4()}_{image.filename}"
    filepath = os.path.join(UPLOAD_DIR, filename)

    with open(filepath, "wb") as buffer:
        shutil.copyfileobj(image.file, buffer)

    return f"uploads/{filename}"


def verify_actor(
    db: Session,
    actor_user_id: int,
    actor_password: str | None = None,
    actor_verification_method: str | None = None,
    actor_verification_code: str | None = None,
    actor_verification_confirmed: bool = False,
) -> User:
    user = db.query(User).filter(User.id == actor_user_id).first()
    if not user:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="수정 인증 사용자를 찾을 수 없습니다.")

    method = (actor_verification_method or "").strip().lower()
    if method in {"kakao", "sms"}:
        if not actor_verification_confirmed:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="인증확인 전입니다. 재인증 후 인증확인을 완료해 주세요.",
            )
        if actor_verification_code == "123456":
            return user
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="카카오톡/휴대폰 인증번호가 일치하지 않습니다.")

    if not actor_password:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="카카오톡 또는 휴대폰 인증이 필요합니다.")

    try:
        password_matches = verify_password(actor_password, user.password)
    except InvalidPasswordHashError as exc:
        raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail="비밀번호 해시 형식이 올바르지 않습니다.") from exc

    if not password_matches:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="수정 인증 비밀번호가 일치하지 않습니다.")

    return user


def add_change_log(
    db: Session,
    room_id: int,
    actor_user_id: int,
    section_name: str,
    column_name: str,
    previous_value: str | None,
    new_value: str | None,
):
    db.add(
        MemorialRoomChangeLog(
            memorial_room_id=room_id,
            actor_user_id=actor_user_id,
            section_name=section_name,
            column_name=column_name,
            previous_value=previous_value,
            new_value=new_value,
            previous_title=previous_value if column_name == "title" else None,
            new_title=new_value if column_name == "title" else None,
            previous_description=previous_value if column_name == "description" else None,
            new_description=new_value if column_name == "description" else None,
        )
    )


def schedule_change_sms(
    db: Session,
    room: MemorialRoom,
    actor_user_id: int,
    change_count: int,
):
    if change_count <= 0:
        return

    recipient_user_ids = {actor_user_id}
    if room.owner_user_id:
        recipient_user_ids.add(room.owner_user_id)

    message = f"추모공간 '{room.title}' 정보가 {change_count}건 변경되었습니다. 변경이력대장을 확인해 주세요."
    scheduled_at = datetime.utcnow() + timedelta(days=1)
    for recipient_user_id in recipient_user_ids:
        db.add(
            SmsNotificationOutbox(
                memorial_room_id=room.id,
                actor_user_id=actor_user_id,
                recipient_user_id=recipient_user_id,
                change_count=change_count,
                message=message,
                scheduled_at=scheduled_at,
            )
        )


@router.post("/", response_model=MemorialRoomResponse, status_code=status.HTTP_201_CREATED)
def create_room(
    title: str = Form(...),
    description: str = Form(...),
    owner_user_id: int | None = Form(None),
    image: UploadFile | None = File(None),
    db: Session = Depends(get_db),
):
    room = MemorialRoom(
        title=title,
        description=description,
        owner_user_id=owner_user_id,
        image_url=save_image(image),
    )
    db.add(room)
    db.commit()
    db.refresh(room)
    return serialize_room(room)


@router.get("/", response_model=List[MemorialRoomResponse])
def get_rooms(
    keyword: str = Query("", description="Title or description keyword"),
    deceased_name: str = Query("", description="Deceased name keyword"),
    memorial_name: str = Query("", description="Memorial room name keyword"),
    image_status: str = Query("all", description="all, with_image, without_image"),
    current_user_id: int | None = Query(None),
    current_user_role: str = Query("user"),
    db: Session = Depends(get_db),
):
    query = db.query(MemorialRoom)

    if current_user_role != "admin":
        if not current_user_id:
            return []
        query = query.filter(MemorialRoom.owner_user_id == current_user_id)

    if memorial_name.strip():
        query = query.filter(MemorialRoom.title.like(f"%{memorial_name.strip()}%"))

    if image_status == "with_image":
        query = query.filter(MemorialRoom.image_url.isnot(None), MemorialRoom.image_url != "")
    elif image_status == "without_image":
        query = query.filter(or_(MemorialRoom.image_url.is_(None), MemorialRoom.image_url == ""))

    rooms = [serialize_room(room) for room in query.order_by(MemorialRoom.id.desc()).all()]
    keyword_value = keyword.strip()
    deceased_name_value = deceased_name.strip()

    if keyword_value:
        rooms = [
            room
            for room in rooms
            if keyword_value in (room["title"] or "") or keyword_value in (room["description"] or "")
        ]

    if deceased_name_value:
        rooms = [room for room in rooms if deceased_name_value in (room["description"] or "")]

    return rooms


@router.get("/{room_id}", response_model=MemorialRoomResponse)
def get_room(room_id: int, db: Session = Depends(get_db)):
    room = db.query(MemorialRoom).filter(MemorialRoom.id == room_id).first()
    if not room:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Room not found")
    return serialize_room(room)


@router.put("/{room_id}", response_model=MemorialRoomResponse)
def update_room(
    room_id: int,
    title: str | None = Form(None),
    description: str | None = Form(None),
    template: str | None = Form(None),
    actor_user_id: str | None = Form(None),
    actor_password: str | None = Form(None),
    actor_verification_method: str | None = Form(None),
    actor_verification_code: str | None = Form(None),
    actor_verification_confirmed: bool = Form(False),
    image: UploadFile | None = File(None),
    db: Session = Depends(get_db),
):
    room = db.query(MemorialRoom).filter(MemorialRoom.id == room_id).first()
    if not room:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Room not found")

    try:
        parsed_actor_user_id = int(actor_user_id or "")
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="수정 인증 사용자 정보가 올바르지 않습니다.") from exc

    actor = verify_actor(
        db,
        parsed_actor_user_id,
        actor_password,
        actor_verification_method,
        actor_verification_code,
        actor_verification_confirmed,
    )

    next_title = title if title is not None else room.title
    next_description = description if description is not None else room.description
    next_template = template if template is not None else getattr(room, 'template', 'classic')
    change_count = 0

    if room.title != next_title:
        add_change_log(db, room.id, actor.id, "상세정보", "title", room.title, next_title)
        room.title = next_title
        change_count += 1

    if room.description != next_description:
        add_change_log(db, room.id, actor.id, "상세정보", "description", room.description, next_description)
        room.description = next_description
        change_count += 1

    if getattr(room, 'template', 'classic') != next_template:
        add_change_log(db, room.id, actor.id, "템플릿변경", "template", getattr(room, 'template', 'classic'), next_template)
        room.template = next_template
        change_count += 1

    image_url = save_image(image)
    if image_url:
        add_change_log(db, room.id, actor.id, "대표추모사진등록", "image_url", room.image_url, image_url)
        room.image_url = image_url
        change_count += 1

    schedule_change_sms(db, room, actor.id, change_count)
    db.commit()
    db.refresh(room)
    response = serialize_room(room)
    response["scheduled_sms_change_count"] = change_count
    return response


@router.post("/{room_id}/visitor-message", response_model=MemorialRoomResponse)
def update_visitor_message(room_id: int, request: VisitorMessageRequest, db: Session = Depends(get_db)):
    room = db.query(MemorialRoom).filter(MemorialRoom.id == room_id).first()
    if not room:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Room not found")

    if request.actor_user_id is None:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="수정 인증 사용자 정보가 올바르지 않습니다.")

    actor = verify_actor(
        db,
        request.actor_user_id,
        actor_verification_method=request.actor_verification_method,
        actor_verification_code=request.actor_verification_code,
        actor_verification_confirmed=request.actor_verification_confirmed,
    )

    add_change_log(db, room.id, request.actor_user_id, "방문객 추모 메시지 입력", "visitor_message", room.visitor_message, request.visitor_message)
    change_count = 1 if room.visitor_message != request.visitor_message else 0
    room.visitor_message = request.visitor_message
    schedule_change_sms(db, room, actor.id, change_count)
    db.commit()
    db.refresh(room)
    response = serialize_room(room)
    response["scheduled_sms_change_count"] = change_count
    return response


@router.get("/{room_id}/change-logs")
def get_room_change_logs(room_id: int, db: Session = Depends(get_db)):
    logs = (
        db.query(MemorialRoomChangeLog)
        .filter(MemorialRoomChangeLog.memorial_room_id == room_id)
        .order_by(MemorialRoomChangeLog.id.desc())
        .all()
    )
    return [
        {
            "id": log.id,
            "memorial_room_id": log.memorial_room_id,
            "actor_user_id": log.actor_user_id,
            "section_name": log.section_name,
            "column_name": log.column_name,
            "previous_value": log.previous_value,
            "new_value": log.new_value,
            "changed_at": log.changed_at.isoformat() if log.changed_at else None,
        }
        for log in logs
    ]


@router.get("/{room_id}/sms-notifications")
def get_room_sms_notifications(room_id: int, db: Session = Depends(get_db)):
    notifications = (
        db.query(SmsNotificationOutbox)
        .filter(SmsNotificationOutbox.memorial_room_id == room_id)
        .order_by(SmsNotificationOutbox.id.desc())
        .all()
    )
    return [
        {
            "id": item.id,
            "memorial_room_id": item.memorial_room_id,
            "actor_user_id": item.actor_user_id,
            "recipient_user_id": item.recipient_user_id,
            "change_count": item.change_count,
            "message": item.message,
            "status": item.status,
            "scheduled_at": item.scheduled_at.isoformat() if item.scheduled_at else None,
            "created_at": item.created_at.isoformat() if item.created_at else None,
        }
        for item in notifications
    ]


@router.post("/{room_id}/image", response_model=MemorialRoomResponse)
def upload_room_image(
    room_id: int,
    actor_user_id: int | None = Form(None),
    actor_verification_method: str | None = Form(None),
    actor_verification_code: str | None = Form(None),
    actor_verification_confirmed: bool = Form(False),
    image: UploadFile = File(...),
    db: Session = Depends(get_db),
):
    room = db.query(MemorialRoom).filter(MemorialRoom.id == room_id).first()
    if not room:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Room not found")

    if actor_user_id is None:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="수정 인증 사용자 정보가 올바르지 않습니다.")

    verify_actor(
        db,
        actor_user_id,
        actor_verification_method=actor_verification_method,
        actor_verification_code=actor_verification_code,
        actor_verification_confirmed=actor_verification_confirmed,
    )

    image_url = save_image(image)
    add_change_log(db, room.id, actor_user_id or room.owner_user_id or 0, "대표추모사진등록", "image_url", room.image_url, image_url)
    room.image_url = image_url
    schedule_change_sms(db, room, actor_user_id, 1)
    db.commit()
    db.refresh(room)
    response = serialize_room(room)
    response["scheduled_sms_change_count"] = 1
    return response


@router.post("/{room_id}/image-url", response_model=MemorialRoomResponse)
def register_room_image_url(room_id: int, request: ImageUrlRequest, db: Session = Depends(get_db)):
    room = db.query(MemorialRoom).filter(MemorialRoom.id == room_id).first()
    if not room:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Room not found")

    if request.actor_user_id is None:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="수정 인증 사용자 정보가 올바르지 않습니다.")

    verify_actor(
        db,
        request.actor_user_id,
        actor_verification_method=request.actor_verification_method,
        actor_verification_code=request.actor_verification_code,
        actor_verification_confirmed=request.actor_verification_confirmed,
    )

    add_change_log(db, room.id, request.actor_user_id or room.owner_user_id or 0, "대표추모사진등록", "image_url", room.image_url, request.image_url)
    change_count = 1 if room.image_url != request.image_url else 0
    room.image_url = request.image_url
    schedule_change_sms(db, room, request.actor_user_id, change_count)
    db.commit()
    db.refresh(room)
    response = serialize_room(room)
    response["scheduled_sms_change_count"] = change_count
    return response


@router.delete("/{room_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_room(room_id: int, db: Session = Depends(get_db)):
    room = db.query(MemorialRoom).filter(MemorialRoom.id == room_id).first()
    if not room:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Room not found")

    db.delete(room)
    db.commit()
    return None
