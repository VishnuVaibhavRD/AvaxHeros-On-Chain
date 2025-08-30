import { BrowserRouter as Router, Routes, Route } from "react-router-dom";
import HeroMint from "./components/HeroMint";
import MyHeroes from "./components/MyHeroes";
import QuestHistory from "./components/QuestHistory";
import MyLoots from "./components/MyLoots";
import Layout from "./components/Layout";
import Marketplace from "./components/Marketplace"
import PvPArena from "./components/PvPArena";
import BossRaid from './components/BossRaid';
import backgroundImage from "./assets/background.png";
import BossDamageLeaderboard from "./components/BossDamageLeaderboard";
import PvPMatchHistory from "./components/PvPMatchHistory";
import Forge from "./components/Forge";
import LootAdminPanel from "./components/LootAdminPanel";
import ZeroXGaslessDashboard from "./components/0xGaslessDashboard";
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
      <Route path="arena" element={<PvPArena />} />
      <Route path="boss-raid" element={<BossRaid />} />
      <Route path="boss-leaderboard" element={<BossDamageLeaderboard />} />
      <Route path="pvp-history" element={<PvPMatchHistory />} />
      <Route path="forge" element={<Forge />} />
      <Route path="admin" element={<LootAdminPanel />} />
      <Route path="0xgasless" element={<ZeroXGaslessDashboard />} />
    </Route>
  </Routes>
        </Router>
      </div>
    </WalletProvider>
  );
}

export default App;
