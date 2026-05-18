import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { createRoom, deleteRoom, getRooms } from "../api/memorialRoomApi";
import { getCurrentUser, isAdmin, logoutUser } from "../auth";
import { helpTopics } from "../data/helpTopics";
import { getBackendAssetUrl } from "../config";
import "../App.css";

function MemorialRoomPage() {
  const navigate = useNavigate();
  const [rooms, setRooms] = useState([]);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [deceasedName, setDeceasedName] = useState("");
  const [memorialName, setMemorialName] = useState("");
  const [imageStatus, setImageStatus] = useState("all");
  const [selectedRoom, setSelectedRoom] = useState(null);
  const [errorMessage, setErrorMessage] = useState("");
  const [currentUser, setCurrentUser] = useState(() => getCurrentUser());

  useEffect(() => {
    const syncUser = () => setCurrentUser(getCurrentUser());
    window.addEventListener("pageshow", syncUser);
    window.addEventListener("focus", syncUser);
    return () => {
      window.removeEventListener("pageshow", syncUser);
      window.removeEventListener("focus", syncUser);
    };
  }, []);

  const buildConditions = useCallback((conditions = {}) => {
    const user = getCurrentUser();
    return {
      deceased_name: deceasedName,
      memorial_name: memorialName,
      image_status: imageStatus,
      current_user_id: user?.id || "",
      current_user_role: isAdmin(user) ? "admin" : "user",
      ...conditions,
    };
  }, [deceasedName, imageStatus, memorialName]);

  const fetchRooms = useCallback(async (conditions = {}) => {
    try {
      const res = await getRooms(buildConditions(conditions));
      setRooms([...res.data]);
      setErrorMessage("");
    } catch (err) {
      console.error("추모공간 목록 조회 오류:", err);
      setErrorMessage("추모공간 목록을 불러오지 못했습니다.");
    }
  }, [buildConditions]);

  useEffect(() => {
    fetchRooms({ deceased_name: "", memorial_name: "", image_status: "all" });
  }, [fetchRooms, currentUser?.id, currentUser?.role]);

  const handleSearch = () => fetchRooms();

  const handleReset = () => {
    setDeceasedName("");
    setMemorialName("");
    setImageStatus("all");
    fetchRooms({ deceased_name: "", memorial_name: "", image_status: "all" });
  };

  const handleCreate = async () => {
    const user = getCurrentUser();
    if (!user) {
      alert("추모공간을 만들려면 로그인이 필요합니다.");
      navigate("/login");
      return;
    }

    if (!title.trim()) {
      alert("추모공간명을 입력해 주세요.");
      return;
    }

    if (!description.trim()) {
      alert("고인성함 또는 설명을 입력해 주세요.");
      return;
    }

    try {
      await createRoom({ title, description, ownerUserId: user.id });
      await fetchRooms();
      setTitle("");
      setDescription("");
    } catch (err) {
      console.error("추모공간 생성 오류:", err);
      alert("추모공간 생성에 실패했습니다.");
    }
  };

  const handleDelete = async (event, id) => {
    event.stopPropagation();
    if (!window.confirm("이 추모공간을 삭제할까요?")) return;

    try {
      await deleteRoom(id);
      await fetchRooms();
    } catch (err) {
      console.error("추모공간 삭제 오류:", err);
      alert("추모공간 삭제에 실패했습니다.");
    }
  };

  const handleLogout = () => {
    logoutUser();
    setCurrentUser(null);
    navigate("/login", { replace: true });
  };

  const openCms = () => {
    window.open("/cms?sso=local", "_blank", "noopener,noreferrer");
  };

  const listTitle = currentUser && !isAdmin(currentUser) ? "내가 등록한 추모공간" : "추모공간 목록 조회";

  return (
    <main className="page-shell">
      <header className="top-nav">
        <Link className="brand-link" to="/">eruso-디지털 추모서비스입니다.</Link>
        <nav>
          {currentUser ? (
            <>
              {isAdmin(currentUser) && <button className="nav-button" type="button" onClick={openCms}>CMS</button>}
              <button className="nav-button" type="button" onClick={handleLogout}>로그아웃</button>
            </>
          ) : (
            <>
              <Link to="/login">로그인</Link>
              <Link to="/signup">회원가입</Link>
              <Link to="/find-account">ID/PW찾기</Link>
            </>
          )}
          <Link to="/mypage">마이페이지</Link>
        </nav>
      </header>

      <section className="hero-band">
        <div>
          <p className="eyebrow">Digital Memorial Service</p>
          <h1>디지털 추모 공간 관리</h1>
          <p className="hero-copy">
            로그인한 사용자는 본인이 등록한 추모공간만 조회하고, 관리자는 전체 추모공간을 확인합니다.
          </p>
          <div className="security-badge">개인정보 AES-256 암호화 적용</div>
        </div>
      </section>

      <section className="content-grid">
        <div className="panel">
          <div className="panel-heading">
            <p className="eyebrow">Create</p>
            <h2>추모공간 만들기</h2>
          </div>
          <div className="form-row">
            <input aria-label="추모공간명" placeholder="추모공간명" value={title} onChange={(e) => setTitle(e.target.value)} />
            <input aria-label="고인성함 또는 설명" placeholder="고인성함 또는 짧은 설명" value={description} onChange={(e) => setDescription(e.target.value)} />
            <button className="primary-button" onClick={handleCreate}>생성</button>
          </div>
        </div>

        <div className="panel">
          <div className="panel-heading">
            <p className="eyebrow">Help</p>
            <h2>도와주세요</h2>
          </div>
          <div className="help-topic-list">
            {helpTopics.map((topic) => (
              <button className="help-topic-card" key={topic.id} onClick={() => navigate(`/help/${topic.id}`)}>
                <strong>{topic.title}</strong>
                <span>{topic.summary}</span>
              </button>
            ))}
          </div>
        </div>
      </section>

      <section className="room-section">
        <div className="section-heading">
          <p className="eyebrow">Search</p>
          <h2>{listTitle}</h2>
        </div>

        <div className="search-panel wide-search-panel">
          <input aria-label="고인성함" placeholder="고인성함" value={deceasedName} onChange={(e) => setDeceasedName(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") handleSearch(); }} />
          <input aria-label="추모공간명" placeholder="추모공간명" value={memorialName} onChange={(e) => setMemorialName(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") handleSearch(); }} />
          <select aria-label="대표사진 등록 상태" value={imageStatus} onChange={(e) => setImageStatus(e.target.value)}>
            <option value="all">전체</option>
            <option value="with_image">대표사진 있음</option>
            <option value="without_image">대표사진 없음</option>
          </select>
          <button className="primary-button" onClick={handleSearch}>조회</button>
          <button className="secondary-button" onClick={handleReset}>초기화</button>
        </div>

        {errorMessage && <p className="status-text">{errorMessage}</p>}

        <div className="table-shell">
          <table className="room-table">
            <thead>
              <tr>
                <th>ID</th>
                <th>추모공간명</th>
                <th>고인성함/설명</th>
                <th>대표사진</th>
                <th>팝업조회</th>
                <th>관리</th>
              </tr>
            </thead>
            <tbody>
              {rooms.map((room) => (
                <tr key={room.id} onClick={() => navigate(`/memorial/${room.id}`)}>
                  <td>{room.id}</td>
                  <td>{room.title}</td>
                  <td>{room.description}</td>
                  <td>{room.image_url ? "등록" : "미등록"}</td>
                  <td>
                    <button className="secondary-button small-button" onClick={(event) => { event.stopPropagation(); setSelectedRoom(room); }}>보기</button>
                  </td>
                  <td>
                    <button className="danger-button small-button" onClick={(event) => handleDelete(event, room.id)}>삭제</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {rooms.length === 0 && !errorMessage && (
          <p className="status-text">{currentUser && !isAdmin(currentUser) ? "내가 등록한 추모공간이 없습니다." : "조회된 추모공간이 없습니다."}</p>
        )}
      </section>

      {selectedRoom && <RoomPreviewModal room={selectedRoom} onClose={() => setSelectedRoom(null)} />}
    </main>
  );
}

function getImageSrc(imageUrl) {
  return getBackendAssetUrl(imageUrl);
}

function RoomPreviewModal({ room, onClose }) {
  return (
    <div className="modal-backdrop" role="presentation" onClick={onClose}>
      <section className="modal-panel" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
        <div className="modal-heading">
          <div>
            <p className="eyebrow">Popup View</p>
            <h2>{room.title}</h2>
          </div>
          <button className="secondary-button small-button" onClick={onClose}>닫기</button>
        </div>
        {room.image_url ? (
          <img className="modal-image" src={getImageSrc(room.image_url)} alt={`${room.title} 대표 이미지`} />
        ) : (
          <div className="modal-image image-placeholder">대표사진 미등록</div>
        )}
        <dl className="detail-list">
          <div><dt>ID</dt><dd>{room.id}</dd></div>
          <div><dt>고인성함/설명</dt><dd>{room.description}</dd></div>
          <div><dt>대표사진</dt><dd>{room.image_url ? "등록됨" : "미등록"}</dd></div>
        </dl>
      </section>
    </div>
  );
}

export default MemorialRoomPage;
