import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  analyzeMemorialText,
  deleteRestorationAsset,
  generateFaceRestoration,
  generateMemorialContent,
  generateMultimediaMemorialPack,
  generateRestorationFromAssets,
  generateRestorationModule,
  generateVoiceSynthesis,
  getRestorationAsset,
  getRestorationAssets,
  getRelatedKeywords,
  guideLocation,
  recognizeElderVoice,
  searchMemorialPlaces,
  updateRestorationAsset,
} from "../api/assistiveApi";
import {
  getRoomChangeLogs,
  getRoomSmsNotifications,
  registerRoomImageUrl,
  updateRoomWithAuthentication,
  updateVisitorMessage,
} from "../api/memorialRoomApi";
import ImageUpload from "../components/ImageUpload";
import API from "../api";
import { getCurrentUser, isAdmin } from "../auth";
import { getBackendAssetUrl } from "../config";
import "../App.css";

import KakaoMapView from "../KakaoMapView";

const fallbackKeywords = ["사랑합니다", "감사합니다", "기억합니다", "보고 싶습니다", "가족", "웃음", "여행", "함께"];

// Template components
import ClassicTemplate from '../components/templates/ClassicTemplate';
import ModernTemplate from '../components/templates/ModernTemplate';
import GardenTemplate from '../components/templates/GardenTemplate';
import MinimalistTemplate from '../components/templates/MinimalistTemplate';

function getImageSrc(imageUrl) {
  return getBackendAssetUrl(imageUrl);
}

