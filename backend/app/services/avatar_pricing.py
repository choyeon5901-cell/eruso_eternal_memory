<<<<<<< HEAD
from __future__ import annotations
=======
﻿from __future__ import annotations
>>>>>>> dbdbc7421db3b7ad72a85662e9919b1d05bc8d57

import os

COMMERCIAL_API_PROVIDERS = {"heygen", "heygen_avatar", "heygen_avatar_iv", "avatar_iv"}
OPEN_SOURCE_AVATAR_PROVIDERS = {
    "sadtalker",
    "diffusion_3dgs",
    "spatial_3dgs",
    "gaussian_splatting",
    "3dgs",
    "liveportrait",
    "musetalk",
    "echomimic",
    "echomimic_v2",
    "hallo",
    "hallo2",
}
LOCAL_FREE_PROVIDERS = {"", "local", "none", "local_ffmpeg"}


def normalize_avatar_provider(provider: str | None) -> str:
    normalized = (provider or "").strip().lower().replace("-", "_")
    aliases = {
        "diffusion3dgs": "diffusion_3dgs",
        "diffusion_gaussian_splatting": "diffusion_3dgs",
        "heygenavatar": "heygen_avatar_iv",
        "heygeniv": "heygen_avatar_iv",
        "avatariv": "heygen_avatar_iv",
        "live_portrait": "liveportrait",
        "echo_mimic": "echomimic",
    }
    return aliases.get(normalized, normalized)


def _env_float(name: str, default: float) -> float:
    raw = os.getenv(name, "").strip()
    if not raw:
        return default
    try:
        return float(raw)
    except ValueError:
        return default


def _resolve_heygen_rate_usd_per_minute() -> float:
    engine = os.getenv("HEYGEN_AVATAR_ENGINE", "avatar_iv").strip().lower().replace("-", "_")
    avatar_type = os.getenv("HEYGEN_AVATAR_TYPE", "photo_avatar").strip().lower().replace("-", "_")

    if engine in {"avatar_iii", "avatar3", "avatar_3"}:
        return _env_float("HEYGEN_AVATAR_III_USD_PER_MINUTE", 1.0)

    if avatar_type in {"digital_twin", "studio_avatar", "studio"}:
        return _env_float("HEYGEN_AVATAR_IV_DIGITAL_TWIN_USD_PER_MINUTE", 4.0)

    return _env_float("HEYGEN_AVATAR_IV_PHOTO_USD_PER_MINUTE", 3.0)


def _round_usd(amount: float) -> float:
    if amount <= 0:
        return 0.0
    return round(amount + 0.0000001, 4)


