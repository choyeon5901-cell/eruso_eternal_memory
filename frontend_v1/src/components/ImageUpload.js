import { useState } from "react";
import { uploadRoomImage } from "../api/memorialRoomApi";

function ImageUpload({ roomId, authentication, onSuccess }) {
  const [file, setFile] = useState(null);
  const [uploading, setUploading] = useState(false);

  const handleUpload = async () => {
    if (!roomId) {
      alert("추모공간 정보를 찾을 수 없습니다.");
      return;
    }

    if (!file) {
      alert("등록할 이미지를 선택해 주세요.");
      return;
    }

    if (!authentication?.actorUserId || !authentication?.actorVerificationCode || !authentication?.actorVerificationConfirmed) {
      alert("인증확인 전입니다. 인증번호 발송 후 수신번호를 입력하고 인증확인 버튼을 눌러 주세요.");
      return;
    }

    try {
      setUploading(true);
      const res = await uploadRoomImage(roomId, file, authentication);
      alert(`변경이력 ${res.data.scheduled_sms_change_count || 0}건이 저장되었고, 사용자별 익일 SMS 발송 예약도 내부 등록되었습니다.`);
      if (onSuccess) await onSuccess();
      setFile(null);
    } catch (err) {
      console.error("이미지 업로드 오류:", err);
      alert("이미지 업로드에 실패했습니다.");
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="upload-form">
      <label className="file-input">
        <span>이미지 선택</span>
        <input type="file" accept="image/*" onChange={(e) => setFile(e.target.files?.[0] || null)} />
      </label>
      {file && <p className="status-text">선택한 파일: {file.name}</p>}
      <button className="secondary-button" onClick={handleUpload} disabled={uploading}>
        {uploading ? "등록 중..." : "대표사진 등록"}
      </button>
    </div>
  );
}

export default ImageUpload;