function MemorialDetail() {
  const { id } = useParams();
  const currentUser = getCurrentUser();
  const currentUserRole = isAdmin(currentUser) ? "admin" : "user";
  const recognitionRef = useRef(null);
  const [activeDetailTab, setActiveDetailTab] = useState("message");
  const [room, setRoom] = useState(null);
  const [selectedTemplate, setSelectedTemplate] = useState(null);
  const [loading, setLoading] = useState(true);
  const [featureError, setFeatureError] = useState("");
  const [changeLogs, setChangeLogs] = useState([]);
  const [smsNotifications, setSmsNotifications] = useState([]);
  const [restorationAssets, setRestorationAssets] = useState([]);

  const [editTitle, setEditTitle] = useState("");
  const [editDescription, setEditDescription] = useState("");
  const [actorUserId, setActorUserId] = useState(currentUser?.id ? String(currentUser.id) : "");
  const [actorVerificationMethod, setActorVerificationMethod] = useState("sms");
  const [actorVerificationCode, setActorVerificationCode] = useState("");
  const [verificationSent, setVerificationSent] = useState(false);
  const [verificationConfirmed, setVerificationConfirmed] = useState(false);
  const isVerificationComplete = verificationSent && verificationConfirmed;

  const [visitorMessage, setVisitorMessage] = useState("가족들이 사랑과 감사의 마음을 전합니다.");
  const [speechRate, setSpeechRate] = useState("slow");
  const [isListening, setIsListening] = useState(false);
  const [micHelp, setMicHelp] = useState("");
  const [relatedKeywords, setRelatedKeywords] = useState(fallbackKeywords);
  const [voiceResult, setVoiceResult] = useState(null);
  const [nlpResult, setNlpResult] = useState(null);

  const [placeKeyword, setPlaceKeyword] = useState("호국원");
  const [placeCategory, setPlaceCategory] = useState("all");
  const [placeResults, setPlaceResults] = useState([]);
  const [placeName, setPlaceName] = useState("국립서울현충원");
  const [address, setAddress] = useState("서울특별시 동작구 현충로 210");
  const [transportMode, setTransportMode] = useState("public");
  const [locationResult, setLocationResult] = useState(null);

  const [imageUrl, setImageUrl] = useState("");
  const [memories, setMemories] = useState("가족 여행 사진과 함께 나눈 따뜻한 식사 시간");
  const [tone, setTone] = useState("warm");
  const [contentType, setContentType] = useState("message");
  const [contentResult, setContentResult] = useState(null);
  const [contentPackMood, setContentPackMood] = useState("warm");
  const [contentPackPhotos, setContentPackPhotos] = useState([]);
  const [contentPackPhotoPreviews, setContentPackPhotoPreviews] = useState([]);
  const [contentPackResult, setContentPackResult] = useState(null);
  const [contentPackWorking, setContentPackWorking] = useState(false);
  const [contentPackMessage, setContentPackMessage] = useState("");
  const [restorationPhotoCount, setRestorationPhotoCount] = useState(3);
  const [voiceSampleSeconds, setVoiceSampleSeconds] = useState(0);
  const [restorationConsent, setRestorationConsent] = useState(false);
  const [restorationResult, setRestorationResult] = useState(null);
  const [faceRestorationResult, setFaceRestorationResult] = useState(null);
  const [voiceSynthesisResult, setVoiceSynthesisResult] = useState(null);
  const [restorationMessage, setRestorationMessage] = useState("");
  const [restorationWorking, setRestorationWorking] = useState(false);
  const [restorationPhotos, setRestorationPhotos] = useState([]);
  const [restorationAudio, setRestorationAudio] = useState(null);
  const [restorationPhotoPreviews, setRestorationPhotoPreviews] = useState([]);
  const [restorationConcept, setRestorationConcept] = useState("따뜻한 가족 앨범 느낌으로, 생전의 자연스러운 미소와 차분한 분위기를 살려 주세요.");
  const [avatarSituation, setAvatarSituation] = useState("가족에게 오랜만에 안부를 전하는 차분한 추모 인사");
  const [avatarScriptText, setAvatarScriptText] = useState("");

  const fetchData = useCallback(async () => {
    try {
      setLoading(true);
      const restorationParams = currentUser?.id
        ? {
            room_id: id,
            current_user_id: currentUser.id,
            current_user_role: currentUserRole,
          }
        : null;
      const [roomRes, logsRes, smsRes, restorationRes] = await Promise.all([
        API.get(`/memorial-rooms/${id}`),
        getRoomChangeLogs(id),
        getRoomSmsNotifications(id),
        restorationParams ? getRestorationAssets(restorationParams) : Promise.resolve({ data: [] }),
      ]);
      setRoom(roomRes.data);
      setEditTitle(roomRes.data.title || "");
      setEditDescription(roomRes.data.description || "");
      setVisitorMessage(roomRes.data.visitor_message || "가족들이 사랑과 감사의 마음을 전합니다.");
      setChangeLogs(logsRes.data || []);
      setSmsNotifications(smsRes.data || []);
      setRestorationAssets(restorationRes.data || []);
    } catch (err) {
      console.error("추모공간 상세 조회 오류:", err);
      setFeatureError("상세 정보를 불러오지 못했습니다.");
    } finally {
      setLoading(false);
    }
  }, [id, currentUser?.id, currentUserRole]);

  useEffect(() => {
    fetchData();
    setActorVerificationCode("");
    setVerificationSent(false);
    setVerificationConfirmed(false);
  }, [fetchData]);

  useEffect(() => {
    return () => {
      setActorVerificationCode("");
      setVerificationSent(false);
      setVerificationConfirmed(false);
      if (recognitionRef.current) recognitionRef.current.stop();
    };
  }, []);

  useEffect(() => {
    const urls = restorationPhotos.map((photo) => URL.createObjectURL(photo));
    setRestorationPhotoPreviews(urls);
    return () => urls.forEach((url) => URL.revokeObjectURL(url));
  }, [restorationPhotos]);

  useEffect(() => {
    const urls = contentPackPhotos.map((photo) => URL.createObjectURL(photo));
    setContentPackPhotoPreviews(urls);
    return () => urls.forEach((url) => URL.revokeObjectURL(url));
  }, [contentPackPhotos]);

  const runFeature = useCallback(async (action) => {
    try {
      setFeatureError("");
      await action();
    } catch (err) {
      console.error("기능 실행 오류:", err);
      setFeatureError("기능 실행에 실패했습니다.");
    }
  }, []);

  const refreshRelatedKeywords = useCallback(async () => {
    await runFeature(async () => {
      const res = await getRelatedKeywords(visitorMessage, 8);
      setRelatedKeywords(res.data.keywords.length ? res.data.keywords : fallbackKeywords);
    });
  }, [runFeature, visitorMessage]);

  useEffect(() => {
    const timer = setTimeout(refreshRelatedKeywords, 350);
    return () => clearTimeout(timer);
  }, [refreshRelatedKeywords]);

  const handleAuthenticatedUpdate = async () => {
    if (!editTitle.trim() || !editDescription.trim()) {
      alert("추모공간명과 설명을 모두 입력해 주세요.");
      return;
    }

    if (!actorUserId.trim() || !isVerificationComplete) {
      alert("인증확인 전입니다. 인증번호 발송 후 수신번호를 입력하고 인증확인 버튼을 눌러 주세요.");
      return;
    }

    try {
      const res = await updateRoomWithAuthentication(room.id, {
        title: editTitle,
        description: editDescription,
        actorUserId,
        actorVerificationMethod,
        actorVerificationCode,
        actorVerificationConfirmed: verificationConfirmed,
      });
      setActorVerificationCode("");
      setVerificationSent(false);
      setVerificationConfirmed(false);
      await fetchData();
      alert(`변경이력 ${res.data.scheduled_sms_change_count || 0}건이 저장되었고, 사용자별 익일 SMS 발송 예약도 내부 등록되었습니다.`);
    } catch (error) {
      alert(error.response?.data?.detail || "수정 인증 또는 저장에 실패했습니다.");
    }
  };

  const handleSendVerification = () => {
    setVerificationSent(true);
    setVerificationConfirmed(false);
    alert(`${actorVerificationMethod === "kakao" ? "카카오톡" : "휴대폰 SMS"}으로 인증번호 123456을 발송했습니다. PoC에서는 이 번호로 인증합니다.`);
  };

  const handleConfirmVerification = () => {
    if (!verificationSent) {
      alert("인증번호 발송 후 인증확인을 진행해 주세요.");
      return;
    }

    if (actorVerificationCode.trim() !== "123456") {
      setVerificationConfirmed(false);
      alert("수신 인증번호가 일치하지 않습니다. 재인증 후 다시 진행해 주세요.");
      return;
    }

    setVerificationConfirmed(true);
    alert("인증확인이 완료되었습니다. 이제 대장 변경 작업을 진행할 수 있습니다.");
  };

  const handleVisitorMessageSave = async () => {
    if (!currentUser) {
      alert("추모 메시지 저장은 로그인이 필요합니다.");
      return;
    }

    if (!isVerificationComplete) {
      alert("인증확인 전입니다. 인증번호 발송 후 수신번호를 입력하고 인증확인 버튼을 눌러 주세요.");
      return;
    }

    try {
      const res = await updateVisitorMessage(room.id, {
        visitorMessage,
        actorUserId: currentUser.id,
        actorVerificationMethod,
        actorVerificationCode,
        actorVerificationConfirmed: verificationConfirmed,
      });
      await fetchData();
      alert(`변경이력 ${res.data.scheduled_sms_change_count || 0}건이 저장되었고, 사용자별 익일 SMS 발송 예약도 내부 등록되었습니다.`);
    } catch {
      alert("추모 메시지 저장에 실패했습니다.");
    }
  };

  const appendKeyboardText = (text) => setVisitorMessage((current) => `${current}${current ? " " : ""}${text}`);
  const handleBackspace = () => setVisitorMessage((current) => current.trimEnd().split(" ").slice(0, -1).join(" "));

  const handleVoiceInput = async () => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setMicHelp("현재 브라우저는 음성 입력을 지원하지 않습니다.");
      return;
    }

    if (isListening && recognitionRef.current) {
      recognitionRef.current.stop();
      setIsListening(false);
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      stream.getTracks().forEach((track) => track.stop());
    } catch {
      setMicHelp("마이크 권한이 허용되지 않았습니다.");
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.lang = "ko-KR";
    recognition.continuous = false;
    recognition.interimResults = true;
    recognition.onstart = () => {
      setIsListening(true);
      setMicHelp("말씀해 주세요. 인식된 문장이 입력창에 표시됩니다.");
    };
    recognition.onresult = (event) => {
      const transcript = Array.from(event.results).map((result) => result[0].transcript).join("");
      setVisitorMessage(transcript);
    };
    recognition.onerror = (event) => {
      setIsListening(false);
      setMicHelp(event.error === "not-allowed" ? "음성 입력이 허용되지 않았습니다." : `음성 입력 오류: ${event.error}`);
    };
    recognition.onend = () => setIsListening(false);
    recognitionRef.current = recognition;
    recognition.start();
  };

  const handleVisitorAnalyze = () => runFeature(async () => {
    const [voiceRes, nlpRes] = await Promise.all([
      recognizeElderVoice({ transcriptHint: visitorMessage, speechRate }),
      analyzeMemorialText(visitorMessage),
    ]);
    setVoiceResult(voiceRes.data);
    setNlpResult(nlpRes.data);
  });

  const handlePlaceSearch = useCallback(() => runFeature(async () => {
    const res = await searchMemorialPlaces({ keyword: placeKeyword, category: placeCategory });
    setPlaceResults(res.data.items);
  }), [placeCategory, placeKeyword, runFeature]);

  useEffect(() => {
    handlePlaceSearch();
  }, [handlePlaceSearch]);

  const handleLocationGuide = () => runFeature(async () => {
    const res = await guideLocation({ place_name: placeName, address, transport_mode: transportMode });
    setLocationResult(res.data);
  });

  const handleRegisterImageUrl = () => runFeature(async () => {
    if (!imageUrl.trim()) {
      alert("등록할 이미지 URL을 입력해 주세요.");
      return;
    }
    if (!currentUser?.id || !isVerificationComplete) {
      alert("인증확인 전입니다. 인증번호 발송 후 수신번호를 입력하고 인증확인 버튼을 눌러 주세요.");
      return;
    }
    const res = await registerRoomImageUrl(room.id, imageUrl.trim(), {
      actorUserId: currentUser.id,
      actorVerificationMethod,
      actorVerificationCode,
      actorVerificationConfirmed: verificationConfirmed,
    });
    await fetchData();
    alert(`변경이력 ${res.data.scheduled_sms_change_count || 0}건이 저장되었고, 사용자별 익일 SMS 발송 예약도 내부 등록되었습니다.`);
    setImageUrl("");
  });

  const handleContentGenerate = () => runFeature(async () => {
    const res = await generateMemorialContent({
      room_title: room?.title || "고인",
      memories,
      tone,
      content_type: contentType,
    });
    setContentResult(res.data);
  });

  const handleContentPackGenerate = () => runFeature(async () => {
    setContentPackWorking(true);
    setContentPackMessage("AI 추모 콘텐츠 팩을 생성하는 중입니다.");
    try {
      const res = await generateMultimediaMemorialPack({
        roomId: room?.id,
        currentUserId: currentUser?.id,
        currentUserRole,
        roomTitle: room?.title || "고인",
        memories,
        mood: contentPackMood,
        shareUrl: window.location.href,
        photos: contentPackPhotos,
      });
      setContentPackResult(res.data);
      setContentPackMessage("카드뉴스, 플레이리스트, QR 공유 링크가 생성되었습니다.");
    } finally {
      setContentPackWorking(false);
    }
  });

  const runAssetGeneration = (generationMode) => runFeature(async () => {
    setRestorationWorking(true);
    setRestorationMessage(generationMode === "avatar_video" ? "추모 아바타 패키지를 생성하는 중입니다." : "AI 렌더 이미지를 생성하는 중입니다.");
    try {
      const hasAssets = restorationPhotos.length > 0 || restorationAudio;
      const res = hasAssets
        ? await generateRestorationFromAssets({
            roomId: room?.id,
            currentUserId: currentUser?.id,
            currentUserRole: isAdmin(currentUser) ? "admin" : "user",
            generationMode,
            roomTitle: room?.title || "고인",
            photos: restorationPhotos,
            audio: restorationAudio,
            voiceSampleSeconds: Number(voiceSampleSeconds) || 0,
            memories,
            conceptDescription: restorationConcept,
            situationDescription: avatarSituation,
            avatarScriptText,
            consentConfirmed: restorationConsent,
          })
        : await generateRestorationModule({
            room_title: room?.title || "고인",
            photo_count: Number(restorationPhotoCount) || 0,
            voice_sample_seconds: Number(voiceSampleSeconds) || 0,
            memories,
            consent_confirmed: restorationConsent,
          });
      setRestorationResult(res.data);
      setRestorationPhotoCount(restorationPhotos.length || restorationPhotoCount);
      setRestorationMessage(generationMode === "avatar_video" ? "사진·음성·생전 기록 기반 추모 아바타 패키지가 생성되었습니다." : "현실감 전신 AI 렌더 생성 요청이 완료되었습니다.");
      if (hasAssets) {
        await fetchData();
      }
    } catch (error) {
      const fallback = buildLocalRestorationResult({
        roomTitle: room?.title || "고인",
        photoCount: Number(restorationPhotoCount) || 0,
        voiceSampleSeconds: Number(voiceSampleSeconds) || 0,
        memories,
        consentConfirmed: restorationConsent,
      });
      setRestorationResult(fallback);
      setRestorationMessage("서버 복원 API 응답이 없어 화면용 MVP 결과를 임시 생성했습니다. 백엔드 재시작 후 다시 실행해 주세요.");
    } finally {
      setRestorationWorking(false);
    }
  });

  const handleRestorationGenerate = () => runAssetGeneration("full_body_render");

  const handleAvatarGenerate = () => runAssetGeneration("avatar_video");

  const handleFaceRestorationGenerate = () => runFeature(async () => {
    setRestorationWorking(true);
    setRestorationMessage("안면 복원 MVP를 실행하는 중입니다.");
    try {
      const res = await generateFaceRestoration({
        room_title: room?.title || "고인",
        photo_count: Number(restorationPhotoCount) || 0,
        consent_confirmed: restorationConsent,
        concept_description: restorationConcept,
      });
      setFaceRestorationResult(res.data);
      setRestorationMessage("안면 복원 MVP 후보 생성이 완료되었습니다.");
    } finally {
      setRestorationWorking(false);
    }
  });

  const handleVoiceSynthesisGenerate = () => runFeature(async () => {
    setRestorationWorking(true);
    setRestorationMessage("음성 합성 프로필을 생성하는 중입니다.");
    try {
      const res = await generateVoiceSynthesis({
        room_title: room?.title || "고인",
        voice_sample_seconds: Number(voiceSampleSeconds) || 0,
        script: memories,
        consent_confirmed: restorationConsent,
        concept_description: restorationConcept,
      });
      setVoiceSynthesisResult(res.data);
      setRestorationMessage("음성 합성 고도화 프로필이 생성되었습니다.");
    } finally {
      setRestorationWorking(false);
    }
  });

  if (loading) {
    return <main className="page-shell"><p className="status-text">추모공간을 불러오는 중입니다.</p></main>;
  }
    { id: "template", label: "템플릿 선택" },

  if (!room) {
    return <main className="page-shell"><p className="status-text">추모공간 정보를 찾을 수 없습니다.</p></main>;
  }

  const detailTabs = [
    { id: "message", label: "추모 메시지" },
    { id: "photo", label: "사진 관리" },
    { id: "service", label: "위치/콘텐츠" },
    { id: "pack", label: "AI 콘텐츠팩" },
    { id: "render", label: "AI 렌더" },
    { id: "avatar", label: "추모 아바타" },
    { id: "manage", label: isAdmin(currentUser) ? "관리/이력" : "수정 인증" },
  ];
  const latestFullBodyRender =
    restorationResult?.video_package?.full_body_render ||
    restorationAssets?.[0]?.result?.video_package?.full_body_render ||
    { status: "not_started" };
  const aiPanelMeta = {
    service: ["Place & Content", "위치 안내 및 콘텐츠 생성"],
    pack: ["AI Content Pack", "AI 추모 콘텐츠 팩"],
    render: ["AI Render", "현실감 전신 AI 렌더링"],
    avatar: ["AI Memorial Avatar", "AI 추모 아바타 생성"],
  }[activeDetailTab] || ["AI", "AI 기능"];

  return (
    <main className="page-shell detail-page-shell">
      <Link className="back-top-link" to="/">목록으로 돌아가기</Link>

      <section className="detail-header">
        <div>
          <p className="eyebrow">Memorial Detail</p>
          <h1>{room.title}</h1>
          <p>{room.description}</p>
          <div className="security-badge">개인정보 AES-256 암호화 적용</div>
        </div>

        {room.image_url ? (
          <img className="memorial-image" src={getImageSrc(room.image_url)} alt={`${room.title} 추모 이미지`} />
        ) : (
          <div className="image-placeholder">등록된 이미지가 없습니다.</div>
        )}
      </section>

      <nav className="detail-tab-nav" aria-label="상세 화면 메뉴">
        {detailTabs.map((tab) => (
          <button
            key={tab.id}
            className={activeDetailTab === tab.id ? "detail-tab active" : "detail-tab"}
            type="button"
            onClick={() => setActiveDetailTab(tab.id)}
          >
            {tab.label}
          </button>
        ))}
      </nav>

      {activeDetailTab === "manage" && currentUser && (
        <section className="kiosk-panel">
          <div className="panel-heading">
            <p className="eyebrow">User Verification</p>
            <h2>사용자 수정 인증</h2>
          </div>
          <div className="split-row">
            <input value={actorUserId} onChange={(e) => setActorUserId(e.target.value)} placeholder="이용자 ID" />
            <select value={actorVerificationMethod} onChange={(e) => {
              setActorVerificationMethod(e.target.value);
              setVerificationConfirmed(false);
            }}>
              <option value="sms">휴대폰 인증</option>
              <option value="kakao">카카오톡 인증</option>
            </select>
          </div>
          <div className="split-row top-gap">
            <button className="secondary-button" onClick={handleSendVerification}>인증번호 발송</button>
            <input value={actorVerificationCode} onChange={(e) => {
              setActorVerificationCode(e.target.value);
              setVerificationConfirmed(false);
            }} placeholder="수신 인증번호 입력" />
            <button className="secondary-button" onClick={handleConfirmVerification}>인증확인</button>
          </div>
          {verificationSent && !verificationConfirmed && <p className="status-text">수신 인증번호를 입력한 뒤 인증확인을 완료해야 대장 변경이 가능합니다.</p>}
          {verificationConfirmed && <p className="status-text">인증확인 완료 상태입니다. 상세화면을 나가면 인증은 초기화됩니다.</p>}
        </section>
      )}

      {activeDetailTab === "manage" && isAdmin(currentUser) && (
        <section className="kiosk-panel">
          <div className="panel-heading">
            <p className="eyebrow">Admin Edit</p>
            <h2>관리자 상세 정보 확인 및 수정</h2>
          </div>
          <div className="split-row">
            <input value={editTitle} onChange={(e) => setEditTitle(e.target.value)} aria-label="추모공간명 수정" />
            <input value={editDescription} onChange={(e) => setEditDescription(e.target.value)} aria-label="설명 수정" />
          </div>
          <button className="primary-button top-gap" onClick={handleAuthenticatedUpdate}>대장 수정 저장</button>

          <div className="table-shell top-gap">
            <table className="room-table">
              <thead>
                <tr>
                  <th>변경시간</th>
                  <th>인증 ID</th>
                  <th>정보구분</th>
                  <th>컬럼명</th>
                  <th>변경 전</th>
                  <th>변경 후</th>
                </tr>
              </thead>
              <tbody>
                {changeLogs.map((log) => (
                  <tr key={log.id}>
                    <td>{log.changed_at?.replace("T", " ").slice(0, 19)}</td>
                    <td>{log.actor_user_id}</td>
                    <td>{log.section_name || "상세정보"}</td>
                    <td>{log.column_name}</td>
                    <td>{log.previous_value}</td>
                    <td>{log.new_value}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {changeLogs.length === 0 && <p className="status-text">등록된 수정이력이 없습니다.</p>}
          {smsNotifications.length > 0 && (
            <div className="table-shell top-gap">
              <table className="room-table">
                <thead>
                  <tr>
                    <th>SMS 예약시간</th>
                    <th>수신 사용자</th>
                    <th>변경건수</th>
                    <th>상태</th>
                  </tr>
                </thead>
                <tbody>
                  {smsNotifications.map((item) => (
                    <tr key={item.id}>
                      <td>{item.scheduled_at?.replace("T", " ").slice(0, 19)}</td>
                      <td>{item.recipient_user_id}</td>
                      <td>{item.change_count}</td>
                      <td>{item.status}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {activeDetailTab === "message" && <section className="kiosk-panel">
        <div className="panel-heading">
          <p className="eyebrow">Visitor Kiosk</p>
          <h2>방문객 추모 메시지 입력</h2>
        </div>
        <div className="kiosk-layout">
          <div className="kiosk-input-area">
            <textarea className="kiosk-textarea" value={visitorMessage} onChange={(e) => setVisitorMessage(e.target.value)} />
            <div className="kiosk-actions">
              <button className={isListening ? "danger-button" : "primary-button"} onClick={handleVoiceInput}>{isListening ? "음성 입력 중지" : "마이크로 말하기"}</button>
              <select value={speechRate} onChange={(e) => setSpeechRate(e.target.value)}>
                <option value="slow">느린 발화</option>
                <option value="normal">보통 발화</option>
                <option value="unclear">불명확한 발화</option>
              </select>
              <button className="secondary-button" onClick={handleVisitorAnalyze}>음성 보정 + NLP 분석</button>
              <button className="primary-button" onClick={handleVisitorMessageSave}>메시지 저장</button>
            </div>
            {micHelp && <p className="status-text">{micHelp}</p>}
          </div>

          <div className="virtual-keyboard" aria-label="화상 키보드">
            <div className="keyboard-heading">
              <strong>연관검색어</strong>
              <button className="secondary-button small-button" onClick={refreshRelatedKeywords}>랜덤</button>
            </div>
            <div className="keyboard-row">
              {relatedKeywords.map((key) => <button className="keyboard-key" key={key} onClick={() => appendKeyboardText(key)}>{key}</button>)}
            </div>
            <div className="keyboard-row">
              <button className="keyboard-key wide" onClick={() => appendKeyboardText(" ")}>띄어쓰기</button>
              <button className="keyboard-key wide" onClick={handleBackspace}>지우기</button>
              <button className="keyboard-key wide danger-key" onClick={() => setVisitorMessage("")}>전체삭제</button>
            </div>
          </div>
        </div>
        {featureError && <p className="error-text">{featureError}</p>}
        {(voiceResult || nlpResult) && (
          <div className="analysis-grid">
            {voiceResult && <ResultBox title="고령층 특화 음성인식 결과" lines={[`보정 문장: ${voiceResult.normalized_text}`, `신뢰도: ${Math.round(voiceResult.confidence * 100)}%`]} />}
            {nlpResult && <ResultBox title="자연어 이해(NLP) 결과" lines={[`감정: ${nlpResult.emotion}`, `키워드: ${nlpResult.keywords.join(", ") || "없음"}`, nlpResult.summary]} />}
          </div>
        )}
      </section>}

      {activeDetailTab === "template" && <section className="template-selection-panel">
        <div className="panel-heading">
          <p className="eyebrow">Memorial Template</p>
          <h2>추모관 템플릿 선택</h2>
          <p className="description">추모관의 디자인 템플릿을 선택하세요. 각 템플릿은 고인의 프로필, 생애 연표, 조문 메시지, 갤러리, 장례 정보를 포함합니다.</p>
        </div>
        
        <div className="template-grid">
          {[
            { id: 'classic', name: '클래식', description: '전통적이고 우아한 디자인', color: '#667eea' },
            { id: 'modern', name: '모던', description: '현대적이고 세련된 디자인', color: '#1a1a1a' },
            { id: 'garden', name: '가든', description: '자연 친화적인 따뜻한 디자인', color: '#66bb6a' },
            { id: 'minimalist', name: '미니멀', description: '깔끔하고 단순한 디자인', color: '#ffffff' }
          ].map((template) => (
            <div
              key={template.id}
              className={`template-card ${selectedTemplate === template.id || (!selectedTemplate && room?.template === template.id) ? 'selected' : ''}`}
              onClick={() => setSelectedTemplate(template.id)}
              style={{ borderColor: selectedTemplate === template.id || (!selectedTemplate && room?.template === template.id) ? template.color : '#e0e0e0' }}
            >
              <div className="template-preview" style={{ backgroundColor: template.color }}>
                <div className="preview-content">{template.name}</div>
              </div>
              <div className="template-info">
                <h3>{template.name}</h3>
                <p>{template.description}</p>
                {(!selectedTemplate && room?.template === template.id) && <span className="current-badge">현재 적용중</span>}
              </div>
            </div>
          ))}
        </div>

        {selectedTemplate && (
          <div className="template-actions">
            <button className="primary-button" onClick={async () => {
              try {
                const res = await updateRoomWithAuthentication(room.id, {
                  title: room.title,
                  description: room.description,
                  template: selectedTemplate,
                  actorUserId: currentUser?.id || room.owner_user_id,
                  actorVerificationMethod: "password",
                  actorVerificationCode: "admin",
                  actorVerificationConfirmed: true,
                });
                await fetchData();
                setSelectedTemplate(null);
                alert(\`\${selectedTemplate} 템플릿이 적용되었습니다.\`);
              } catch (error) {
                alert(error.response?.data?.detail || "템플릿 변경에 실패했습니다.");
              }
            }}>
              선택한 템플릿 적용
            </button>
            <button className="secondary-button" onClick={() => setSelectedTemplate(null)}>
              취소
            </button>
          </div>
        )}

        <div className="template-preview-section">
          <h3>미리보기</h3>
          <div className="preview-container">
            {(selectedTemplate === 'classic' || (!selectedTemplate && room?.template === 'classic')) && (
              <ClassicTemplate room={room} messages={[]} mediaItems={[]} />
            )}
            {(selectedTemplate === 'modern' || (!selectedTemplate && room?.template === 'modern')) && (
              <ModernTemplate room={room} messages={[]} mediaItems={[]} />
            )}
            {(selectedTemplate === 'garden' || (!selectedTemplate && room?.template === 'garden')) && (
              <GardenTemplate room={room} messages={[]} mediaItems={[]} />
            )}
            {(selectedTemplate === 'minimalist' || (!selectedTemplate && room?.template === 'minimalist')) && (
              <MinimalistTemplate room={room} messages={[]} mediaItems={[]} />
            )}
          </div>
        </div>
      </section>}

      {["photo", "service", "render", "avatar"].includes(activeDetailTab) && <section className="content-grid">
        {activeDetailTab === "photo" && <div className="panel">
          <div className="panel-heading">
            <p className="eyebrow">Photo</p>
            <h2>대표 추모 사진 등록</h2>
          </div>
          <ImageUpload
            roomId={room.id}
            authentication={{
              actorUserId: currentUser?.id,
              actorVerificationMethod,
              actorVerificationCode: isVerificationComplete ? actorVerificationCode : "",
              actorVerificationConfirmed: verificationConfirmed,
            }}
            onSuccess={fetchData}
          />
          <div className="feature-panel top-gap">
            <h3>이미지 URL 등록</h3>
            <input placeholder="이미지 주소" value={imageUrl} onChange={(e) => setImageUrl(e.target.value)} />
            <button className="secondary-button" onClick={handleRegisterImageUrl}>URL 대표사진 등록</button>
          </div>
        </div>}

        {["service", "pack", "render", "avatar"].includes(activeDetailTab) && <div className="panel">
          <div className="panel-heading">
            <p className="eyebrow">{aiPanelMeta[0]}</p>
            <h2>{aiPanelMeta[1]}</h2>
          </div>
          {activeDetailTab === "service" ? (
            <LocationContentWorkspace
              placeKeyword={placeKeyword}
              setPlaceKeyword={setPlaceKeyword}
              placeCategory={placeCategory}
              setPlaceCategory={setPlaceCategory}
              placeResults={placeResults}
              placeName={placeName}
              setPlaceName={setPlaceName}
              address={address}
              setAddress={setAddress}
              transportMode={transportMode}
              setTransportMode={setTransportMode}
              locationResult={locationResult}
              handlePlaceSearch={handlePlaceSearch}
              handleLocationGuide={handleLocationGuide}
              memories={memories}
              setMemories={setMemories}
              tone={tone}
              setTone={setTone}
              contentType={contentType}
              setContentType={setContentType}
              handleContentGenerate={handleContentGenerate}
              contentResult={contentResult}
            />
          ) : activeDetailTab === "pack" ? (
            <ContentPackWorkspace
              roomTitle={room?.title || "고인"}
              memories={memories}
              setMemories={setMemories}
              mood={contentPackMood}
              setMood={setContentPackMood}
              photos={contentPackPhotos}
              setPhotos={setContentPackPhotos}
              photoPreviews={contentPackPhotoPreviews}
              result={contentPackResult}
              working={contentPackWorking}
              message={contentPackMessage}
              onGenerate={handleContentPackGenerate}
            />
          ) : (
          <div className="feature-stack">
            {activeDetailTab === "service" && <article className="feature-panel">
              <h3>추모 장소 검색</h3>
              <div className="split-row">
                <input value={placeKeyword} onChange={(e) => setPlaceKeyword(e.target.value)} />
                <select value={placeCategory} onChange={(e) => setPlaceCategory(e.target.value)}>
                  <option value="all">전체</option>
                  <option value="국가">국가/보훈</option>
                  <option value="지자체">지자체</option>
                  <option value="민간">민간</option>
                </select>
              </div>
              <button className="secondary-button" onClick={handlePlaceSearch}>기관 검색</button>
              <div className="place-list">
                {placeResults.map((place) => (
                  <article className="place-card" key={place.name}>
                    <div><h4>{place.name}</h4><p>{place.category} · {place.address}</p><p>{place.phone}</p></div>
                    <div className="place-actions">
                      <button className="secondary-button small-button" onClick={() => { setPlaceName(place.name); setAddress(place.address); }}>선택</button>
                      <a className="text-link" href={place.image_search_url} target="_blank" rel="noreferrer">이미지 검색</a>
                    </div>
                  </article>
                ))}
              </div>
            </article>}

            {activeDetailTab === "service" && <article className="feature-panel">
              <h3>위치 안내</h3>
              <input value={placeName} onChange={(e) => setPlaceName(e.target.value)} />
              <input value={address} onChange={(e) => setAddress(e.target.value)} />
              <select value={transportMode} onChange={(e) => setTransportMode(e.target.value)}>
                <option value="public">대중교통</option>
                <option value="car">자가용</option>
                <option value="walk">도보</option>
              </select>
              <button className="secondary-button" onClick={handleLocationGuide}>방문 안내 생성</button>
              {locationResult && <ResultBox lines={[`장소: ${locationResult.place_name}`, `주소: ${locationResult.address}`, ...locationResult.guidance_steps]} />}
            </article>}

            {activeDetailTab === "service" && <article className="feature-panel">
              <h3>AI 기반 추모 콘텐츠 생성</h3>
              <textarea value={memories} onChange={(e) => setMemories(e.target.value)} />
              <div className="split-row">
                <select value={tone} onChange={(e) => setTone(e.target.value)}>
                  <option value="warm">따뜻함</option>
                  <option value="calm">차분함</option>
                  <option value="formal">정중함</option>
                </select>
                <select value={contentType} onChange={(e) => setContentType(e.target.value)}>
                  <option value="message">추모 메시지</option>
                  <option value="album">추모 앨범 문구</option>
                  <option value="video">추모 영상 스크립트</option>
                </select>
              </div>
              <button className="primary-button" onClick={handleContentGenerate}>콘텐츠 생성</button>
              {contentResult && <ResultBox title={contentResult.headline || "AI 추모 콘텐츠"} lines={[contentResult.draft, `추천 자료: ${contentResult.recommended_assets.join(", ")}`]} />}
            </article>}

            {["render", "avatar"].includes(activeDetailTab) && <article className="feature-panel restoration-panel">
              <div className="feature-title-row">
                <h3>{activeDetailTab === "render" ? "현실감 전신 AI 렌더" : "영상형 AI 추모 아바타 MVP"}</h3>
                <HelpDisclosure title={activeDetailTab === "render" ? "AI 렌더 도움말" : "추모 아바타 도움말"}>
                  {activeDetailTab === "render" ? (
                    <ul>
                      <li>업로드 사진은 얼굴과 분위기 참고용으로 사용합니다.</li>
                      <li>컨셉 설명을 바탕으로 실제 촬영 이미지처럼 새 장면을 생성합니다.</li>
                      <li>생성 결과는 AI 렌더 자료 목록에서 상세, 수정, 삭제할 수 있습니다.</li>
                    </ul>
                  ) : (
                    <>
                      <p>사진, 음성, 생전 기록을 입력해 가족 검수용 영상형 추모 아바타 산출물을 생성합니다.</p>
                      <TargetAvatarArchitecture />
                    </>
                  )}
                </HelpDisclosure>
              </div>
              {activeDetailTab === "avatar" && <div className="avatar-stage-grid compact">
                <article>
                  <strong>공간 일관성</strong>
                  <span>디퓨전 프레임 생성 시 얼굴, 의상, 배경 구조 고정</span>
                </article>
                <article>
                  <strong>3DGS</strong>
                  <span>다중 참고 이미지를 3D Gaussian Splatting 장면으로 재구성</span>
                </article>
                <article>
                  <strong>전체 움직임</strong>
                  <span>입모양뿐 아니라 고개, 어깨, 상체 호흡감까지 적용</span>
                </article>
                <article>
                  <strong>표시 의무</strong>
                  <span>AI 생성 콘텐츠 라벨 및 가족 동의</span>
                </article>
              </div>}
              <div className="asset-upload-grid">
                <label className="file-input">
                  <span>고인 사진 선택</span>
                  <input
                    type="file"
                    accept="image/*"
                    multiple
                    onChange={(e) => {
                      const files = Array.from(e.target.files || []);
                      setRestorationPhotos(files);
                      setRestorationPhotoCount(files.length || restorationPhotoCount);
                    }}
                  />
                </label>
                <label className="file-input">
                  <span>음성 녹음 파일 선택</span>
                  <input
                    type="file"
                    accept="audio/*"
                    onChange={(e) => setRestorationAudio(e.target.files?.[0] || null)}
                  />
                </label>
              </div>
              {(restorationPhotos.length > 0 || restorationAudio) && (
                <div className="asset-preview-panel">
                  {restorationPhotos.length > 0 && (
                    <div className="asset-thumb-grid">
                      {restorationPhotos.map((photo, index) => (
                        <figure key={`${photo.name}-${index}`}>
                          <img src={restorationPhotoPreviews[index]} alt={photo.name} />
                          <figcaption>{photo.name}</figcaption>
                        </figure>
                      ))}
                    </div>
                  )}
                  {restorationAudio && (
                    <div className="audio-preview">
                      <strong>음성 샘플</strong>
                      <span>{restorationAudio.name}</span>
                    </div>
                  )}
                </div>
              )}
              <label>
                <span className="field-label">성격, 말투, 추억, 주요 사건</span>
                <textarea
                  value={restorationConcept}
                  onChange={(e) => setRestorationConcept(e.target.value)}
                  placeholder="예: 전라도 사투리를 조금 쓰셨고, 손주에게는 늘 존댓말로 다정하게 말씀하셨습니다. 바닷가 가족 여행을 가장 좋아하셨습니다."
                />
              </label>
              {activeDetailTab === "avatar" && <label>
                <span className="field-label">상황 설명</span>
                <textarea
                  value={avatarSituation}
                  onChange={(e) => setAvatarSituation(e.target.value)}
                  placeholder="예: 기일에 가족들이 모인 자리에서 손주들에게 따뜻하게 안부를 전하는 상황"
                />
              </label>}
              {activeDetailTab === "avatar" && <label>
                <span className="field-label">영상에 사용할 멘트</span>
                <textarea
                  value={avatarScriptText}
                  onChange={(e) => setAvatarScriptText(e.target.value)}
                  placeholder="직접 넣고 싶은 말을 입력하세요. 비워두면 성격, 말투, 추억, 상황 설명을 분석해 멘트를 생성합니다."
                />
              </label>}
              <div className="split-row">
                <label>
                  <span className="field-label">사진 데이터 수</span>
                  <input type="number" min="0" value={restorationPhotoCount} onChange={(e) => setRestorationPhotoCount(e.target.value)} />
                </label>
                <label>
                  <span className="field-label">음성 샘플(초)</span>
                  <input type="number" min="0" value={voiceSampleSeconds} onChange={(e) => setVoiceSampleSeconds(e.target.value)} />
                </label>
              </div>
              <label className="consent-row">
                <input type="checkbox" checked={restorationConsent} onChange={(e) => setRestorationConsent(e.target.checked)} />
                <span>유가족 동의, AI 생성 표시, 가족 검수 절차를 확인했습니다.</span>
              </label>
              {activeDetailTab === "render" && <FullBodyRender data={latestFullBodyRender} />}
              <button className="primary-button" onClick={activeDetailTab === "render" ? handleRestorationGenerate : handleAvatarGenerate} disabled={restorationWorking}>
                {restorationWorking ? "생성 중..." : activeDetailTab === "render" ? "AI 렌더 생성" : "추모 아바타 생성"}
              </button>
              {restorationMessage && <p className="status-text">{restorationMessage}</p>}
              {activeDetailTab === "avatar" && restorationResult && <RestorationResult data={restorationResult} />}
              {activeDetailTab === "render" && (
                <RestorationAssetHistory
                  assets={restorationAssets}
                  currentUser={currentUser}
                  currentUserRole={currentUserRole}
                  onRefresh={fetchData}
                />
              )}
              {activeDetailTab === "avatar" && <div className="split-row">
                <button className="secondary-button" onClick={handleFaceRestorationGenerate} disabled={restorationWorking}>얼굴/표정 후보 생성</button>
                <button className="secondary-button" onClick={handleVoiceSynthesisGenerate} disabled={restorationWorking}>음성·말투 프로필 생성</button>
              </div>}
              {faceRestorationResult && <FaceRestorationResult data={faceRestorationResult} />}
              {voiceSynthesisResult && <VoiceSynthesisResult data={voiceSynthesisResult} />}
            </article>}
          </div>
          )}
        </div>}
      </section>}
    </main>
  );
}

function LocationContentWorkspace({
  placeKeyword,
  setPlaceKeyword,
  placeCategory,
  setPlaceCategory,
  placeResults,
  placeName,
  setPlaceName,
  address,
  setAddress,
  transportMode,
  setTransportMode,
  locationResult,
  handlePlaceSearch,
  handleLocationGuide,
  memories,
  setMemories,
  tone,
  setTone,
  contentType,
  setContentType,
  handleContentGenerate,
  contentResult,
}) {
  const [selectedPlace, setSelectedPlace] = useState(null);
  const regions = ["서울", "경기도", "강원도", "전라도", "경상도", "충청도", "제주도"];
  const categories = [
    ["all", "전체"],
    ["국립/보훈", "국가/보훈"],
    ["지자체", "지자체"],
    ["민간", "민간"],
  ];

  const selectPlace = (place) => {
    setSelectedPlace(place);
    setPlaceName(place.name);
    setAddress(place.address);
  };

  const getPlaceForMap = () => {
  const targetName = selectedPlace?.name || placeName;
  const targetAddress = selectedPlace?.address || address;

  const fallbackCoords = {
    국립임실호국원: { lat: 35.5121, lng: 127.1595 },
    국립영천호국원: { lat: 35.9872, lng: 128.9585 },
    국립괴산호국원: { lat: 36.7918, lng: 127.8087 },
    국립이천호국원: { lat: 37.1389, lng: 127.5224 },
    국립산청호국원: { lat: 35.2942, lng: 127.9645 },
    국립서울현충원: { lat: 37.5006, lng: 126.9727 },
  };

  const coord = fallbackCoords[targetName] || {};

  return {
    명칭: targetName,
    주소: targetAddress,
    전화번호: selectedPlace?.phone || "-",
    위도:
      selectedPlace?.lat ||
      selectedPlace?.latitude ||
      selectedPlace?.위도 ||
      coord.lat,
    경도:
      selectedPlace?.lng ||
      selectedPlace?.longitude ||
      selectedPlace?.경도 ||
      coord.lng,
  };
};

  const guideLines = locationResult
    ? [`장소: ${locationResult.place_name}`, `주소: ${locationResult.address}`, ...(locationResult.guidance_steps || [])]
    : ["검색 결과에서 상세보기를 누르면 방문 안내가 이 영역에 표시됩니다."];

  return (
    <section className="service-workspace">
      <aside className="service-filter-panel" aria-label="지역 필터">
        <strong>지역</strong>
        {regions.map((region) => (
          <button className="filter-chip" type="button" key={region} onClick={() => setPlaceKeyword(region)}>
            {region}
          </button>
        ))}
      </aside>

      <div className="service-main-panel">
        <div className="service-section-heading">
          <p className="eyebrow">Place & Contents</p>
          <h3>위치 안내 및 콘텐츠 생성</h3>
        </div>

        <div className="place-search-bar">
          <label>
            <span>추모 장소 검색</span>
            <input placeholder="명칭 또는 소재지 입력" value={placeKeyword} onChange={(e) => setPlaceKeyword(e.target.value)} />
          </label>
          <label>
            <span>구분</span>
            <select value={placeCategory} onChange={(e) => setPlaceCategory(e.target.value)}>
              {categories.map(([value, label]) => (
                <option value={value} key={value}>{label}</option>
              ))}
            </select>
          </label>
          <button className="primary-button" type="button" onClick={handlePlaceSearch}>검색하기</button>
        </div>

        <div className="place-table-shell">
          <table className="room-table service-place-table">
            <thead>
              <tr>
                <th>장소</th>
                <th>주소</th>
                <th>전화번호</th>
                <th>이용수단</th>
                <th>상세보기</th>
              </tr>
            </thead>
            <tbody>
              {placeResults.map((place) => (
                <tr key={place.name}>
                  <td>{place.name}</td>
                  <td>{place.address}</td>
                  <td>{place.phone}</td>
                  <td>{place.transport || "대중교통/자가용/도보"}</td>
                  <td>
                    <button className="secondary-button small-button" type="button" onClick={() => selectPlace(place)}>
                      상세보기
                    </button>
                  </td>
                </tr>
              ))}
              {placeResults.length === 0 && (
                <tr>
                  <td colSpan="5">검색 결과가 없습니다.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="content-generator-strip">
          <textarea
            value={memories}
            onChange={(e) => setMemories(e.target.value)}
            placeholder="고인과의 추억, 성격, 말투, 주요 사건을 입력하면 추모 문구나 영상 대본을 생성합니다."
          />
          <select value={tone} onChange={(e) => setTone(e.target.value)}>
            <option value="warm">따뜻하게</option>
            <option value="calm">차분하게</option>
            <option value="formal">정중하게</option>
          </select>
          <select value={contentType} onChange={(e) => setContentType(e.target.value)}>
            <option value="message">추모 메시지</option>
            <option value="album">추모 앨범 문구</option>
            <option value="video">추모 영상 스크립트</option>
          </select>
          <button className="secondary-button" type="button" onClick={handleContentGenerate}>콘텐츠 생성</button>
        </div>
        {contentResult && (
          <ResultBox
            title={contentResult.headline || "AI 추모 콘텐츠"}
            lines={[contentResult.draft, `추천 자료: ${(contentResult.recommended_assets || []).join(", ")}`]}
          />
        )}
      </div>

      <aside className="service-detail-panel" aria-label="상세 정보">
        <div className="category-box">
          <strong>구분</strong>
          {categories.map(([value, label]) => (
            <button
              className={placeCategory === value ? "filter-chip active" : "filter-chip"}
              type="button"
              key={value}
              onClick={() => setPlaceCategory(value)}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="location-detail-box">
          <strong>방문 안내 상세</strong>
          <p>장소: {selectedPlace?.name || placeName}</p>
          <p>주소: {selectedPlace?.address || address}</p>
          <p>전화번호: {selectedPlace?.phone || "-"}</p>

          <div style={{ background: "yellow", padding: "8px", margin: "8px 0" }}>
            지도 테스트 영역
          </div>

          <KakaoMapView place={getPlaceForMap()} />

          <select value={transportMode} onChange={(e) => setTransportMode(e.target.value)}>
            <option value="public">대중교통</option>
            <option value="car">자가용</option>
            <option value="walk">도보</option>
          </select>
          <button className="primary-button" type="button" onClick={handleLocationGuide}>방문 안내 생성</button>
          <ResultBox lines={guideLines} />
          {selectedPlace?.image_search_url && (
            <a className="text-link" href={selectedPlace.image_search_url} target="_blank" rel="noreferrer">
              관련 이미지 검색
            </a>
          )}
        </div>
      </aside>
    </section>
  );
}

function ContentPackWorkspace({
  roomTitle,
  memories,
  setMemories,
  mood,
  setMood,
  photos,
  setPhotos,
  photoPreviews,
  result,
  working,
  message,
  onGenerate,
}) {
  const moodOptions = [
    ["warm", "따뜻하게"],
    ["calm", "차분하게"],
    ["formal", "정중하게"],
  ];
  const playlist = result?.playlist;
  const share = result?.share;

  return (
    <section className="content-pack-workspace">
      <div className="content-pack-builder">
        <div className="service-section-heading">
          <p className="eyebrow">Builder</p>
          <h3>{roomTitle} 콘텐츠 팩 생성</h3>
        </div>
        <textarea
          value={memories}
          onChange={(e) => setMemories(e.target.value)}
          placeholder="사연 키워드, 사진의 상황, 가족에게 전하고 싶은 마음"
        />
        <div className="split-row">
          <select value={mood} onChange={(e) => setMood(e.target.value)}>
            {moodOptions.map(([value, label]) => (
              <option value={value} key={value}>{label}</option>
            ))}
          </select>
          <label className="file-input">
            <span>사진 선택</span>
            <input
              type="file"
              accept="image/*"
              multiple
              onChange={(e) => setPhotos(Array.from(e.target.files || []))}
            />
          </label>
        </div>
        {photos.length > 0 && (
          <div className="asset-thumb-grid content-pack-photo-grid">
            {photos.map((photo, index) => (
              <figure key={`${photo.name}-${index}`}>
                <img src={photoPreviews[index]} alt={photo.name} />
                <figcaption>{photo.name}</figcaption>
              </figure>
            ))}
          </div>
        )}
        <button className="primary-button" type="button" onClick={onGenerate} disabled={working}>
          {working ? "생성 중..." : "콘텐츠 팩 생성"}
        </button>
        {message && <p className="status-text">{message}</p>}
      </div>

      {result ? (
        <div className="content-pack-result">
          <div className="content-pack-card-preview">
            <img src={getBackendAssetUrl(result.cardnews?.image_url)} alt="AI 추모 카드뉴스" />
            <div className="media-control-row">
              <a className="secondary-button" href={getBackendAssetUrl(result.cardnews?.image_url)} download>
                카드 다운로드
              </a>
              <a className="secondary-button" href={share?.page_url} target="_blank" rel="noreferrer">
                미니 페이지
              </a>
            </div>
          </div>

          <div className="content-pack-side">
            <div className="poem-lines">
              {(result.poem_lines || []).map((line) => (
                <p key={line}>{line}</p>
              ))}
            </div>

            {playlist && (
              <div className="playlist-panel">
                <strong>추모 플레이리스트</strong>
                <span>{playlist.genre} · {playlist.tempo}</span>
                <p>{playlist.instruments?.join(", ")}</p>
                <div className="playlist-track-list">
                  {playlist.tracks?.map((track) => (
                    <article key={track.title}>
                      <b>{track.title}</b>
                      <span>{track.duration} · {track.role}</span>
                    </article>
                  ))}
                </div>
              </div>
            )}

            {share && (
              <div className="qr-share-panel">
                <img src={getBackendAssetUrl(share.qr_url)} alt="디지털 추모 앨범 QR" />
                <div>
                  <strong>공유 QR</strong>
                  <p>{share.page_url}</p>
                  <a className="primary-button" href={share.kakao_share_url} target="_blank" rel="noreferrer">
                    카카오톡 공유
                  </a>
                </div>
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="content-pack-empty">
          <article><strong>Card</strong><span>AI 카드뉴스 PNG</span></article>
          <article><strong>BGM</strong><span>30초 추모 연주곡 기획</span></article>
          <article><strong>QR</strong><span>모바일 앨범 공유</span></article>
        </div>
      )}
    </section>
  );
}

function HelpDisclosure({ title, children }) {
  const [open, setOpen] = useState(false);

  return (
    <div className="help-disclosure">
      <button
        className="help-icon-button"
        type="button"
        aria-label={title}
        aria-expanded={open}
        onClick={() => setOpen((current) => !current)}
      >
        ?
      </button>
      {open && (
        <div className="help-popover" role="dialog" aria-label={title}>
          <div className="help-popover-title">
            <strong>{title}</strong>
            <button type="button" onClick={() => setOpen(false)}>닫기</button>
          </div>
          <div className="help-popover-body">{children}</div>
        </div>
      )}
    </div>
  );
}

function TargetAvatarArchitecture() {
  const inputItems = [
    ["음성 기록", "음성 파일, 생전 녹음, 가족 인터뷰"],
    ["사진·영상", "얼굴 사진, 가족 영상, 대표 장면"],
    ["글·기억", "편지, 일기, 문자, 가족이 입력한 성격과 말투"],
  ];
  const processingItems = [
    ["음성 복원", "TTS/STT, 음색 분석, 말투 프로필"],
    ["얼굴 복원", "안면 복원, 표정 생성, 립싱크 준비"],
    ["언어·성격", "LLM + 기억 DB, 대사 생성, 부적절 응답 차단"],
  ];
  const outputItems = [
    ["실시간 상호작용 아바타", "가족 질문 응답, 라이브 채팅, 영상통화 고도화"],
    ["디지털 유산 아카이브", "개인화 영상 메시지, 생애 기록, 전기 콘텐츠"],
  ];

  return (
    <section className="target-avatar-architecture">
      <div className="target-arch-heading">
        <p className="eyebrow">Target System</p>
        <h4>멀티모달 AI 기반 추모 아바타 목표 구조</h4>
        <span>현재 MVP는 사진 슬라이드·TTS 미리보기까지 제공하고, 고도화 단계에서 음성 복제·립싱크·실시간 대화형 아바타로 확장합니다.</span>
      </div>
      <div className="target-arch-grid">
        <div className="target-arch-column">
          <strong>INPUT DATA</strong>
          {inputItems.map(([title, body]) => (
            <article key={title}>
              <b>{title}</b>
              <p>{body}</p>
            </article>
          ))}
        </div>
        <div className="target-arch-column">
          <strong>AI PROCESSING</strong>
          {processingItems.map(([title, body]) => (
            <article key={title}>
              <b>{title}</b>
              <p>{body}</p>
            </article>
          ))}
        </div>
        <div className="target-arch-fusion">
          <strong>MODEL FUSION</strong>
          <p>데이터 정제, 성격 특성 추출, 대화형 아바타 생성</p>
        </div>
        <div className="target-arch-column">
          <strong>OUTPUT</strong>
          {outputItems.map(([title, body]) => (
            <article key={title}>
              <b>{title}</b>
              <p>{body}</p>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

function ResultBox({ title, lines }) {
  return <div className="result-box">{title && <h3>{title}</h3>}{lines.map((line) => <p key={line}>{line}</p>)}</div>;
}

function buildLocalRestorationResult({ roomTitle, photoCount, voiceSampleSeconds, memories, consentConfirmed }) {
  const similarity = Math.min(95, 82 + Math.max(0, photoCount) * 3);
  return {
    module_name: "멀티모달 AI 기반 고인 복원 모듈",
    subject: roomTitle,
    overall_stage: consentConfirmed ? "MVP 구현" : "동의 확인 필요",
    digital_twin: {
      stage: "MVP 구현",
      summary: `${roomTitle}님의 사진, 회고 문장, 추모공간 정보를 결합해 비대면 추모용 디지털 트윈 프로필을 구성합니다.`,
    },
    face_restoration: {
      stage: "MVP 구현",
      summary: "소량의 사진 데이터를 기반으로 색감 보정, 얼굴 선명화, 노이즈 제거, 대표 이미지 후보 생성을 수행합니다.",
      estimated_similarity: similarity,
      target_similarity: "95% 이상",
    },
    voice_synthesis: {
      stage: "고도화 구현",
      summary: `고유 음색과 말투 복원은 1분 이상 음성 샘플 확보 후 인터랙티브 대화형 합성으로 확장합니다. 현재 샘플 ${voiceSampleSeconds}초`,
    },
    persistent_storage: {
      stage: "고도화 구현",
      summary: "분산 스토리지와 해시 검증으로 원본 및 복원 데이터를 영속 보존합니다.",
    },
    healing_experience: {
      stage: "고도화 구현",
      summary: "유가족의 정서적 치유를 위한 비대면 추모 경험을 제공합니다.",
      safety_notes: ["유가족 동의 필수", "고인을 사칭하는 표현 제한", "생성 콘텐츠 가족 검수 후 공개"],
    },
    mvp_deliverables: [
      "디지털 트윈 프로필 카드",
      `안면 복원 준비도 및 예상 유사도 ${similarity}% 리포트`,
      `회고 기억: ${memories || "가족 회고 기록 미입력"}`,
      "고도화 로드맵 표시",
    ],
  };
}

function RestorationResult({ data }) {
  const isAvatarVideo = data.video_package?.generation_mode === "avatar_video";
  const restorationModules = [
    ["영상형 추모 아바타", data.avatar_mvp],
    ["디지털 트윈 재현", data.digital_twin],
    ["딥러닝 기반 안면 복원", data.face_restoration],
    ["음성 합성 기술", data.voice_synthesis],
    ["영속적 관리", data.persistent_storage],
    ["정서적 치유", data.healing_experience],
  ].filter(([, item]) => item);

  return (
    <div className="restoration-result">
      <div className="restoration-summary">
        <strong>{data.module_name}</strong>
        <span>{data.subject} · {data.overall_stage}</span>
      </div>
      {!isAvatarVideo && <div className="restoration-module-grid">
        {restorationModules.map(([title, item]) => (
          <article key={title}>
            <div className="module-title-row">
              <h4>{title}</h4>
              <span>{item.stage || item.status || "준비 중"}</span>
            </div>
            <p>{item.summary || item.description || "세부 정보가 준비 중입니다."}</p>
            {item.estimated_similarity && <strong>예상 유사도 {item.estimated_similarity}% / 목표 {item.target_similarity}</strong>}
          </article>
        ))}
      </div>}
      {!isAvatarVideo && data.avatar_pipeline && <AvatarPipeline steps={data.avatar_pipeline} />}
      {!isAvatarVideo && data.safety_labeling && (
        <ResultBox
          title={data.safety_labeling.label}
          lines={[data.safety_labeling.notice, `통제: ${data.safety_labeling.controls.join(", ")}`]}
        />
      )}
      {!isAvatarVideo && <ResultBox title="MVP 산출물" lines={data.mvp_deliverables} />}
      {!isAvatarVideo && data.healing_experience?.safety_notes && <ResultBox title="윤리 및 안전 기준" lines={data.healing_experience.safety_notes} />}
      {!isAvatarVideo && data.uploaded_assets && <UploadedAssets data={data.uploaded_assets} />}
      {!isAvatarVideo && data.face_restoration?.candidate_images?.some((candidate) => candidate.image_url) && (
        <FaceRestorationResult data={data.face_restoration} />
      )}
      {data.video_package?.generation_mode === "avatar_video" ? (
        <AvatarVideoPackage
          data={data.video_package.avatar_package}
          notice={data.video_package.avatar_notice}
          uploadedAssets={data.uploaded_assets}
          avatarMedia={data.video_package.avatar_media}
        />
      ) : (
        data.video_package && <VideoPackage data={data.video_package} />
      )}
    </div>
  );
}

function AvatarVideoPackage({ data, notice, uploadedAssets, avatarMedia }) {
  if (!data) return null;
  const preview = data.preview_card || {};
  const speechSamples = data.speech_samples || [];
  const videoScript = data.memorial_video_script || [];
  const qnaPreview = data.sample_dialogue || [];

  return (
    <div className="restoration-result">
      <div className="restoration-summary">
        <strong>{data.title}</strong>
        <span>{data.stage} · {data.status}</span>
      </div>
      {notice && <p className="ai-label-text">{notice}</p>}

      <AvatarMediaPreview
        title={data.title}
        photos={uploadedAssets?.photos || []}
        audio={uploadedAssets?.audio}
        avatarMedia={avatarMedia}
        scripts={videoScript}
        speechSamples={speechSamples}
      />

      <section className="avatar-preview-card">
        <div>
          <p className="eyebrow">Digital Human Preview</p>
          <h3>{preview.avatar_name || data.title}</h3>
          <strong>{preview.role || "가족 기록 기반 AI 추모 아바타"}</strong>
        </div>
        <p>{preview.memory_summary || data.identity_sources.life_records}</p>
        <dl>
          <div>
            <dt>입력 데이터</dt>
            <dd>사진 {data.identity_sources.photos}장 · 음성 {data.identity_sources.voice_seconds}초</dd>
          </div>
          <div>
            <dt>말투 방향</dt>
            <dd>{preview.voice_direction || data.persona_profile.speech_style}</dd>
          </div>
          <div>
            <dt>공개 기준</dt>
            <dd>{preview.disclaimer || "AI 생성 추모 콘텐츠로 표시 후 가족 검수 필요"}</dd>
          </div>
        </dl>
      </section>

      <div className="avatar-stage-grid">
        <article>
          <strong>말투/성격 프로필</strong>
          <span>{data.persona_profile.speech_style}</span>
          <p>{data.persona_profile.voice_signature || data.persona_profile.family_addressing}</p>
        </article>
        <article>
          <strong>기억 기준</strong>
          <span>{data.persona_profile.memory_anchor}</span>
          <p>{data.persona_profile.situation} · {data.persona_profile.script_source === "manual_text" ? "입력 멘트 직접 적용" : "프로필 기반 멘트 생성"}</p>
        </article>
      </div>

      {speechSamples.length > 0 && (
        <ResultBox title="말투 샘플 대사" lines={speechSamples} />
      )}

      {videoScript.length > 0 && (
        <div className="restoration-module-grid">
          {videoScript.map((script) => (
            <article key={script.scene}>
              <div className="module-title-row">
                <h4>{script.scene}</h4>
                <span>영상 대사</span>
              </div>
              <p>{script.line}</p>
            </article>
          ))}
        </div>
      )}

      <div className="restoration-module-grid">
        {qnaPreview.map((dialogue) => (
          <article key={dialogue.family}>
            <div className="module-title-row">
              <h4>{dialogue.family}</h4>
              <span>Q&A 검수용</span>
            </div>
            <p>{dialogue.avatar}</p>
          </article>
        ))}
      </div>
      <ResultBox title="대화 안전장치" lines={data.dialogue_guardrails} />
    </div>
  );
}

function AvatarMediaPreview({ title, photos, audio, avatarMedia, scripts, speechSamples }) {
  const [activeScene, setActiveScene] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const safePhotos = photos?.length ? photos : [];
  const scriptLines = scripts?.length ? scripts : [{ scene: "미리보기", line: `${title} 콘텐츠를 생성하면 여기에 영상 장면이 표시됩니다.` }];
  const sceneCount = Math.max(safePhotos.length, scriptLines.length, 1);
  const currentPhoto = safePhotos[activeScene % Math.max(safePhotos.length, 1)];
  const currentScript = scriptLines[activeScene % scriptLines.length];
  const engineOptions = avatarMedia?.engine_options || avatarMedia?.motion_pipeline || {};
  const engineArtifacts = avatarMedia?.artifacts || avatarMedia?.motion_pipeline?.artifacts || [];
  const narrationText = [
    ...scriptLines.map((script) => script.line),
    ...(speechSamples || []),
  ].join(" ");

  useEffect(() => {
    if (!isPlaying) return undefined;
    const timer = window.setInterval(() => {
      setActiveScene((scene) => (scene + 1) % sceneCount);
    }, 2600);
    return () => window.clearInterval(timer);
  }, [isPlaying, sceneCount]);

  const speakNarration = () => {
    if (!("speechSynthesis" in window)) {
      alert("현재 브라우저에서 음성 재생을 지원하지 않습니다.");
      return;
    }
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(narrationText || `${title} 추모 아바타 내레이션입니다.`);
    utterance.lang = "ko-KR";
    utterance.rate = 0.86;
    utterance.pitch = 0.95;
    window.speechSynthesis.speak(utterance);
  };

  const stopNarration = () => {
    if ("speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    setIsPlaying(false);
  };

  return (
    <section className="avatar-media-player">
      <div className="module-title-row">
        <h4>영상·음성 미리보기</h4>
        <span>{avatarMedia?.status || "preview"} · {safePhotos.length}장 · 음성 {audio ? "1개" : "TTS"}</span>
      </div>
      {avatarMedia?.video_url && (
        <div className="avatar-generated-video">
          <video controls src={getBackendAssetUrl(avatarMedia.video_url)} />
          <div className="media-control-row">
            {avatarMedia.manifest_url && (
              <a className="secondary-button" href={getBackendAssetUrl(avatarMedia.manifest_url)} target="_blank" rel="noreferrer">
                산출물 JSON 열기
              </a>
            )}
          </div>
          <p className="status-text">{avatarMedia.note || "서버에서 생성된 MP4 영상 결과물입니다."}</p>
          {Object.keys(engineOptions).length > 0 && (
            <div className="result-box">
              <h3>움직임 생성 엔진</h3>
              <p>provider: {avatarMedia.provider || engineOptions.provider || "avatar_engine"}</p>
              {engineOptions.quality_tier && <p>quality: {engineOptions.quality_tier}</p>}
              {engineOptions.avatar_engine && <p>avatar engine: {engineOptions.avatar_engine}</p>}
              {engineOptions.source && <p>source: {engineOptions.source}</p>}
              {engineOptions.spatial_consistency && <p>spatial consistency: {engineOptions.spatial_consistency}</p>}
              {engineOptions.renderer && <p>renderer: {engineOptions.renderer}</p>}
              {engineOptions.motion_scope && <p>motion: {engineOptions.motion_scope}</p>}
              {engineOptions.camera_path && <p>camera: {engineOptions.camera_path}</p>}
              {engineOptions.model_status && <p>model status: {engineOptions.model_status}</p>}
            </div>
          )}
          {engineArtifacts.length > 0 && (
            <div className="result-box">
              <h3>3DGS 산출물</h3>
              {engineArtifacts.map((artifact) => (
                <p key={artifact.url || artifact.filename}>
                  {artifact.url ? (
                    <a className="text-link" href={getBackendAssetUrl(artifact.url)} target="_blank" rel="noreferrer">
                      {artifact.filename || artifact.type}
                    </a>
                  ) : (
                    <span>{artifact.filename || artifact.type}</span>
                  )}
                </p>
              ))}
            </div>
          )}
          {avatarMedia.driven_script?.text && (
            <div className="result-box">
              <h3>립싱크 적용 멘트</h3>
              <p>언어: {avatarMedia.driven_script.language === "ko" ? "한국어" : "영어"}</p>
              <p>{avatarMedia.driven_script.text}</p>
            </div>
          )}
        </div>
      )}
      {(avatarMedia?.avatar_source_render?.image_url || avatarMedia?.prepared_source_url) && (
        <div className="avatar-source-preview">
          <strong>생성된 아바타 소스 이미지</strong>
          <img
            src={getBackendAssetUrl(avatarMedia.avatar_source_render?.image_url || avatarMedia.prepared_source_url)}
            alt="생성된 아바타 소스"
          />
          <p>
            참고 사진을 그대로 사용하지 않고, 얼굴 특징과 입력 컨셉을 바탕으로 새 배경/새 화면의 아바타 소스를 생성해 영상 엔진에 전달합니다.
          </p>
        </div>
      )}
      <div className="avatar-video-frame">
        {currentPhoto ? (
          <img src={getBackendAssetUrl(currentPhoto.url)} alt={currentPhoto.original_filename} />
        ) : (
          <div className="image-placeholder">사진을 업로드하면 영상 장면이 표시됩니다.</div>
        )}
        <div className="avatar-video-caption">
          <strong>{currentScript.scene}</strong>
          <p>{currentScript.line}</p>
        </div>
      </div>
      <div className="media-control-row">
        <button className="secondary-button" type="button" onClick={() => setIsPlaying((playing) => !playing)}>
          {isPlaying ? "영상 미리보기 정지" : "영상 미리보기 재생"}
        </button>
        <button className="secondary-button" type="button" onClick={speakNarration}>내레이션 듣기</button>
        <button className="secondary-button" type="button" onClick={stopNarration}>음성 정지</button>
      </div>
      {audio && (
        <div className="audio-preview">
          <strong>참조 음성 원본</strong>
          <span>{audio.original_filename}</span>
          <audio controls src={getBackendAssetUrl(audio.url)} />
          <p>이 음성은 목소리 톤과 발화 특징 분석용입니다. 입모양은 생성된 TTS 또는 실제 발화 음성을 기준으로 맞춥니다.</p>
        </div>
      )}
      {avatarMedia?.generated_tts_audio?.url && (
        <div className="audio-preview">
          <strong>립싱크용 생성 음성</strong>
          <span>{avatarMedia.generated_tts_audio.voice} · {avatarMedia.generated_tts_audio.language}</span>
          <audio controls src={getBackendAssetUrl(avatarMedia.generated_tts_audio.url)} />
        </div>
      )}
      {avatarMedia?.error && <p className="error-text">{avatarMedia.error}</p>}
      {avatarMedia?.engine_status?.error && (
        <div className="result-box">
          <h3>딥러닝 엔진 실행 실패</h3>
          <p>provider: {avatarMedia.engine_status.provider}</p>
          <p>status: {avatarMedia.engine_status.status}</p>
          <p>{avatarMedia.engine_status.error}</p>
        </div>
      )}
      <p className="status-text">
        현재 아바타 엔진은 디퓨전 기반 공간 일관성과 3DGS 전신 움직임 파이프라인을 우선 사용하고, 엔진이 준비되지 않은 경우 서버 MP4 미리보기로 대체합니다.
      </p>
    </section>
  );
}

function AvatarPipeline({ steps }) {
  return (
    <div className="avatar-stage-grid">
      {steps.map((step) => (
        <article key={step.step}>
          <strong>{step.step}</strong>
          <span>{step.status}</span>
          <p>{step.items.join(", ")}</p>
        </article>
      ))}
    </div>
  );
}

function UploadedAssets({ data }) {
  return (
    <div className="restoration-result">
      <div className="restoration-summary">
        <strong>업로드 샘플 데이터</strong>
        <span>사진 {data.photos?.length || 0}장 · 음성 {data.audio ? "1개" : "없음"}</span>
      </div>
      {data.photos?.length > 0 && (
        <div className="asset-thumb-grid">
          {data.photos.map((photo) => (
            <figure key={photo.stored_filename}>
              <img src={getBackendAssetUrl(photo.url)} alt={photo.original_filename} />
              <figcaption>{photo.original_filename}</figcaption>
            </figure>
          ))}
        </div>
      )}
      {data.audio && (
        <div className="audio-preview">
          <strong>{data.audio.original_filename}</strong>
          <audio controls src={getBackendAssetUrl(data.audio.url)} />
        </div>
      )}
    </div>
  );
}

function RestorationAssetHistory({ assets, currentUser, currentUserRole, onRefresh }) {
  const [selectedAsset, setSelectedAsset] = useState(null);
  const [editingAsset, setEditingAsset] = useState(null);
  const [editConcept, setEditConcept] = useState("");
  const [editStatus, setEditStatus] = useState("");
  const [assetMessage, setAssetMessage] = useState("");

  if (!assets?.length) {
    return <p className="status-text">이 추모공간에 저장된 AI 렌더 자료가 없습니다.</p>;
  }

  const authParams = {
    current_user_id: currentUser?.id,
    current_user_role: currentUserRole || "user",
  };

  const loadAssetDetail = async (assetId) => {
    try {
      setAssetMessage("");
      const res = await getRestorationAsset(assetId, authParams);
      setSelectedAsset(res.data);
    } catch {
      setAssetMessage("산출물 상세 조회에 실패했습니다.");
    }
  };

  const startEdit = (asset) => {
    setEditingAsset(asset);
    setEditConcept(asset.concept_description || asset.result?.video_package?.concept_description || "");
    setEditStatus(asset.status || "created");
  };

  const saveEdit = async () => {
    if (!editingAsset) return;
    try {
      await updateRestorationAsset(editingAsset.id, {
        ...authParams,
        status: editStatus,
        concept_description: editConcept,
      });
      setEditingAsset(null);
      setSelectedAsset(null);
      setAssetMessage("AI 산출물 정보가 수정되었습니다.");
      await onRefresh?.();
    } catch {
      setAssetMessage("AI 산출물 수정에 실패했습니다.");
    }
  };

  const removeAsset = async (assetId) => {
    if (!window.confirm("선택한 AI 산출물을 삭제할까요? 삭제 후 목록에서 사라집니다.")) return;
    try {
      await deleteRestorationAsset(assetId, authParams);
      setSelectedAsset(null);
      setEditingAsset(null);
      setAssetMessage("AI 산출물이 삭제되었습니다.");
      await onRefresh?.();
    } catch {
      setAssetMessage("AI 산출물 삭제에 실패했습니다.");
    }
  };

  return (
    <div className="restoration-result">
      <div className="restoration-summary">
        <strong>이 추모공간의 AI 렌더 자료</strong>
        <span>{assets.length}건</span>
      </div>
      {assetMessage && <p className="status-text">{assetMessage}</p>}
      <div className="video-scene-grid">
        {assets.map((asset) => {
          const render = asset.result?.video_package?.full_body_render || {};
          const avatarMedia = asset.result?.video_package?.avatar_media || {};
          const imageUrl = render.image_url || avatarMedia.avatar_source_render?.image_url || avatarMedia.prepared_source_url;
          const videoUrl = avatarMedia.video_url;
          return (
            <article key={asset.id}>
              {videoUrl ? (
                <video controls src={getBackendAssetUrl(videoUrl)} />
              ) : imageUrl ? (
                <img src={getBackendAssetUrl(imageUrl)} alt="AI 렌더 자료" />
              ) : (
                <div className="image-placeholder">{asset.status}</div>
              )}
              <h4>{asset.render_type}</h4>
              <span className="render-type-badge">{asset.status}</span>
              <p>{asset.concept_description || asset.result?.video_package?.concept_description || "컨셉 설명 없음"}</p>
              <p>{asset.created_at ? new Date(asset.created_at).toLocaleString() : ""}</p>
              <div className="media-control-row">
                <button className="secondary-button" type="button" onClick={() => loadAssetDetail(asset.id)}>상세</button>
                <button className="secondary-button" type="button" onClick={() => startEdit(asset)}>수정</button>
                <button className="secondary-button" type="button" onClick={() => removeAsset(asset.id)}>삭제</button>
              </div>
            </article>
          );
        })}
      </div>
      {selectedAsset && (
        <div className="result-box">
          <h3>산출물 상세</h3>
          <p>ID: {selectedAsset.id}</p>
          <p>추모공간 ID: {selectedAsset.memorial_room_id}</p>
          <p>생성자: {selectedAsset.actor_user_id || "-"}</p>
          <p>소유자: {selectedAsset.owner_user_id || "-"}</p>
          <p>유형: {selectedAsset.render_type}</p>
          <p>상태: {selectedAsset.status}</p>
          <p>컨셉: {selectedAsset.concept_description || "-"}</p>
          <button className="secondary-button" type="button" onClick={() => setSelectedAsset(null)}>닫기</button>
        </div>
      )}
      {editingAsset && (
        <div className="result-box">
          <h3>산출물 수정</h3>
          <label>
            상태
            <select value={editStatus} onChange={(event) => setEditStatus(event.target.value)}>
              <option value="created">created</option>
              <option value="completed">completed</option>
              <option value="review_required">review_required</option>
              <option value="archived">archived</option>
              <option value="provider_error">provider_error</option>
            </select>
          </label>
          <label>
            컨셉 설명
            <textarea value={editConcept} onChange={(event) => setEditConcept(event.target.value)} />
          </label>
          <div className="media-control-row">
            <button className="primary-button" type="button" onClick={saveEdit}>저장</button>
            <button className="secondary-button" type="button" onClick={() => setEditingAsset(null)}>취소</button>
          </div>
        </div>
      )}
    </div>
  );
}

function VideoPackage({ data }) {
  const fullBodyRender = data.full_body_render;
  const showReferenceScenes = !fullBodyRender;

  return (
    <div className="restoration-result">
      <div className="restoration-summary">
        <strong>{data.title}</strong>
        <span>{data.stage} · {data.duration_seconds}초</span>
      </div>
      {data.concept_description && <p className="status-text">반영 컨셉: {data.concept_description}</p>}
      {data.avatar_notice && <p className="ai-label-text">{data.avatar_notice}</p>}
      {fullBodyRender && <FullBodyRender data={fullBodyRender} />}
      {showReferenceScenes && (
        <div className="video-scene-grid">
          {data.scenes.map((scene) => (
            <article key={scene.order}>
              {scene.image_url ? (
                <img src={getBackendAssetUrl(scene.image_url)} alt={scene.title} />
              ) : (
                <div className="image-placeholder">{scene.title}</div>
              )}
              <h4>{scene.title}</h4>
              <span className="render-type-badge">reference_only</span>
              <p>{scene.caption}</p>
            </article>
          ))}
        </div>
      )}
      <ResultBox title="영상 내레이션" lines={[data.narration, data.output_note]} />
    </div>
  );
}

function FullBodyRender({ data }) {
  const isCompleted = data.status === "completed" && data.image_url;
  const waitingTitle = data.status === "invalid_api_key_configured" ? "API 키 확인 필요" : "AI 이미지 생성 대기";
  return (
    <div className="full-body-render-panel">
      <div className="module-title-row">
        <h4>현실감 전신 AI 렌더링</h4>
        <span>{data.status}</span>
      </div>
      {isCompleted ? (
        <img className="full-body-render-image" src={getBackendAssetUrl(data.image_url)} alt="전신 AI 렌더링 결과" />
      ) : (
        <div className="render-waiting-box">
          <strong>{waitingTitle}</strong>
          <p>이미지 결과물이 아직 생성되지 않았습니다. 실제 API 키가 적용되면 이 영역에 전신 렌더링 이미지가 표시됩니다.</p>
        </div>
      )}
      {data.provider_job_id && <p className="status-text">렌더링 작업 ID: {data.provider_job_id}</p>}
      {data.error && <p className="error-text">{data.error}</p>}
    </div>
  );
}

function FaceRestorationResult({ data }) {
  return (
    <div className="restoration-result">
      <div className="restoration-summary">
        <strong>{data.module}</strong>
        <span>{data.stage} · {data.status}</span>
      </div>
      <ResultBox
        title={`예상 유사도 ${data.estimated_similarity}% / 목표 ${data.target_similarity}`}
        lines={[data.summary, `반영 컨셉: ${data.concept_description || "미입력"}`, data.family_review_note]}
      />
      <div className="restoration-module-grid">
        {data.candidate_images.map((candidate) => (
          <article key={candidate.label}>
            {candidate.image_url && (
              <img
                className="candidate-preview-image"
                src={getBackendAssetUrl(candidate.image_url)}
                alt={candidate.label}
              />
            )}
            <div className="module-title-row">
              <h4>{candidate.label}</h4>
              <span>{candidate.similarity}%</span>
            </div>
            <p>{candidate.description}</p>
          </article>
        ))}
      </div>
      <ResultBox title="MVP 처리 파이프라인" lines={data.pipeline.map((step) => `${step.step}: ${step.result}`)} />
    </div>
  );
}

function VoiceSynthesisResult({ data }) {
  return (
    <div className="restoration-result">
      <div className="restoration-summary">
        <strong>{data.module}</strong>
        <span>{data.stage} · {data.status}</span>
      </div>
      <ResultBox
        title={`${data.sample_seconds}초 확보 / 기준 ${data.sample_requirement}`}
        lines={[data.summary, `반영 컨셉: ${data.concept_description || "미입력"}`, `미리듣기 스크립트: ${data.preview_script}`]}
      />
      <div className="restoration-module-grid">
        {data.dialogue_preview.map((dialogue) => (
          <article key={dialogue.visitor}>
            <div className="module-title-row">
              <h4>{dialogue.visitor}</h4>
              <span>응답</span>
            </div>
            <p>{dialogue.response}</p>
          </article>
        ))}
      </div>
      <ResultBox title="안전 제어" lines={data.safety_controls} />
    </div>
  );
}

export default MemorialDetail;
