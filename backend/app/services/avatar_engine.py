from __future__ import annotations

import json
import mimetypes
import os
import shutil
import subprocess
import time
import urllib.error
import urllib.request
from pathlib import Path

DIFFUSION_3DGS_PROVIDERS = {"diffusion_3dgs", "spatial_3dgs", "gaussian_splatting", "3dgs"}
HEYGEN_PROVIDERS = {"heygen", "heygen_avatar", "heygen_avatar_iv", "avatar_iv"}


def _normalize_provider(provider: str) -> str:
    normalized = provider.strip().lower().replace("-", "_")
    if normalized in {"diffusion3dgs", "diffusion_gaussian_splatting"}:
        return "diffusion_3dgs"
    if normalized in {"heygenavatar", "heygeniv", "avatariv"}:
        return "heygen_avatar_iv"
    return normalized


def get_avatar_engine_provider() -> str:
    return _normalize_provider(os.getenv("AVATAR_ENGINE_PROVIDER", "local"))


def _newest_mp4(output_dir: str) -> str | None:
    path = Path(output_dir)
    if not path.exists():
        return None

    mp4_files = sorted(path.rglob("*.mp4"), key=lambda item: item.stat().st_mtime, reverse=True)
    return str(mp4_files[0]) if mp4_files else None


def _copy_engine_video(source_path: str, target_dir: str, filename: str) -> str:
    os.makedirs(target_dir, exist_ok=True)
    target_path = os.path.join(target_dir, filename)
    shutil.copyfile(source_path, target_path)
    return target_path


def _copy_engine_artifact(source_path: str, target_dir: str, filename: str) -> str:
    os.makedirs(target_dir, exist_ok=True)
    target_path = os.path.join(target_dir, filename)
    if os.path.abspath(source_path) != os.path.abspath(target_path):
        shutil.copyfile(source_path, target_path)
    return target_path


def _collect_3dgs_artifacts(output_dir: str) -> list[str]:
    path = Path(output_dir)
    if not path.exists():
        return []

    suffixes = {".ply", ".splat", ".ksplat", ".glb", ".gltf", ".json"}
    artifacts = [
        item
        for item in path.rglob("*")
        if item.is_file() and item.suffix.lower() in suffixes and "request" not in item.name.lower()
    ]
    return [str(item) for item in sorted(artifacts, key=lambda item: item.stat().st_mtime, reverse=True)[:12]]


def _resolve_binary(binary_name: str, env_name: str) -> str | None:
    configured = os.getenv(env_name, "").strip()
    if configured and os.path.exists(configured):
        return configured
    found = shutil.which(configured or binary_name)
    return found


def _json_request(url: str, api_key: str, payload: dict, timeout_seconds: int) -> dict:
    request = urllib.request.Request(
        url,
        data=json.dumps(payload, ensure_ascii=False).encode("utf-8"),
        headers={
            "Content-Type": "application/json",
            "X-API-KEY": api_key,
        },
        method="POST",
    )
    with urllib.request.urlopen(request, timeout=timeout_seconds) as response:
        return json.loads(response.read().decode("utf-8"))


def _get_json(url: str, api_key: str, timeout_seconds: int) -> dict:
    request = urllib.request.Request(
        url,
        headers={"X-API-KEY": api_key},
        method="GET",
    )
    with urllib.request.urlopen(request, timeout=timeout_seconds) as response:
        return json.loads(response.read().decode("utf-8"))


def _extract_nested(data: dict, keys: list[str]) -> str | None:
    candidates = [data, data.get("data") if isinstance(data.get("data"), dict) else {}, data.get("result") if isinstance(data.get("result"), dict) else {}]
    for candidate in candidates:
        for key in keys:
            value = candidate.get(key)
            if isinstance(value, str) and value:
                return value
    return None


def _upload_heygen_asset(path: str, api_key: str, timeout_seconds: int) -> dict:
    upload_url = os.getenv("HEYGEN_UPLOAD_URL", "https://upload.heygen.com/v1/asset").strip()
    content_type = mimetypes.guess_type(path)[0] or "application/octet-stream"
    if path.lower().endswith(".wav"):
        # HeyGen documents audio/mpeg in the asset API. Let deployments override when WAV is supported.
        content_type = os.getenv("HEYGEN_WAV_CONTENT_TYPE", content_type).strip() or content_type
    with open(path, "rb") as asset_file:
        request = urllib.request.Request(
            upload_url,
            data=asset_file.read(),
            headers={
                "Content-Type": content_type,
                "X-API-KEY": api_key,
            },
            method="POST",
        )
    with urllib.request.urlopen(request, timeout=timeout_seconds) as response:
        body = json.loads(response.read().decode("utf-8"))
    asset_id = _extract_nested(body, ["id", "asset_id", "image_asset_id", "audio_asset_id"])
    if not asset_id:
        raise RuntimeError(f"HeyGen asset upload did not return an asset id: {body}")
    return {"asset_id": asset_id, "content_type": content_type, "response": body}


