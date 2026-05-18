from __future__ import annotations

import random
import re
from dataclasses import dataclass


POSITIVE_WORDS = {"사랑", "감사", "행복", "따뜻", "웃음", "기억", "좋아"}
SAD_WORDS = {"슬픔", "보고", "그립", "눈물", "이별", "외로움"}
PLACE_HINTS = {"집", "학교", "병원", "공원", "성당", "교회", "절", "바다", "산", "시장"}

RELATED_KEYWORDS = {
    "아버지": ["아버지", "가족", "책임감", "바다 여행", "따뜻한 식사", "웃음", "감사합니다", "보고 싶습니다"],
    "어머니": ["어머니", "사랑", "집밥", "기도", "따뜻한 품", "가족", "감사합니다", "그리움"],
    "할아버지": ["할아버지", "손주", "이야기", "산책", "옛날 사진", "웃음", "가르침", "보고 싶습니다"],
    "할머니": ["할머니", "손주", "따뜻한 말", "집", "기도", "시장", "음식", "감사합니다"],
    "친구": ["친구", "함께", "웃음", "여행", "약속", "추억", "고맙다", "잊지 않을게"],
}

MEMORIAL_PLACES = [
    {
        "name": "국립서울현충원",
        "category": "국가 보훈",
        "address": "서울특별시 동작구 현충로 210",
        "keywords": ["현충원", "서울", "국립", "보훈", "호국"],
        "phone": "1522-1555",
        "homepage": "https://www.snmb.mil.kr",
    },
    {
        "name": "국립대전현충원",
        "category": "국가 보훈",
        "address": "대전광역시 유성구 현충원로 251",
        "keywords": ["현충원", "대전", "국립", "보훈", "호국"],
        "phone": "042-718-7114",
        "homepage": "https://www.dnc.go.kr",
    },
    {
        "name": "국립임실호국원",
        "category": "국가 보훈",
        "address": "전북특별자치도 임실군 강진면 호국로 420",
        "keywords": ["호국원", "임실", "국립", "보훈"],
        "phone": "063-640-6081",
        "homepage": "https://www.mpva.go.kr/isnc",
    },
    {
        "name": "국립영천호국원",
        "category": "국가 보훈",
        "address": "경상북도 영천시 고경면 호국로 1720",
        "keywords": ["호국원", "영천", "국립", "보훈"],
        "phone": "054-330-0850",
        "homepage": "https://www.mpva.go.kr/ync",
    },
    {
        "name": "국립괴산호국원",
        "category": "국가 보훈",
        "address": "충청북도 괴산군 문광면 호국로 159",
        "keywords": ["호국원", "괴산", "국립", "보훈"],
        "phone": "043-830-1177",
        "homepage": "https://www.mpva.go.kr/gsnc",
    },
    {
        "name": "서울추모공원",
        "category": "지자체",
        "address": "서울특별시 서초구 양재대로12길 74",
        "keywords": ["추모공원", "서울", "화장시설", "민간"],
        "phone": "02-3498-2581",
        "homepage": "https://www.sisul.or.kr",
    },
    {
        "name": "용인공원",
        "category": "민간 추모공원",
        "address": "경기도 용인시 처인구 모현읍 새래로 158-33",
        "keywords": ["추모공원", "용인", "민간", "봉안"],
        "phone": "031-334-3484",
        "homepage": "https://www.yongin-park.com",
    },
]


@dataclass
class ElderVoiceResult:
    transcript: str
    normalized_text: str
    confidence: float
    accessibility_notes: list[str]


def normalize_elder_speech(text: str) -> str:
    cleaned = re.sub(r"\s+", " ", text or "").strip()
    for filler in ["어...", "음...", "그...", "저...", "어", "음"]:
        cleaned = cleaned.replace(filler, "").strip()
    return cleaned or "음성 내용을 확인하려면 다시 녹음해 주세요."


