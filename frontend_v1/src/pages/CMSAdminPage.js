import { useNavigate } from "react-router-dom";
import { getCurrentUser, logoutUser } from "../auth";
import "../App.css";

const cmsMenus = [
  {
    title: "대시보드",
    description: "운영 현황, 신규 추모공간, 미처리 요청, 시스템 알림을 확인합니다.",
    metrics: ["운영 현황", "신규 게시물", "미처리 문의", "시스템 알림"],
  },
  {
    title: "추모공간 관리",
    description: "추모공간 목록, 상세 정보, 대표사진 등록 상태, 수정이력을 관리합니다.",
    metrics: ["목록 조회", "상세 확인", "수정이력", "대표사진"],
  },
  {
    title: "콘텐츠 관리",
    description: "도움말, 공지, FAQ, AI 추모 콘텐츠 샘플을 관리합니다.",
    metrics: ["도움말", "공지사항", "FAQ", "AI 콘텐츠"],
  },
  {
    title: "회원 및 권한",
    description: "관리자와 일반 사용자 권한, 접속 상태, 개인정보 암호화 적용 상태를 확인합니다.",
    metrics: ["관리자", "일반 사용자", "권한", "AES-256"],
  },
  {
    title: "통계 및 로그",
    description: "접속 통계, 콘텐츠 조회수, 검색 키워드, 운영 로그를 확인합니다.",
    metrics: ["접속 통계", "조회수", "검색어", "운영 로그"],
  },
];

function CMSAdminPage() {
  const navigate = useNavigate();
  const user = getCurrentUser();

  const handleLogout = () => {
    logoutUser();
    navigate("/login", { replace: true });
  };

  return (
    <main className="admin-shell">
      <aside className="admin-sidebar">
        <div>
          <p className="eyebrow">eruso CMS</p>
          <h1>디지털 추모서비스 관리자</h1>
        </div>

        <nav>
          {cmsMenus.map((menu) => (
            <a href={`#${menu.title}`} key={menu.title}>{menu.title}</a>
          ))}
        </nav>
      </aside>

      <section className="admin-main">
        <div className="admin-header">
          <div>
            <p className="eyebrow">SSO Login</p>
            <h2>독립 운영 CMS</h2>
            <p>
              메인 서비스 로그인 정보를 기반으로 SSO 접속된 관리자 화면입니다. 사용자 추모 화면과 분리된 새 창에서 운영됩니다.
            </p>
          </div>
          <div className="admin-account">
            <span>{user?.email}</span>
            <button className="secondary-button small-button" onClick={handleLogout}>로그아웃</button>
          </div>
        </div>

        <div className="admin-grid">
          {cmsMenus.map((menu) => (
            <article className="admin-card" id={menu.title} key={menu.title}>
              <div className="panel-heading">
                <p className="eyebrow">CMS Menu</p>
                <h3>{menu.title}</h3>
              </div>
              <p>{menu.description}</p>
              <div className="admin-pill-list">
                {menu.metrics.map((metric) => (
                  <span key={metric}>{metric}</span>
                ))}
              </div>
            </article>
          ))}
        </div>
      </section>
    </main>
  );
}

export default CMSAdminPage;
