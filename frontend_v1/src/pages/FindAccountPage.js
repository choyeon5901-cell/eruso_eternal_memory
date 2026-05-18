import { Link } from "react-router-dom";
import { findLoginId, findPassword } from "../api/authApi";
import "../App.css";

function FindAccountPage() {
  const handleFindId = async (event) => {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);

    try {
      const res = await findLoginId({
        name: formData.get("name"),
        phone: formData.get("phone"),
      });
      alert(`가입된 아이디는 ${res.data.login_id} 입니다.`);
    } catch (error) {
      alert(error.response?.data?.detail || "일치하는 가입 정보를 찾을 수 없습니다.");
    }
  };

  const handleFindPassword = async (event) => {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);

    try {
      const res = await findPassword({
        loginId: formData.get("loginId"),
        name: formData.get("name"),
        phone: formData.get("phone"),
      });
      alert(`${res.data.message} 임시 비밀번호는 ${res.data.temporary_password} 입니다.`);
    } catch (error) {
      alert(error.response?.data?.detail || "일치하는 가입 정보를 찾을 수 없습니다.");
    }
  };

  return (
    <main className="auth-shell">
      <section className="auth-panel">
        <p className="eyebrow">Account Help</p>
        <h1>ID/PW 찾기</h1>
        <p>회원가입 시 등록한 이름과 휴대폰번호로 아이디를 찾고, 패스워드를 임시 발급합니다.</p>

        <form className="auth-form" onSubmit={handleFindId}>
          <label>이름<input name="name" placeholder="이름" required /></label>
          <label>휴대폰번호<input name="phone" placeholder="010-0000-0000" required /></label>
          <button className="primary-button" type="submit">아이디 찾기</button>
        </form>

        <hr className="form-divider" />

        <form className="auth-form" onSubmit={handleFindPassword}>
          <label>아이디<input name="loginId" placeholder="아이디" required /></label>
          <label>이름<input name="name" placeholder="이름" required /></label>
          <label>휴대폰번호<input name="phone" placeholder="010-0000-0000" required /></label>
          <button className="secondary-button" type="submit">임시 패스워드 발급</button>
        </form>

        <div className="auth-links">
          <Link className="text-link" to="/login">로그인</Link>
          <Link className="text-link" to="/signup">회원가입</Link>
        </div>
      </section>
    </main>
  );
}

export default FindAccountPage;