def _download_url(url: str, target_path: str, timeout_seconds: int) -> None:
    request = urllib.request.Request(url, method="GET")
    with urllib.request.urlopen(request, timeout=timeout_seconds) as response:
        with open(target_path, "wb") as output_file:
            shutil.copyfileobj(response, output_file)


def _run_heygen_avatar(
    source_image: str,
    driven_audio: str,
    output_dir: str,
    timeout_seconds: int,
    room_title: str,
    metadata: dict | None = None,
) -> dict:
    api_key = os.getenv("HEYGEN_API_KEY", "").strip()
    if not api_key:
        return {
            "status": "not_configured",
            "provider": "heygen_avatar_iv",
            "error": "HEYGEN_API_KEY is not configured.",
            "action_required": "Set HEYGEN_API_KEY in backend/.env and ensure the account has Avatar IV/API access.",
        }
    if not os.path.exists(source_image):
        return {"status": "needs_photo_and_audio", "provider": "heygen_avatar_iv", "error": f"source image not found: {source_image}"}
    if not os.path.exists(driven_audio):
        return {"status": "needs_photo_and_audio", "provider": "heygen_avatar_iv", "error": f"driven audio not found: {driven_audio}"}

    os.makedirs(output_dir, exist_ok=True)
    try:
        image_asset = _upload_heygen_asset(source_image, api_key, timeout_seconds)
        audio_asset = _upload_heygen_asset(driven_audio, api_key, timeout_seconds)
    except (OSError, urllib.error.URLError, TimeoutError, json.JSONDecodeError, RuntimeError) as error:
        return {
            "status": "provider_error",
            "provider": "heygen_avatar_iv",
            "error": f"HeyGen asset upload failed: {error}",
        }

    create_url = os.getenv("HEYGEN_CREATE_VIDEO_URL", "https://api.heygen.com/v2/videos").strip()
    dimension = {
        "width": int(os.getenv("HEYGEN_VIDEO_WIDTH", "1280")),
        "height": int(os.getenv("HEYGEN_VIDEO_HEIGHT", "720")),
    }
    request_payload = {
        "title": f"{room_title} memorial avatar",
        "image_asset_id": image_asset["asset_id"],
        "audio_asset_id": audio_asset["asset_id"],
        "dimension": dimension,
    }
    # Keep the payload extensible for API-plan-specific options without hard-coding unsupported fields.
    avatar_engine = os.getenv("HEYGEN_AVATAR_ENGINE", "avatar_iv").strip()
    if avatar_engine:
        request_payload["avatar_engine"] = avatar_engine
    background = os.getenv("HEYGEN_BACKGROUND_COLOR", "").strip()
    if background:
        request_payload["background"] = {"type": "color", "value": background}

    try:
        create_response = _json_request(create_url, api_key, request_payload, timeout_seconds)
    except (OSError, urllib.error.URLError, TimeoutError, json.JSONDecodeError) as error:
        return {
            "status": "provider_error",
            "provider": "heygen_avatar_iv",
            "error": f"HeyGen video creation failed: {error}",
            "request_payload": {key: value for key, value in request_payload.items() if key not in {"image_asset_id", "audio_asset_id"}},
        }

    video_id = _extract_nested(create_response, ["video_id", "id"])
    if not video_id:
        return {
            "status": "provider_error",
            "provider": "heygen_avatar_iv",
            "error": f"HeyGen create video response did not include video_id: {create_response}",
        }

    status_template = os.getenv("HEYGEN_VIDEO_STATUS_URL", "https://api.heygen.com/v2/videos/{video_id}").strip()
    poll_interval = float(os.getenv("HEYGEN_POLL_INTERVAL_SECONDS", "8"))
    deadline = time.monotonic() + timeout_seconds
    status_response: dict = {}
    while time.monotonic() < deadline:
        try:
            status_response = _get_json(status_template.format(video_id=video_id), api_key, timeout_seconds)
        except (OSError, urllib.error.URLError, TimeoutError, json.JSONDecodeError) as error:
            return {
                "status": "provider_error",
                "provider": "heygen_avatar_iv",
                "error": f"HeyGen status polling failed: {error}",
                "video_id": video_id,
            }

        status_value = (_extract_nested(status_response, ["status", "state"]) or "").lower()
        video_url = _extract_nested(status_response, ["video_url", "download_url", "url"])
        if status_value == "completed" and video_url:
            output_path = os.path.join(output_dir, f"heygen_avatar_iv_{video_id}.mp4")
            try:
                _download_url(video_url, output_path, timeout_seconds)
            except (OSError, urllib.error.URLError, TimeoutError) as error:
                return {
                    "status": "provider_error",
                    "provider": "heygen_avatar_iv",
                    "error": f"HeyGen video download failed: {error}",
                    "video_id": video_id,
                    "video_url": video_url,
                }
            return {
                "status": "completed",
                "provider": "heygen_avatar_iv",
                "engine_output_path": output_path,
                "engine_options": {
                    "quality_tier": "commercial_avatar_api",
                    "avatar_engine": avatar_engine,
                    "dimension": dimension,
                    "source": "heygen_api",
                    "motion_scope": "avatar_iv_or_account_default",
                },
                "external_video_id": video_id,
                "external_video_url": video_url,
                "asset_ids": {
                    "image_asset_id": image_asset["asset_id"],
                    "audio_asset_id": audio_asset["asset_id"],
                },
                "pipeline_summary": {
                    "mode": "commercial_avatar_api",
                    "provider": "heygen_avatar_iv",
                    "metadata": metadata or {},
                },
            }
        if status_value == "failed":
            return {
                "status": "provider_error",
                "provider": "heygen_avatar_iv",
                "error": f"HeyGen video generation failed: {status_response}",
                "video_id": video_id,
            }
        time.sleep(poll_interval)

    return {
        "status": "provider_timeout",
        "provider": "heygen_avatar_iv",
        "error": f"HeyGen video generation did not complete within {timeout_seconds} seconds.",
        "video_id": video_id,
        "last_status": status_response,
    }


