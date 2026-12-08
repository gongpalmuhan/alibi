import { Link, Route, Routes } from "react-router-dom";

import { HomePage } from "./pages/HomePage";
import { RoomPage } from "./pages/RoomPage";

const NotFoundPage = () => (
  <main className="page narrow">
    <section className="panel center">
      <h1 className="title">길을 잃었어요</h1>
      <p className="muted">찾는 페이지가 없어요.</p>
      <Link className="button" to="/">
        처음으로
      </Link>
    </section>
  </main>
);

export const App = () => (
  <Routes>
    <Route path="/" element={<HomePage />} />
    <Route path="/room/:code" element={<RoomPage />} />
    <Route path="*" element={<NotFoundPage />} />
  </Routes>
);
