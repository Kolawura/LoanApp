import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import ApplyPage from "./features/loan-app/ApplyPage";

/**
 * Minimal root — the loan application feature owns everything past this
 * point. If you add more features later (dashboard, auth, etc.), they get
 * their own <Route> here and their own folder under src/features/.
 */
export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Navigate to="/apply" replace />} />
        <Route path="/apply" element={<ApplyPage />} />
      </Routes>
    </BrowserRouter>
  );
}