def transcribe_elder_voice(transcript_hint: str = "", speech_rate: str = "slow") -> ElderVoiceResult:
    normalized = normalize_elder_speech(transcript_hint)
    notes = [
        "큰 버튼과 짧은 안내 문구를 우선 제공합니다.",
        "천천히 말해도 문장이 끊기지 않도록 후처리합니다.",
    ]

    if speech_rate == "slow":
        confidence = 0.86
        notes.append("느린 발화로 판단되어 문장 간 공백을 보정했습니다.")
    elif speech_rate == "unclear":
        confidence = 0.68
        notes.append("불명확한 발화가 있어 가족 확인 단계를 권장합니다.")
    else:
        confidence = 0.78

    return ElderVoiceResult(
        transcript=transcript_hint,
        normalized_text=normalized,
        confidence=confidence,
        accessibility_notes=notes,
    )


def analyze_memorial_text(text: str) -> dict:
    source = text or ""
    words = re.findall(r"[가-힣A-Za-z0-9]+", source)
    positive_score = sum(1 for word in POSITIVE_WORDS if word in source)
    sad_score = sum(1 for word in SAD_WORDS if word in source)

    if sad_score > positive_score:
        emotion = "그리움"
    elif positive_score > 0:
        emotion = "감사"
    else:
        emotion = "차분함"

    places = [place for place in PLACE_HINTS if place in source]
    keywords = []
    for word in words:
        if len(word) >= 2 and word not in keywords:
            keywords.append(word)
        if len(keywords) == 8:
            break

    return {
        "emotion": emotion,
        "keywords": keywords,
        "places": places,
        "summary": build_memory_summary(source, emotion, keywords),
    }


def build_memory_summary(text: str, emotion: str, keywords: list[str]) -> str:
    if not text.strip():
        return "추모글을 입력하면 감정과 기억 키워드를 정리합니다."

    keyword_text = ", ".join(keywords[:4]) if keywords else "소중한 기억"
    return f"{emotion}의 정서가 담긴 기록입니다. 핵심 기억은 {keyword_text}입니다."


def suggest_related_keywords(seed: str, limit: int = 8) -> list[str]:
    source = seed or ""
    matched = []

    for key, suggestions in RELATED_KEYWORDS.items():
        if key in source:
            matched.extend(suggestions)

    if not matched:
        matched = ["사랑합니다", "감사합니다", "기억합니다", "보고 싶습니다", "가족", "웃음", "여행", "함께"]

    unique = list(dict.fromkeys(matched))
    random.shuffle(unique)
    return unique[:limit]


def search_memorial_places(keyword: str = "", category: str = "all") -> list[dict]:
    query = (keyword or "").strip().lower()
    results = []

    for place in MEMORIAL_PLACES:
        text = " ".join([place["name"], place["category"], place["address"], *place["keywords"]]).lower()
        category_match = category == "all" or category in place["category"]
        keyword_match = not query or query in text

        if category_match and keyword_match:
            results.append(
                {
                    **place,
                    "data_source": "curated_seed",
                    "portal_ready": True,
                    "map_query": f'{place["name"]} {place["address"]}',
                    "image_search_url": f'https://www.google.com/search?tbm=isch&q={place["name"]}',
                    "portal_search_url": f'https://www.google.com/search?q={place["name"]} 공식',
                }
            )

    return results


def build_location_guidance(place_name: str, address: str = "", transport_mode: str = "public") -> dict:
    place = place_name.strip() or "추모 장소"
    address_text = address.strip() or "주소 미등록"
    transport_label = {
        "public": "대중교통",
        "car": "자가용",
        "walk": "도보",
    }.get(transport_mode, "대중교통")

    return {
        "place_name": place,
        "address": address_text,
        "transport_mode": transport_label,
        "map_query": f"{place} {address_text}".strip(),
        "guidance_steps": [
            f"{place} 위치 정보를 확인합니다.",
            f"{transport_label} 기준의 이동 안내를 제공합니다.",
            "가족에게 공유할 방문 메모와 기일 일정을 함께 남길 수 있습니다.",
        ],
    }