def estimate_avatar_generation_pricing(provider: str | None, duration_seconds: float | int | None) -> dict:
    normalized = normalize_avatar_provider(provider)
    seconds = max(0.0, float(duration_seconds or 0))
    free_seconds = _env_float("AVATAR_OPEN_SOURCE_FREE_SECONDS", 5.0)
    api_reference_rate = _env_float("AVATAR_API_REFERENCE_USD_PER_MINUTE", _resolve_heygen_rate_usd_per_minute())

    if normalized in COMMERCIAL_API_PROVIDERS:
        rate = _resolve_heygen_rate_usd_per_minute()
        return {
            "provider": normalized,
            "category": "commercial_avatar_api",
            "billing_model": "pay_per_actual_second",
            "duration_seconds": seconds,
            "free_seconds": 0,
            "is_free": False,
            "billing_required": True,
            "billable_seconds": seconds,
            "rate_usd_per_minute": rate,
            "estimated_cost_usd": _round_usd((seconds / 60.0) * rate),
            "quote_status": "estimated" if seconds > 0 else "duration_required_for_final_quote",
            "policy": "HeyGen 媛숈? ?몃? ?곸슜 API???앹꽦 湲몄씠???곕씪 ??긽 ?좊즺 泥섎━?쒕떎.",
        }

    if normalized in OPEN_SOURCE_AVATAR_PROVIDERS:
        is_free_trial = seconds > 0 and seconds < free_seconds
        billable_seconds = 0.0 if is_free_trial else seconds
        return {
            "provider": normalized,
            "category": "local_open_source_module",
            "billing_model": "free_under_threshold_then_api_reference_rate",
            "duration_seconds": seconds,
            "free_seconds": free_seconds,
            "is_free": is_free_trial,
            "billing_required": not is_free_trial,
            "billable_seconds": billable_seconds,
            "rate_usd_per_minute": api_reference_rate,
            "estimated_cost_usd": _round_usd((billable_seconds / 60.0) * api_reference_rate),
            "quote_status": "estimated" if seconds > 0 else "duration_required_for_final_quote",
            "policy": "LivePortrait, MuseTalk, EchoMimic, Hallo 怨꾩뿴? 5珥?誘몃쭔 泥댄뿕留?臾대즺濡??먭퀬, 洹??댁긽? API 湲곗? ?④?濡?怨쇨툑?쒕떎.",
        }

    if normalized in LOCAL_FREE_PROVIDERS:
        return {
            "provider": normalized or "local",
            "category": "local_mvp_fallback",
            "billing_model": "free_mvp_preview",
            "duration_seconds": seconds,
            "free_seconds": None,
            "is_free": True,
            "billing_required": False,
            "billable_seconds": 0,
            "rate_usd_per_minute": 0,
            "estimated_cost_usd": 0,
            "quote_status": "estimated" if seconds > 0 else "duration_required_for_final_quote",
            "policy": "濡쒖뺄 2D MVP 誘몃━蹂닿린???덉쭏 寃?섏슜 臾대즺 寃곌낵濡??붾떎.",
        }

    return {
        "provider": normalized or "unknown",
        "category": "unknown_avatar_engine",
        "billing_model": "manual_review",
        "duration_seconds": seconds,
        "free_seconds": free_seconds,
        "is_free": False,
        "billing_required": True,
        "billable_seconds": seconds,
        "rate_usd_per_minute": api_reference_rate,
        "estimated_cost_usd": _round_usd((seconds / 60.0) * api_reference_rate),
        "quote_status": "manual_review",
        "policy": "?????녿뒗 ?붿쭊? ?댁쁺?먭? ?덉쭏怨?鍮꾩슜???뺤씤????怨쇨툑 ?뺤콉???뺤젙?쒕떎.",
    }


def build_avatar_pricing_policy(provider: str | None = None) -> dict:
    normalized = normalize_avatar_provider(provider or os.getenv("AVATAR_ENGINE_PROVIDER", "local"))
    return {
        "active_provider": normalized,
        "commercial_api_providers": sorted(COMMERCIAL_API_PROVIDERS),
        "open_source_module_providers": sorted(OPEN_SOURCE_AVATAR_PROVIDERS),
        "local_free_providers": sorted(set(item or "local" for item in LOCAL_FREE_PROVIDERS)),
        "open_source_free_seconds": _env_float("AVATAR_OPEN_SOURCE_FREE_SECONDS", 5.0),
        "api_reference_usd_per_minute": _env_float("AVATAR_API_REFERENCE_USD_PER_MINUTE", _resolve_heygen_rate_usd_per_minute()),
        "heygen_avatar_iv_photo_usd_per_minute": _env_float("HEYGEN_AVATAR_IV_PHOTO_USD_PER_MINUTE", 3.0),
        "heygen_avatar_iv_digital_twin_usd_per_minute": _env_float("HEYGEN_AVATAR_IV_DIGITAL_TWIN_USD_PER_MINUTE", 4.0),
        "heygen_avatar_iii_usd_per_minute": _env_float("HEYGEN_AVATAR_III_USD_PER_MINUTE", 1.0),
        "summary": "\uc0c1\uc6a9 API\ub294 \ud56d\uc0c1 \uc720\ub8cc, \uc624\ud508\uc18c\uc2a4 \ub85c\uceec \ubaa8\ub4c8\uc740 5\ucd08 \ubbf8\ub9cc \ubb34\ub8cc \uccb4\ud5d8 \ud6c4 API \uae30\uc900 \ub2e8\uac00\ub85c \uacfc\uae08\ud55c\ub2e4.",
    }