def _run_sadtalker(
    source_image: str,
    driven_audio: str,
    output_dir: str,
    timeout_seconds: int,
) -> dict:
    sadtalker_dir = os.getenv("SADTALKER_DIR", "").strip()
    python_exe = os.getenv("SADTALKER_PYTHON", "python").strip() or "python"
    if not sadtalker_dir:
        return {"status": "not_configured", "provider": "sadtalker", "error": "SADTALKER_DIR is not configured."}

    inference_path = os.path.join(sadtalker_dir, "inference.py")
    if not os.path.exists(inference_path):
        return {"status": "not_configured", "provider": "sadtalker", "error": f"inference.py not found: {inference_path}"}
    if python_exe != "python" and not os.path.exists(python_exe):
        return {"status": "not_configured", "provider": "sadtalker", "error": f"SadTalker Python not found: {python_exe}"}
    if not os.path.exists(source_image):
        return {"status": "needs_photo_and_audio", "provider": "sadtalker", "error": f"source image not found: {source_image}"}
    if not os.path.exists(driven_audio):
        return {"status": "needs_photo_and_audio", "provider": "sadtalker", "error": f"driven audio not found: {driven_audio}"}
    ffmpeg_binary = _resolve_binary("ffmpeg", "FFMPEG_BINARY")
    if not ffmpeg_binary:
        return {
            "status": "missing_dependency",
            "provider": "sadtalker",
            "error": "ffmpeg executable not found.",
            "action_required": "Install ffmpeg or set FFMPEG_BINARY in backend/.env.",
        }

    os.makedirs(output_dir, exist_ok=True)
    preprocess = os.getenv("SADTALKER_PREPROCESS", "extfull").strip() or "extfull"
    expression_scale = os.getenv("SADTALKER_EXPRESSION_SCALE", "0.85").strip() or "0.85"
    size = os.getenv("SADTALKER_SIZE", "512").strip() or "512"
    enhancer = os.getenv("SADTALKER_ENHANCER", "gfpgan").strip()
    pose_style = os.getenv("SADTALKER_POSE_STYLE", "0").strip() or "0"
    batch_size = os.getenv("SADTALKER_BATCH_SIZE", "1").strip() or "1"
    use_still = os.getenv("SADTALKER_STILL", "true").strip().lower() not in {"0", "false", "no"}
    use_cpu = os.getenv("SADTALKER_CPU", "false").strip().lower() in {"1", "true", "yes"}

    command = [
        python_exe,
        inference_path,
        "--driven_audio",
        driven_audio,
        "--source_image",
        source_image,
        "--result_dir",
        output_dir,
        "--preprocess",
        preprocess,
        "--size",
        size,
        "--expression_scale",
        expression_scale,
        "--pose_style",
        pose_style,
        "--batch_size",
        batch_size,
    ]
    if use_still:
        command.append("--still")
    if enhancer:
        command.extend(["--enhancer", enhancer])
    if use_cpu:
        command.append("--cpu")

    env = os.environ.copy()
    ffmpeg_dir = os.path.dirname(ffmpeg_binary)
    env["PATH"] = f"{ffmpeg_dir}{os.pathsep}{env.get('PATH', '')}"
    env["FFMPEG_BINARY"] = ffmpeg_binary
    env["IMAGEIO_FFMPEG_EXE"] = ffmpeg_binary

    try:
        completed = subprocess.run(
            command,
            cwd=sadtalker_dir,
            capture_output=True,
            text=True,
            encoding="utf-8",
            errors="replace",
            timeout=timeout_seconds,
            check=False,
            env=env,
        )
    except subprocess.TimeoutExpired as error:
        return {
            "status": "provider_timeout",
            "provider": "sadtalker",
            "error": f"SadTalker generation timed out after {timeout_seconds} seconds.",
            "command": " ".join(command[:2]),
        }
    except OSError as error:
        return {
            "status": "missing_dependency",
            "provider": "sadtalker",
            "error": str(error),
            "action_required": "Check SADTALKER_PYTHON, SADTALKER_DIR, and FFMPEG_BINARY.",
        }
    if completed.returncode != 0:
        return {
            "status": "provider_error",
            "provider": "sadtalker",
            "error": completed.stderr[-2000:] or completed.stdout[-2000:],
        }

    video_path = _newest_mp4(output_dir)
    if not video_path:
        return {"status": "provider_error", "provider": "sadtalker", "error": "SadTalker completed but no MP4 was found."}

    return {
        "status": "completed",
        "provider": "sadtalker",
        "engine_output_path": video_path,
        "engine_options": {
            "preprocess": preprocess,
            "expression_scale": expression_scale,
            "size": size,
            "enhancer": enhancer,
            "pose_style": pose_style,
            "still": use_still,
            "cpu": use_cpu,
        },
    }


