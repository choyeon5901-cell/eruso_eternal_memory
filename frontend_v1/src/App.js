import { BrowserRouter as Router, Routes, Route } from "react-router-dom";

import MemorialRoomPage from "./pages/MemorialRoomPage";
import MemorialDetail from "./pages/MemorialDetail";
import CMSAdminPage from "./pages/CMSAdminPage";
import LoginPage from "./pages/LoginPage";
import SignupPage from "./pages/SignupPage";
import MyPage from "./pages/MyPage";
import FindAccountPage from "./pages/FindAccountPage";
import HelpTopicPage from "./pages/HelpTopicPage";
import ProtectedAdminRoute from "./components/ProtectedAdminRoute";

function App() {
  return (
    <Router>
      <Routes>
        <Route path="/" element={<MemorialRoomPage />} />
        <Route path="/memorial/:id" element={<MemorialDetail />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/signup" element={<SignupPage />} />
        <Route path="/mypage" element={<MyPage />} />
        <Route path="/find-account" element={<FindAccountPage />} />
        <Route path="/help/:topicId" element={<HelpTopicPage />} />
        <Route path="/cms" element={<ProtectedAdminRoute><CMSAdminPage /></ProtectedAdminRoute>} />
        <Route path="/admin" element={<ProtectedAdminRoute><CMSAdminPage /></ProtectedAdminRoute>} />
      </Routes>
    </Router>
  );
}

export default App;