def generate_memorial_content(
    room_title: str,
    memories: str,
    tone: str = "warm",
    content_type: str = "message",
) -> dict:
    title = room_title.strip() or "고인"
    memory_text = memories.strip() or "함께 나눈 소중한 시간"
    tone_label = {
        "warm": "따뜻한",
        "calm": "차분한",
        "formal": "정중한",
    }.get(tone, "따뜻한")
    type_label = {
        "message": "추모 메시지",
        "album": "추모 앨범 문구",
        "video": "추모 영상 스크립트",
    }.get(content_type, "추모 메시지")

    headline = f"{title}님, 오늘도 우리의 기억 속에 함께 계십니다"
    short_message = (
        f"{title}님과 함께한 {memory_text}의 순간은 시간이 지나도 흐려지지 않습니다. "
        f"남겨진 마음을 {tone_label} 말로 모아 오래 간직합니다."
    )
    video_script = (
        f"첫 장면은 {title}님의 대표 사진으로 시작합니다. "
        f"이어 {memory_text}을 떠올리게 하는 사진을 천천히 보여주고, "
        f"마지막에는 '당신의 사랑을 기억합니다'라는 문구로 마무리합니다."
    )
    anniversary_message = (
        f"오늘은 {title}님을 더욱 깊이 떠올리는 날입니다. "
        f"함께했던 시간과 마음을 가족이 다시 나누며 조용히 안부를 전합니다."
    )
    share_copy = (
        f"가족과 지인이 함께 {title}님을 기억할 수 있도록 추모공간을 열었습니다. "
        "사진과 짧은 메시지로 마음을 남겨 주세요."
    )

    cards = [
        {
            "type": "memory_card",
            "title": "모바일 추모 카드",
            "body": short_message,
            "cta": "가족 단체방 공유",
        },
        {
            "type": "short_form_video",
            "title": "30초 추모 숏폼 구성",
            "body": video_script,
            "cta": "사진 5장과 배경음악으로 제작",
        },
        {
            "type": "anniversary",
            "title": "기일/생신 알림 메시지",
            "body": anniversary_message,
            "cta": "예약 발송 후보",
        },
        {
            "type": "share",
            "title": "방문 초대 문구",
            "body": share_copy,
            "cta": "QR/링크 공유",
        },
    ]

    return {
        "content_type": type_label,
        "tone": tone_label,
        "headline": headline,
        "draft": short_message,
        "cards": cards,
        "recommended_assets": ["대표 사진", "대표 사진 3~5장", "가족 회고 문장", "기일 또는 생신 정보", "배경음악", "공유용 QR 코드"],
    }


