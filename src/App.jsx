import { BrowserRouter as Router, Routes, Route } from "react-router-dom";
import HeroMint from "./components/HeroMint";
import MyHeroes from "./components/MyHeroes";
import QuestHistory from "./components/QuestHistory";
import MyLoots from "./components/MyLoots";
import Layout from "./components/Layout";
import Marketplace from "./components/Marketplace"
import backgroundImage from "./assets/background.png";
import { WalletProvider } from "./components/WalletContext";

function App() {
  return (
    <WalletProvider>
      <div
        style={{
          minHeight: "100vh",
          backgroundImage: `url(${backgroundImage})`,
          backgroundSize: "cover",
          backgroundRepeat: "no-repeat",
          backgroundPosition: "center top",
          fontFamily: "'Cinzel', serif",
          color: "#f7fafc"
        }}
      >
        <Router>
          <Routes>
            <Route path="/" element={<Layout />}>
              <Route index element={<HeroMint />} />
              <Route path="mint" element={<HeroMint />} />
              <Route path="my-heroes" element={<MyHeroes />} />
              <Route path="history" element={<QuestHistory />} />
              <Route path="loots" element={<MyLoots />} />
              <Route path="marketplace" element={<Marketplace />} />
            </Route>
          </Routes>
        </Router>
      </div>
    </WalletProvider>
  );
}

export default App;