def _run_diffusion_3dgs(
    source_image: str,
    driven_audio: str,
    output_dir: str,
    timeout_seconds: int,
    room_title: str,
    source_images: list[str] | None = None,
    metadata: dict | None = None,
) -> dict:
    engine_dir = os.getenv("DIFFUSION_3DGS_DIR", "").strip()
    python_exe = os.getenv("DIFFUSION_3DGS_PYTHON", "python").strip() or "python"
    script_name = os.getenv("DIFFUSION_3DGS_SCRIPT", "run_pipeline.py").strip() or "run_pipeline.py"
    script_path = script_name if os.path.isabs(script_name) else os.path.join(engine_dir, script_name)

    body_motion = os.getenv("DIFFUSION_3DGS_BODY_MOTION", "true").strip().lower() not in {"0", "false", "no"}
    camera_path = os.getenv("DIFFUSION_3DGS_CAMERA_PATH", "gentle_orbit").strip() or "gentle_orbit"
    spatial_consistency = os.getenv("DIFFUSION_3DGS_SPATIAL_CONSISTENCY", "depth_pose_temporal").strip() or "depth_pose_temporal"
    diffusion_steps = os.getenv("DIFFUSION_3DGS_STEPS", "28").strip() or "28"
    guidance_scale = os.getenv("DIFFUSION_3DGS_GUIDANCE_SCALE", "4.5").strip() or "4.5"
    identity_lock = os.getenv("DIFFUSION_3DGS_IDENTITY_LOCK", "high").strip() or "high"
    renderer = "3d_gaussian_splatting"
    engine_options = {
        "motion_scope": "full_body" if body_motion else "upper_body",
        "body_motion": body_motion,
        "camera_path": camera_path,
        "spatial_consistency": spatial_consistency,
        "renderer": renderer,
        "diffusion_steps": diffusion_steps,
        "guidance_scale": guidance_scale,
        "identity_lock": identity_lock,
    }

    if not engine_dir:
        return {
            "status": "not_configured",
            "provider": "diffusion_3dgs",
            "error": "DIFFUSION_3DGS_DIR is not configured.",
            "action_required": "Install a diffusion + 3DGS avatar engine and set DIFFUSION_3DGS_DIR in backend/.env.",
            "engine_options": engine_options,
        }
    if not os.path.exists(script_path):
        return {
            "status": "not_configured",
            "provider": "diffusion_3dgs",
            "error": f"3DGS pipeline script not found: {script_path}",
            "action_required": "Set DIFFUSION_3DGS_SCRIPT to the local pipeline entrypoint.",
            "engine_options": engine_options,
        }
    if not os.path.exists(python_exe) and not shutil.which(python_exe):
        return {
            "status": "not_configured",
            "provider": "diffusion_3dgs",
            "error": f"Diffusion/3DGS Python not found: {python_exe}",
            "action_required": "Set DIFFUSION_3DGS_PYTHON to the engine virtualenv Python.",
            "engine_options": engine_options,
        }
    if not os.path.exists(source_image):
        return {"status": "needs_photo_and_audio", "provider": "diffusion_3dgs", "error": f"source image not found: {source_image}"}
    if not os.path.exists(driven_audio):
        return {"status": "needs_photo_and_audio", "provider": "diffusion_3dgs", "error": f"driven audio not found: {driven_audio}"}

    os.makedirs(output_dir, exist_ok=True)
    reference_images = []
    for image_path in [source_image, *(source_images or [])]:
        if image_path and os.path.exists(image_path) and image_path not in reference_images:
            reference_images.append(image_path)

    request_manifest = {
        "provider": "diffusion_3dgs",
        "room_title": room_title,
        "goal": "Generate a spatially consistent full-body memorial avatar video, not a mouth-only talking head.",
        "source_image": source_image,
        "reference_images": reference_images,
        "driven_audio": driven_audio,
        "metadata": metadata or {},
        "options": engine_options,
        "expected_outputs": {
            "video": "mp4",
            "scene": ["ply", "splat", "ksplat", "glb", "gltf"],
            "contract": "The newest MP4 under output_dir is treated as the final avatar video.",
        },
    }
    manifest_path = os.path.join(output_dir, "diffusion_3dgs_request.json")
    with open(manifest_path, "w", encoding="utf-8") as manifest_file:
        json.dump(request_manifest, manifest_file, ensure_ascii=False, indent=2)

    command = [
        python_exe,
        script_path,
        "--manifest",
        manifest_path,
        "--source-image",
        source_image,
        "--driven-audio",
        driven_audio,
        "--output-dir",
        output_dir,
        "--renderer",
        renderer,
        "--spatial-consistency",
        spatial_consistency,
        "--camera-path",
        camera_path,
        "--diffusion-steps",
        diffusion_steps,
        "--guidance-scale",
        guidance_scale,
        "--identity-lock",
        identity_lock,
    ]
    if body_motion:
        command.append("--full-body-motion")
    for image_path in reference_images:
        command.extend(["--reference-image", image_path])

    try:
        completed = subprocess.run(
            command,
            cwd=engine_dir,
            capture_output=True,
            text=True,
            encoding="utf-8",
            errors="replace",
            timeout=timeout_seconds,
            check=False,
        )
    except subprocess.TimeoutExpired:
        return {
            "status": "provider_timeout",
            "provider": "diffusion_3dgs",
            "error": f"Diffusion/3DGS generation timed out after {timeout_seconds} seconds.",
            "engine_options": engine_options,
        }
    except OSError as error:
        return {
            "status": "missing_dependency",
            "provider": "diffusion_3dgs",
            "error": str(error),
            "action_required": "Check DIFFUSION_3DGS_DIR, DIFFUSION_3DGS_PYTHON, and DIFFUSION_3DGS_SCRIPT.",
            "engine_options": engine_options,
        }

    if completed.returncode != 0:
        return {
            "status": "provider_error",
            "provider": "diffusion_3dgs",
            "error": completed.stderr[-2000:] or completed.stdout[-2000:],
            "engine_options": engine_options,
        }

    video_path = _newest_mp4(output_dir)
    if not video_path:
        return {
            "status": "provider_error",
            "provider": "diffusion_3dgs",
            "error": "Diffusion/3DGS pipeline completed but no MP4 was found.",
            "engine_options": engine_options,
            "artifact_paths": _collect_3dgs_artifacts(output_dir),
        }

    pipeline_summary = {}
    summary_path = os.path.join(output_dir, "avatar_pipeline_summary.json")
    if os.path.exists(summary_path):
        try:
            with open(summary_path, "r", encoding="utf-8") as summary_file:
                pipeline_summary = json.load(summary_file)
        except (OSError, json.JSONDecodeError):
            pipeline_summary = {}
    if pipeline_summary.get("mode"):
        engine_options["mode"] = pipeline_summary["mode"]
    if pipeline_summary.get("model_status"):
        engine_options["model_status"] = pipeline_summary["model_status"]

    return {
        "status": "completed",
        "provider": "diffusion_3dgs",
        "engine_output_path": video_path,
        "engine_options": engine_options,
        "artifact_paths": _collect_3dgs_artifacts(output_dir),
        "request_manifest_path": manifest_path,
        "pipeline_summary": pipeline_summary,
    }