def build_restoration_module(
    room_title: str,
    photo_count: int = 3,
    voice_sample_seconds: int = 0,
    memories: str = "",
    consent_confirmed: bool = False,
) -> dict:
    title = room_title.strip() or "고인"
    safe_photo_count = max(0, photo_count)
    safe_voice_seconds = max(0, voice_sample_seconds)
    memory_text = memories.strip() or "가족이 남긴 회고 기록"

    face_similarity = min(95, 82 + safe_photo_count * 3)
    face_status = "mvp_ready" if safe_photo_count >= 3 and consent_confirmed else "needs_data"
    twin_status = "mvp_ready" if safe_photo_count >= 2 and memories.strip() and consent_confirmed else "needs_data"
    voice_status = "advanced_ready" if safe_voice_seconds >= 60 and consent_confirmed else "advanced_planned"

    return {
        "module_name": "AI 추모 아바타 생성 모듈",
        "subject": title,
        "consent_required": True,
        "consent_confirmed": consent_confirmed,
        "overall_stage": "MVP 구현" if consent_confirmed else "동의 확인 필요",
        "avatar_mvp": {
            "stage": "1단계 MVP",
            "status": "video_avatar_ready" if consent_confirmed and safe_photo_count >= 1 else "needs_photo_or_consent",
            "summary": "사진 1장과 음성 파일, 가족 기록을 바탕으로 짧은 영상형 추모 아바타를 생성합니다.",
            "required_inputs": ["고인 사진", "음성 녹음 파일", "가족이 입력한 말투/추억/주요 사건"],
            "output": ["AI 생성 콘텐츠 라벨", "짧은 추모 메시지 영상", "사진 슬라이드와 내레이션 구성"],
        },
        "avatar_pipeline": [
            {"step": "데이터 수집", "status": "mvp_ready", "items": ["사진", "음성", "생전 기록", "편지/문자/인터뷰"]},
            {"step": "얼굴·표정 생성", "status": "mvp_ready", "items": ["얼굴 복원", "표정 후보", "영상형 아바타"]},
            {"step": "음성 복제 TTS", "status": "advanced_planned", "items": ["1분 이상 음성 샘플", "말투 옵션", "감정 음성"]},
            {"step": "립싱크 생성", "status": "advanced_planned", "items": ["AI 립싱크", "표정 애니메이션", "FFmpeg 영상 합성"]},
            {"step": "대화형 아바타", "status": "advanced_planned", "items": ["LLM", "RAG 기억 DB", "부적절 응답 차단"]},
        ],
        "safety_labeling": {
            "label": "AI 추모 아바타",
            "notice": "본 콘텐츠는 실제 고인이 직접 말하는 영상이 아니라 유가족 동의 기반 AI 생성 추모 콘텐츠입니다.",
            "controls": ["가족 인증", "사용 동의", "AI 생성 표시", "악용 방지", "가족 검수 후 공개"],
        },
        "digital_twin": {
            "stage": "MVP 구현",
            "status": twin_status,
            "summary": f"{title}님의 사진, 회고 문장, 추모공간 정보를 결합해 비대면 추모용 디지털 트윈 프로필을 구성합니다.",
            "preview": {
                "persona": f"{title}님의 생전 분위기와 가족이 기억하는 표현을 바탕으로 한 추모형 디지털 프로필",
                "memory_anchor": memory_text,
                "interaction_scope": "추모 메시지 낭독, 생애 기록 안내, 가족 회고 질문 응답",
            },
        },
        "face_restoration": {
            "stage": "MVP 구현",
            "status": face_status,
            "target_similarity": "95% 이상",
            "estimated_similarity": face_similarity,
            "summary": "소량의 사진 데이터를 기반으로 색감 보정, 얼굴 선명화, 노이즈 제거, 대표 이미지 후보 생성을 수행합니다.",
            "required_inputs": ["정면 사진 1장 이상", "가족 검수", "복원 동의"],
        },
        "voice_synthesis": {
            "stage": "고도화 구현",
            "status": voice_status,
            "summary": "고유 음색과 말투 복원은 1분 이상 음성 샘플 확보 후 인터랙티브 대화형 합성으로 확장합니다.",
            "required_inputs": ["음성 샘플 60초 이상", "문장 스크립트", "가족 검수"],
        },
        "persistent_storage": {
            "stage": "고도화 구현",
            "status": "advanced_planned",
            "summary": "원본 사진, 복원 결과, 음성 샘플, 생성 콘텐츠를 분산 스토리지와 해시 검증으로 영속 보존합니다.",
            "controls": ["AES-256 개인정보 암호화", "무결성 해시", "분산 저장 연계 준비"],
        },
        "healing_experience": {
            "stage": "고도화 구현",
            "status": "advanced_planned",
            "summary": "유가족의 정서적 치유를 위해 과도한 재현 대신 추모형 안내, 회고 카드, 음성 낭독 중심으로 제공합니다.",
            "safety_notes": ["유가족 동의 필수", "고인을 사칭하는 표현 제한", "생성 콘텐츠 가족 검수 후 공개"],
        },
        "mvp_deliverables": [
            "디지털 트윈 프로필 카드",
            "안면 복원 준비도 및 95% 유사도 목표 리포트",
            "가족 검수용 복원 체크리스트",
            "고도화 로드맵 표시",
        ],
    }


