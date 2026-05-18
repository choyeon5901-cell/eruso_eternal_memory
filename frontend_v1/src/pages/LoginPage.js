import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { loginWithPassword } from "../api/authApi";
import { getCurrentUser, loginUser } from "../auth";
import "../App.css";

const userTypes = [
  ["일반 방문자", "추모관 조회, 헌화, 추모글 작성"],
  ["추모관 관리자", "추모관 개설/편집, 유족 초대, 결제"],
  ["유족 멤버", "초대 코드 기반 가입, 콘텐츠 업로드"],
  ["파트너", "장례식장/상조회사 B2B 관리"],
  ["eruso Staff", "백오피스, SSO, 2FA"],
];

const authLevels = [
  ["Level 1", "기본 인증", "조회, 헌화, 방명록"],
  ["Level 2", "강화 인증", "정보 수정, 사진/영상 업로드"],
  ["Level 3", "핵심 인증", "신규 개설, 결제, 폐쇄"],
  ["Level 4", "위임 인증", "디지털 유산 관리 인계"],
];

function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const reason = location.state?.reason;
  const [userId, setUserId] = useState("");
  const [password, setPassword] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (getCurrentUser()) {
      navigate("/", { replace: true });
    }
  }, [navigate]);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setIsSubmitting(true);

    try {
      const user = await loginWithPassword({ userId: userId.trim(), password });
      loginUser(user);
      navigate("/", { replace: true });
    } catch {
      window.alert("올바른 사용자의 아이디와 패스워드를 입력해 주세요.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const showPoCNotice = (label) => {
    window.alert(`${label} 연동은 PoC 화면 구성으로 반영되어 있습니다. 실제 운영 시 OAuth/SMS 인증 모듈을 연결합니다.`);
  };

  return (
    <main className="auth-shell">
      <section className="auth-panel auth-panel-wide">
        <div className="login-hero-copy">
          <p className="eyebrow">eruso</p>
          <h1>소중한 기억을 영원히</h1>
          <p>고인의 데이터와 유족의 개인정보를 보호하면서, 고령자도 쉽게 사용할 수 있는 로그인 흐름입니다.</p>
        </div>

        <div className="social-login-stack">
          <button className="kakao-button" type="button" onClick={() => showPoCNotice("카카오 로그인")}>카카오로 시작하기</button>
          <button className="naver-button" type="button" onClick={() => showPoCNotice("네이버 로그인")}>네이버로 시작하기</button>
          <button className="phone-button" type="button" onClick={() => showPoCNotice("휴대폰 번호 인증")}>휴대폰 번호로 시작</button>
        </div>

        <div className="divider-text">또는</div>

        {reason === "login_required" && <p className="error-text">로그인이 필요합니다.</p>}
        {reason === "admin_required" && <p className="error-text">CMS는 관리자 권한만 접근할 수 있습니다.</p>}

        <form className="auth-form" onSubmit={handleSubmit}>
          <label>아이디<input name="userId" placeholder="아이디 입력" value={userId} onChange={(event) => setUserId(event.target.value)} required /></label>
          <label>패스워드<input name="password" type="password" placeholder="패스워드 입력" value={password} onChange={(event) => setPassword(event.target.value)} required /></label>
          <button className="primary-button" type="submit" disabled={isSubmitting}>{isSubmitting ? "로그인 중..." : "이메일 계정으로 로그인"}</button>
        </form>

        <div className="auth-links">
          <Link className="text-link" to="/signup">처음 방문하셨나요? 회원가입</Link>
          <Link className="text-link" to="/find-account">휴대폰으로 다시 받기</Link>
          <Link className="text-link" to="/">추모관 둘러보기</Link>
        </div>

        <section className="auth-info-section">
          <h2>역할 기반 로그인</h2>
          <div className="auth-info-grid">
            {userTypes.map(([title, description]) => (
              <article key={title}><strong>{title}</strong><span>{description}</span></article>
            ))}
          </div>
        </section>

        <section className="auth-info-section">
          <h2>차등 인증 정책</h2>
          <div className="auth-level-list">
            {authLevels.map(([level, title, description]) => (
              <article key={level}><b>{level}</b><strong>{title}</strong><span>{description}</span></article>
            ))}
          </div>
        </section>
      </section>
    </main>
  );
}

export default LoginPage;