def generate_with_avatar_engine(
    source_image: str | None,
    driven_audio: str | None,
    target_dir: str,
    public_url_prefix: str,
    room_title: str,
    source_images: list[str] | None = None,
    metadata: dict | None = None,
) -> dict | None:
    provider = get_avatar_engine_provider()
    if provider in {"", "local", "none"}:
        return None

    if not source_image or not driven_audio:
        return {
            "status": "needs_photo_and_audio",
            "provider": provider,
            "error": "딥러닝 아바타 엔진은 사진 1장과 음성 파일이 모두 필요합니다.",
        }

    timeout_seconds = int(os.getenv("AVATAR_ENGINE_TIMEOUT_SECONDS", "600"))
    output_dir = os.path.join(target_dir, f"engine_{provider}")

    if provider == "sadtalker":
        result = _run_sadtalker(source_image, driven_audio, output_dir, timeout_seconds)
    elif provider in HEYGEN_PROVIDERS:
        result = _run_heygen_avatar(
            source_image=source_image,
            driven_audio=driven_audio,
            output_dir=output_dir,
            timeout_seconds=timeout_seconds,
            room_title=room_title,
            metadata=metadata,
        )
    elif provider in DIFFUSION_3DGS_PROVIDERS:
        result = _run_diffusion_3dgs(
            source_image=source_image,
            driven_audio=driven_audio,
            output_dir=output_dir,
            timeout_seconds=timeout_seconds,
            room_title=room_title,
            source_images=source_images,
            metadata=metadata,
        )
    else:
        return {
            "status": "not_configured",
            "provider": provider,
            "error": f"Unsupported avatar engine provider: {provider}",
        }

    if result.get("status") != "completed":
        return result

    filename = f"avatar_engine_{provider}_{Path(result['engine_output_path']).name}"
    copied_path = _copy_engine_video(result["engine_output_path"], target_dir, filename)
    artifacts = []
    for artifact_path in result.get("artifact_paths", []):
        artifact_name = f"avatar_engine_{provider}_{Path(artifact_path).name}"
        copied_artifact = _copy_engine_artifact(artifact_path, target_dir, artifact_name)
        artifacts.append(
            {
                "filename": os.path.basename(copied_artifact),
                "url": f"{public_url_prefix}/{os.path.basename(copied_artifact)}",
                "type": Path(copied_artifact).suffix.lstrip(".") or "artifact",
            }
        )

    pipeline_summary = result.get("pipeline_summary") or {}
    if provider in HEYGEN_PROVIDERS:
        note = f"{provider} 상용 아바타 API로 생성한 {room_title} 고품질 추모 아바타 영상입니다."
    elif provider in DIFFUSION_3DGS_PROVIDERS and pipeline_summary.get("mode") == "local_motion_preview":
        note = (
            f"{provider} 로컬 모션 프리뷰로 생성한 {room_title} 추모 아바타 테스트 영상입니다. "
            "실제 디퓨전/3DGS 학습 모델이 아니라 상체 호흡감과 카메라 움직임을 검증하는 임시 러너입니다."
        )
    elif provider in DIFFUSION_3DGS_PROVIDERS:
        note = f"{provider} 엔진으로 디퓨전 공간 일관성과 3D Gaussian Splatting을 적용한 {room_title} 전신 추모 아바타 영상입니다."
    else:
        note = f"{provider} 딥러닝 엔진으로 생성한 {room_title} 추모 아바타 영상입니다."

    return {
        "status": "completed",
        "provider": provider,
        "video_url": f"{public_url_prefix}/{os.path.basename(copied_path)}",
        "engine_output_path": result["engine_output_path"],
        "engine_options": result.get("engine_options"),
        "artifacts": artifacts,
        "pipeline_summary": pipeline_summary,
        "request_manifest_path": result.get("request_manifest_path"),
        "note": note,
    }