def build_face_restoration_mvp(
    room_title: str,
    photo_count: int = 3,
    consent_confirmed: bool = False,
    concept_description: str = "",
) -> dict:
    title = room_title.strip() or "고인"
    safe_photo_count = max(0, photo_count)
    similarity = min(95, 80 + safe_photo_count * 3)
    is_ready = consent_confirmed and safe_photo_count >= 3
    concept = concept_description.strip() or "원본 인상을 보존하는 자연스러운 추모 사진"

    return {
        "module": "딥러닝 기반 안면 복원",
        "stage": "MVP 구현",
        "status": "restoration_candidate_ready" if is_ready else "needs_photo_or_consent",
        "subject": title,
        "target_similarity": "95% 이상",
        "estimated_similarity": similarity,
        "summary": "소량의 사진 데이터를 기반으로 색감 보정, 얼굴 선명화, 노이즈 제거, 대표 이미지 후보 생성을 수행합니다.",
        "concept_description": concept,
        "pipeline": [
            {"step": "사진 품질 진단", "result": f"{safe_photo_count}장 입력 기준 얼굴 영역과 해상도 점검"},
            {"step": "컨셉 반영", "result": f"사용자 설명 '{concept}' 기준으로 복원 방향을 설정"},
            {"step": "색감 보정", "result": f"{concept} 분위기에 맞춰 오래된 사진의 색 바램과 노출 편차를 보정"},
            {"step": "얼굴 선명화", "result": "눈, 코, 입 윤곽과 피부 질감을 자연스럽게 개선"},
            {"step": "노이즈 제거", "result": "스크래치, 압축 노이즈, 배경 잡음을 완화"},
            {"step": "대표 이미지 후보 생성", "result": "가족 검수용 후보 3종 생성"},
        ],
        "candidate_images": [
            {
                "label": "자연 복원 후보",
                "description": f"{title}님의 원본 인상을 보존하면서 '{concept}' 컨셉을 가장 절제해 반영한 후보",
                "similarity": similarity,
            },
            {
                "label": "선명도 강화 후보",
                "description": f"'{concept}' 상황에 어울리도록 얼굴 윤곽과 눈매 선명도를 우선한 후보",
                "similarity": max(0, similarity - 1),
            },
            {
                "label": "색감 복원 후보",
                "description": f"'{concept}' 분위기에 맞춰 피부 톤과 사진 색감을 보정한 후보",
                "similarity": max(0, similarity - 2),
            },
        ],
        "approval_required": True,
        "family_review_note": "MVP 단계에서는 자동 공개하지 않고 가족 검수 후 대표 이미지로 등록합니다.",
    }


def build_voice_synthesis_profile(
    room_title: str,
    voice_sample_seconds: int = 0,
    script: str = "",
    consent_confirmed: bool = False,
    concept_description: str = "",
) -> dict:
    title = room_title.strip() or "고인"
    safe_seconds = max(0, voice_sample_seconds)
    ready = consent_confirmed and safe_seconds >= 60
    raw_concept = concept_description.strip()
    concept = normalize_memorial_avatar_concept(raw_concept)
    base_script = script.strip() or f"{title}님을 기억하는 가족에게 따뜻한 안부를 전합니다."

    return {
        "module": "음성 합성 기술",
        "stage": "고도화 구현",
        "status": "interactive_voice_profile_ready" if ready else "needs_voice_sample_or_consent",
        "subject": title,
        "sample_requirement": "1분 이상 음성 샘플",
        "sample_seconds": safe_seconds,
        "summary": "고유의 음색과 말투를 복원하여 인터랙티브 대화형 추모 경험으로 확장합니다.",
        "concept_description": concept,
        "voice_profile": {
            "tone": concept,
            "speech_style": f"가족이 기억하는 성격과 말투를 존중하되, 추모 콘텐츠에 맞게 순화한 표현으로 구성",
            "interaction_scope": ["추모 메시지 낭독", "생애 기록 소개", "가족 회고 질문 응답"],
        },
        "preview_script": base_script,
        "dialogue_preview": [
            {"visitor": "오늘 많이 보고 싶어요.", "response": f"{title}님을 기억하는 마음을 차분히 나눌 수 있도록 가족 검수용 답변을 준비합니다."},
            {"visitor": "가족에게 남길 말을 들려주세요.", "response": f"{base_script} 실제 공개 전에는 가족이 말투와 표현을 확인합니다."},
        ],
        "safety_controls": [
            "유가족 동의 및 음성 샘플 권한 확인",
            "가족 검수 전 외부 공개 제한",
            "고인을 사칭하는 임의 발언 생성 제한",
        ],
    }


