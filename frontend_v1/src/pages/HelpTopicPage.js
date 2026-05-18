import { Link, useParams } from "react-router-dom";
import { getHelpTopic } from "../data/helpTopics";
import "../App.css";

function HelpTopicPage() {
  const { topicId } = useParams();
  const topic = getHelpTopic(topicId);

  const handleSpeak = () => {
    if (!topic) return;

    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(`${topic.title}. ${topic.summary}. ${topic.detail}`);
    utterance.lang = "ko-KR";
    utterance.rate = 0.92;
    window.speechSynthesis.speak(utterance);
  };

  const handleStop = () => {
    window.speechSynthesis.cancel();
  };

  if (!topic) {
    return (
      <main className="page-shell">
        <section className="panel">
          <h1>도움말을 찾을 수 없습니다.</h1>
          <Link className="text-link" to="/">기본화면으로 이동</Link>
        </section>
      </main>
    );
  }

  return (
    <main className="page-shell">
      <section className="hero-band">
        <div>
          <p className="eyebrow">Help Detail</p>
          <h1>{topic.title}</h1>
          <p className="hero-copy">{topic.summary}</p>
        </div>
      </section>

      <section className="help-detail-layout">
        <article className="panel">
          <div className="panel-heading">
            <p className="eyebrow">Description</p>
            <h2>기능 설명</h2>
          </div>
          <p className="large-readable-text">{topic.detail}</p>
          <div className="help-actions">
            <button className="primary-button" onClick={handleSpeak}>음성으로 듣기</button>
            <button className="secondary-button" onClick={handleStop}>음성 중지</button>
            <Link className="text-link" to="/">기본화면</Link>
          </div>
        </article>

        <aside className="panel">
          <div className="panel-heading">
            <p className="eyebrow">Flow</p>
            <h2>처리 흐름</h2>
          </div>
          <ol className="step-list">
            {topic.steps.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
        </aside>
      </section>
    </main>
  );
}

export default HelpTopicPage;
