import { Link } from "react-router-dom";
import { getCurrentUser } from "../auth";
import "../App.css";

function MyPage() {
  const user = getCurrentUser();

  return (
    <main className="page-shell">
      <section className="hero-band">
        <div>
          <p className="eyebrow">My Page</p>
          <h1>마이페이지</h1>
          <p className="hero-copy">내 계정과 추모 서비스 이용 현황을 확인합니다.</p>
        </div>
      </section>

      <section className="content-grid">
        <div className="panel">
          <div className="panel-heading">
            <p className="eyebrow">Account</p>
            <h2>계정 정보</h2>
          </div>
          <dl className="detail-list">
            <div>
              <dt>이메일</dt>
              <dd>{user?.email || "로그인 전"}</dd>
            </div>
            <div>
              <dt>권한</dt>
              <dd>{user?.role || "guest"}</dd>
            </div>
          </dl>
          <Link className="text-link" to="/login">로그인 화면</Link>
        </div>

        <div className="panel">
          <div className="panel-heading">
            <p className="eyebrow">History</p>
            <h2>이용 현황</h2>
          </div>
          <div className="compact-tech-list">
            <span>추모공간 조회</span>
            <span>방문 메시지 작성</span>
            <span>사진 등록</span>
            <span>콘텐츠 생성 요청</span>
          </div>
        </div>
      </section>
    </main>
  );
}

export default MyPage;