def normalize_memorial_avatar_concept(concept_description: str) -> str:
    source = (concept_description or "").strip()
    if not source:
        return "차분하고 따뜻한 가족 추모 대화"

    traits = []
    if any(word in source for word in ["고집", "자기주장", "강함", "강한"]):
        traits.append("소신이 분명하고 자기 기준이 뚜렷한 성격")
    if any(word in source for word in ["거친", "무서운", "무섭", "높은", "톤"]):
        traits.append("말투는 단호하지만 추모 영상에서는 차분하고 정중하게 순화")
    if any(word in source for word in ["사투리", "전라도", "전라"]):
        traits.append("전라도 말투의 뉘앙스를 과하지 않게 반영")
    if any(word in source for word in ["존댓말", "다정", "따뜻"]):
        traits.append("가족 호칭과 다정한 표현을 우선 반영")

    if not traits:
        traits.append("가족이 기억하는 말투와 성격을 추모 콘텐츠에 맞게 절제해 반영")

    return ", ".join(dict.fromkeys(traits))


def build_audio_feature_summary(audio_features: dict | None) -> str:
    audio_features = audio_features or {}
    parts = []
    if audio_features.get("duration_seconds"):
        parts.append(f"음성 길이 {audio_features['duration_seconds']}초")
    if audio_features.get("energy"):
        parts.append(str(audio_features["energy"]))
    if audio_features.get("pace_hint"):
        parts.append(str(audio_features["pace_hint"]))
    if audio_features.get("mean_volume_db") is not None:
        parts.append(f"평균 음량 {audio_features['mean_volume_db']}dB")
    return ", ".join(parts) if parts else "음성 특징 미확보"


def build_avatar_script_lines(
    title: str,
    concept: str,
    memories: str,
    audio_features: dict | None,
    situation_description: str = "",
    avatar_script_text: str = "",
) -> list[str]:
    manual_script = avatar_script_text.strip()
    if manual_script:
        return [
            manual_script,
            f"이 멘트는 업로드 음성의 목소리 톤과 발화 특징을 참고해 {title}님 추모 아바타 영상에 적용됩니다.",
            "가족 검수 후 공개할 수 있도록 AI 생성 콘텐츠임을 표시합니다.",
        ]

    memory_text = memories.strip() or "가족이 남긴 추억과 주요 사건"
    situation = situation_description.strip() or "가족에게 마음을 전하는 추모 상황"
    audio_summary = build_audio_feature_summary(audio_features)
    sentence_shape = "짧고 또렷하게" if "짧고" in audio_summary else "천천히 호흡을 두고"
    return [
        f"{situation}에 맞춰 {title}님을 기억하는 추모 인사를 전합니다.",
        f"{memory_text}의 기억을 중심으로, {concept}의 분위기를 {sentence_shape} 담아냅니다.",
        f"업로드 음성에서는 {audio_summary} 특성을 추출했고, 멘트의 호흡과 문장 길이에만 반영합니다.",
    ]


