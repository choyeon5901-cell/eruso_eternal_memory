import { Link, useNavigate } from "react-router-dom";
import { signupUser } from "../api/authApi";
import { loginUser } from "../auth";
import "../App.css";

function SignupPage() {
  const navigate = useNavigate();

  const handleSubmit = async (event) => {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);

    try {
      const user = await signupUser({
        loginId: formData.get("loginId"),
        password: formData.get("password"),
        passwordConfirm: formData.get("passwordConfirm"),
        name: formData.get("name"),
        phone: formData.get("phone"),
        email: formData.get("email"),
        provider: formData.get("provider"),
        providerId: formData.get("providerId"),
        userType: formData.get("userType"),
        verificationLevel: formData.get("verificationLevel"),
        relationToDeceased: formData.get("relationToDeceased"),
      });
      loginUser(user);
      alert("회원가입이 완료되었습니다.");
      navigate("/", { replace: true });
    } catch (error) {
      alert(error.response?.data?.detail || "회원가입 처리 중 오류가 발생했습니다.");
    }
  };

  return (
    <main className="auth-shell">
      <section className="auth-panel">
        <p className="eyebrow">eruso-디지털 추모서비스입니다.</p>
        <h1>회원가입</h1>
        <p>추모관 개설과 관리는 관계 확인이 필요합니다. 개인정보는 AES-256으로 암호화 저장됩니다.</p>

        <form className="auth-form" onSubmit={handleSubmit}>
          <label>아이디<input name="loginId" placeholder="로그인 아이디" required /></label>
          <label>패스워드<input name="password" type="password" placeholder="10자 이상 권장" required /></label>
          <label>패스워드 확인<input name="passwordConfirm" type="password" placeholder="패스워드 확인" required /></label>
          <label>이름<input name="name" placeholder="이름" required /></label>
          <label>휴대폰번호<input name="phone" placeholder="010-0000-0000" required /></label>
          <label>이메일<input name="email" type="email" placeholder="이메일" required /></label>
          <label>
            사용자 유형
            <select name="userType" defaultValue="visitor">
              <option value="visitor">일반 방문자</option>
              <option value="memorial_owner">추모관 관리자</option>
              <option value="family_member">유족 멤버</option>
              <option value="partner">파트너</option>
            </select>
          </label>
          <label>
            고인과의 관계
            <select name="relationToDeceased" defaultValue="guest">
              <option value="spouse">배우자</option>
              <option value="child">자녀</option>
              <option value="parent">부모</option>
              <option value="sibling">형제</option>
              <option value="relative">친지</option>
              <option value="guest">지인/방문객</option>
            </select>
          </label>
          <label>
            인증 단계
            <select name="verificationLevel" defaultValue="level1_view">
              <option value="level1_view">Level 1 기본 인증</option>
              <option value="level2_edit">Level 2 강화 인증</option>
              <option value="level3_critical">Level 3 핵심 인증</option>
            </select>
          </label>
          <label>가입경로<input name="provider" placeholder="local" defaultValue="local" required /></label>
          <label>가입경로 식별값<input name="providerId" placeholder="미입력 시 아이디와 동일하게 저장" /></label>
          <button className="primary-button" type="submit">가입하기</button>
        </form>

        <div className="auth-links">
          <Link className="text-link" to="/login">로그인</Link>
          <Link className="text-link" to="/">추모관 둘러보기</Link>
        </div>
      </section>
    </main>
  );
}

export default SignupPage;
