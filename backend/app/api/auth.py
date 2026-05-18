import logging
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.db import get_db
from app.models.user import User
from app.services.aes256_crypto import decrypt_text, encrypt_text
from app.services.auth_service import InvalidPasswordHashError, verify_password
from app.services.password_hash import hash_password


router = APIRouter(prefix="/api/auth", tags=["auth"])
logger = logging.getLogger("eruso.auth")


class LoginRequest(BaseModel):
    login_id: Optional[str] = None
    user_id: Optional[int] = None
    email: Optional[str] = None
    password: str


class LoginUser(BaseModel):
    id: int
    login_id: str
    email: str
    name: Optional[str] = None
    role: str


class LoginResponse(BaseModel):
    user: LoginUser


class SignupRequest(BaseModel):
    login_id: str
    password: str
    password_confirm: str
    name: str
    phone: str
    email: str
    provider: str = "local"
    provider_id: str = ""
    user_type: str = "visitor"
    verification_level: str = "level1_view"
    relation_to_deceased: str = ""


class FindIdRequest(BaseModel):
    name: str
    phone: str


class FindPasswordRequest(BaseModel):
    login_id: str
    name: str
    phone: str


def get_role_by_user_id(user_id: int) -> str:
    return "admin" if user_id == 1 else "user"


def find_user_by_email(db: Session, email: str) -> User | None:
    for user in db.query(User).all():
        if decrypt_text(user.email) == email:
            return user
    return None


def find_user_by_name_phone(db: Session, name: str, phone: str) -> User | None:
    for user in db.query(User).all():
        if decrypt_text(user.name) == name and decrypt_text(user.phone) == phone:
            return user
    return None


def serialize_user(user: User) -> dict:
    return {
        "id": user.id,
        "login_id": user.login_id,
        "email": decrypt_text(user.email),
        "name": decrypt_text(user.name),
        "user_type": user.user_type,
        "verification_level": user.verification_level,
        "relation_to_deceased": user.relation_to_deceased,
        "role": get_role_by_user_id(user.id),
    }


@router.post("/login", response_model=LoginResponse)
def login(payload: LoginRequest, db: Session = Depends(get_db)):
    query = db.query(User)
    login_id = payload.login_id.strip() if payload.login_id else ""

    if login_id:
        user = query.filter(User.login_id == login_id).first()
    elif payload.user_id:
        user = query.filter(User.id == payload.user_id).first()
    elif payload.email:
        user = find_user_by_email(db, payload.email)
    else:
        logger.info("login rejected: missing login_id")
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="아이디를 입력해 주세요.")

    if not user:
        logger.info("login failed: login_id=%s reason=user_not_found", login_id or payload.user_id or "email")
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="올바른 사용자의 아이디와 패스워드를 입력해 주세요.",
        )

    try:
        password_matches = verify_password(payload.password, user.password)
    except InvalidPasswordHashError as exc:
        logger.exception("login failed: login_id=%s reason=invalid_password_hash", user.login_id)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="저장된 비밀번호 해시 형식이 올바르지 않습니다.",
        ) from exc

    if not password_matches:
        logger.info("login failed: login_id=%s reason=password_mismatch", user.login_id)
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="올바른 사용자의 아이디와 패스워드를 입력해 주세요.",
        )

    logger.info("login success: login_id=%s user_id=%s role=%s", user.login_id, user.id, get_role_by_user_id(user.id))
    return {"user": serialize_user(user)}


@router.post("/signup", response_model=LoginResponse, status_code=status.HTTP_201_CREATED)
def signup(payload: SignupRequest, db: Session = Depends(get_db)):
    login_id = payload.login_id.strip()
    if not login_id:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="아이디를 입력해 주세요.")

    if payload.password != payload.password_confirm:
        logger.info("signup failed: login_id=%s reason=password_confirm_mismatch", login_id)
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="비밀번호 확인이 일치하지 않습니다.")

    if db.query(User).filter(User.login_id == login_id).first():
        logger.info("signup failed: login_id=%s reason=duplicated_login_id", login_id)
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="이미 사용 중인 아이디입니다.")

    user = User(
        login_id=login_id,
        password=hash_password(payload.password),
        name=encrypt_text(payload.name.strip()),
        phone=encrypt_text(payload.phone.strip()),
        email=encrypt_text(payload.email.strip()),
        provider=payload.provider.strip() or "local",
        provider_id=payload.provider_id.strip() or login_id,
        user_type=payload.user_type.strip() or "visitor",
        verification_level=payload.verification_level.strip() or "level1_view",
        relation_to_deceased=payload.relation_to_deceased.strip(),
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    logger.info("signup success: login_id=%s user_id=%s provider=%s", user.login_id, user.id, user.provider)
    return {"user": serialize_user(user)}


@router.post("/find-id")
def find_id(payload: FindIdRequest, db: Session = Depends(get_db)):
    user = find_user_by_name_phone(db, payload.name.strip(), payload.phone.strip())
    if not user:
        logger.info("find-id failed: reason=no_match")
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="일치하는 가입 정보를 찾을 수 없습니다.")
    logger.info("find-id success: user_id=%s", user.id)
    return {"login_id": user.login_id}


@router.post("/find-password")
def find_password(payload: FindPasswordRequest, db: Session = Depends(get_db)):
    user = find_user_by_name_phone(db, payload.name.strip(), payload.phone.strip())
    if not user or user.login_id != payload.login_id.strip():
        logger.info("find-password failed: login_id=%s reason=no_match", payload.login_id)
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="일치하는 가입 정보를 찾을 수 없습니다.")

    temporary_password = "1234"
    user.password = hash_password(temporary_password)
    db.commit()
    logger.info("find-password success: login_id=%s temporary_password_issued=true", user.login_id)
    return {"temporary_password": temporary_password, "message": "임시 비밀번호가 발급되었습니다."}