def build_restoration_from_assets(
    room_title: str,
    photos: list[dict],
    audio: dict | None = None,
    memories: str = "",
    consent_confirmed: bool = False,
    concept_description: str = "",
    situation_description: str = "",
    avatar_script_text: str = "",
    processed_assets: dict | None = None,
) -> dict:
    title = room_title.strip() or "고인"
    photo_count = len(photos)
    voice_seconds = int(audio.get("estimated_seconds", 0)) if audio else 0
    audio_features = audio.get("audio_features", {}) if audio else {}
    raw_concept = concept_description.strip()
    concept = normalize_memorial_avatar_concept(raw_concept)
    audio_summary = build_audio_feature_summary(audio_features)
    avatar_script_lines = build_avatar_script_lines(
        title,
        concept,
        memories,
        audio_features,
        situation_description,
        avatar_script_text,
    )
    module = build_restoration_module(
        room_title=title,
        photo_count=photo_count,
        voice_sample_seconds=voice_seconds,
        memories=memories,
        consent_confirmed=consent_confirmed,
    )
    face = build_face_restoration_mvp(title, photo_count, consent_confirmed, concept)
    voice = build_voice_synthesis_profile(title, voice_seconds, memories, consent_confirmed, concept)
    processed_assets = processed_assets or {}
    generation_mode = processed_assets.get("generation_mode", "full_body_render")
    face_candidates = processed_assets.get("face_candidates", [])
    scene_images = processed_assets.get("scene_images", [])
    full_body_render = processed_assets.get("full_body_render")
    avatar_media = processed_assets.get("avatar_media")

    for candidate, processed in zip(face.get("candidate_images", []), face_candidates):
        candidate.update(processed)
        candidate["description"] = (
            f"{candidate['description']} 실제 업로드 사진을 기반으로 생성한 MVP 미리보기입니다."
        )

    scenes = []
    if generation_mode != "avatar_video":
        for index, photo in enumerate(photos[:5], start=1):
            rendered_scene = scene_images[index - 1] if index - 1 < len(scene_images) else None
            scenes.append(
                {
                    "order": index,
                    "title": f"{index}장면: {photo['original_filename']}",
                    "image_url": photo["url"],
                    "rendered_image_url": rendered_scene.get("image_url") if rendered_scene else None,
                    "render_type": rendered_scene.get("render_type") if rendered_scene else "original_reference",
                    "caption": f"{title}님을 기억하는 사진 자료를 가족 검수용 추모 장면으로 천천히 보여줍니다.",
                    "duration_seconds": 5,
                }
            )

        if not scenes:
            scenes.append(
                {
                    "order": 1,
                    "title": "1장면: 대표 이미지 준비 필요",
                    "image_url": None,
                    "caption": f"{title}님의 대표 사진을 등록하면 추모 영상 첫 장면으로 구성합니다.",
                    "duration_seconds": 5,
                }
            )

    avatar_package = {
        "stage": "1단계 MVP",
        "status": "avatar_profile_ready" if generation_mode == "avatar_video" and photos else "needs_avatar_assets",
        "title": f"{title}님 AI 추모 아바타",
        "identity_sources": {
            "photos": photo_count,
            "voice_seconds": voice_seconds,
            "life_records": memories.strip() or "가족 기록 미입력",
        },
        "persona_profile": {
            "speech_style": concept,
            "voice_signature": audio_summary,
            "situation": situation_description.strip() or "상황 설명 미입력",
            "script_source": "manual_text" if avatar_script_text.strip() else "generated_from_profile",
            "memory_anchor": memories.strip() or "가족이 입력한 생전 기록을 바탕으로 구성",
            "family_addressing": "가족 호칭은 공개 전 검수 후 확정",
        },
        "avatar_outputs": [
            "아바타 미리보기 카드",
            "말투 샘플 대사",
            "추모 영상 스크립트",
            "대화형 Q&A 미리보기",
        ],
        "preview_card": {
            "avatar_name": f"{title}님 추모 아바타",
            "role": "가족 기록을 바탕으로 추모 메시지를 전하는 AI 디지털 휴먼",
            "voice_direction": concept,
            "memory_summary": memories.strip() or "가족이 입력한 기억을 바탕으로 구성",
            "disclaimer": "실제 고인이 직접 말하는 것이 아닌 AI 생성 추모 콘텐츠",
        },
        "speech_samples": [
            avatar_script_lines[0],
            avatar_script_lines[1],
            avatar_script_lines[2],
        ],
        "memorial_video_script": [
            {"scene": "오프닝", "line": f"{title}님을 기억하는 추모 아바타입니다. 이 영상은 가족의 동의와 검수를 거친 AI 생성 콘텐츠입니다."},
            {"scene": "멘트", "line": avatar_script_lines[0]},
            {"scene": "기억 소개", "line": avatar_script_lines[1]},
            {"scene": "음성 특성 반영", "line": avatar_script_lines[2]},
            {"scene": "마무리", "line": "남겨진 마음을 소중히 간직하며, 오늘도 가족의 기록 안에서 따뜻하게 기억하겠습니다."},
        ],
        "dialogue_guardrails": [
            "고인을 사칭하는 단정 표현 금지",
            "가족 기록에 없는 사실 생성 제한",
            "부적절하거나 공격적인 응답 차단",
            "AI 생성 추모 아바타 라벨 표시",
        ],
        "sample_dialogue": [
            {"family": "오늘 많이 보고 싶어요.", "avatar": f"{title}님을 기억하는 마음을 가족의 기록 안에서 차분히 나누도록 구성합니다."},
            {"family": "가족에게 남길 말을 들려주세요.", "avatar": "공개 전 가족 검수를 거친 추모 메시지 초안으로 제공합니다."},
        ],
    }

    video_package = {
        "stage": "MVP 구현",
        "status": "video_avatar_storyboard_ready"
        if generation_mode == "avatar_video"
        else "full_body_render_ready"
        if full_body_render and full_body_render.get("status") == "completed"
        else "needs_ai_render_provider",
        "title": f"{title}님 영상형 추모 아바타 패키지" if generation_mode == "avatar_video" else f"{title}님 현실감 AI 렌더 패키지",
        "duration_seconds": sum(scene["duration_seconds"] for scene in scenes),
        "scenes": scenes,
        "generation_mode": generation_mode,
        "avatar_package": avatar_package if generation_mode == "avatar_video" else None,
        "avatar_media": avatar_media if generation_mode == "avatar_video" else None,
        "full_body_render": full_body_render,
        "concept_description": concept,
        "raw_concept_review_required": bool(raw_concept),
        "narration": f"{title}님을 기억하는 가족 기록을 바탕으로 구성한 내레이션입니다. {voice['preview_script']}",
        "output_note": "사진·음성·생전 기록을 기반으로 영상형 추모 아바타 스토리보드, 말투 프로필, 내레이션을 구성합니다."
        if generation_mode == "avatar_video"
        else "전신 장면은 원본 사진을 배경에 붙이는 편집 방식으로 대체하지 않습니다. AI_IMAGE_RENDER_API_URL 연동 시 업로드 얼굴 참고 사진과 컨셉 설명을 전달해 현실적인 전신 장면 이미지를 생성합니다.",
        "avatar_notice": "AI 생성 추모 아바타 콘텐츠입니다. 실제 고인이 직접 말하는 영상이 아니며 가족 검수 후 공개해야 합니다.",
    }

    def public_asset(asset: dict | None) -> dict | None:
        if not asset:
            return None
        return {key: value for key, value in asset.items() if key != "filepath"}

    module["uploaded_assets"] = {
        "photos": [public_asset(photo) for photo in photos],
        "audio": public_asset(audio),
    }
    module["face_restoration"] = face
    module["voice_synthesis"] = voice
    module["video_package"] = video_package
    module["mvp_deliverables"] = [
        "사진 1장 기반 영상형 추모 아바타",
        "음성 샘플 기반 추모 내레이션/TTS 준비",
        "생전 기록 기반 대사 생성",
        "AI 생성 콘텐츠 라벨 및 가족 검수 절차",
    ]
    return module
