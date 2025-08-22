import { useEffect, useState } from "react";
import { ethers, formatEther } from "ethers";
import arenaAbi from "../abi/PvPArena.json";
import "./QuestHistory.css"; // ✅ reuse your styled table

const BOSS_CONTRACT       = import.meta.env.VITE_BOSS_CONTRACT;
const HERO_NFT_ADDRESS    = import.meta.env.VITE_HERO_NFT_ADDRESS;
const DUNGEON_CONTRACT    = import.meta.env.VITE_DUNGEON_CONTRACT;
const LOOT_CONTRACT       = import.meta.env.VITE_LOOT_CONTRACT;
const MARKETPLACE_ADDRESS = import.meta.env.VITE_MARKETPLACE_ADDRESS;
const ARENA_ADDRESS       = import.meta.env.VITE_ARENA_ADDRESS;

export default function PvPMatchHistory() {
  const [loading, setLoading] = useState(false);
  const [resolvedMatches, setResolvedMatches] = useState([]);

  const fetchHistory = async () => {
    setLoading(true);
    try {
      const provider = new ethers.BrowserProvider(window.okxwallet);
      const arena = new ethers.Contract(ARENA_ADDRESS, arenaAbi.abi, provider);

      const [matches, ids] = await arena.getResolvedMatches();

      const formatted = matches.map((m, i) => ({
        id: ids[i].toString(),
        player1: m.player1,
        hero1: m.hero1.toString(),
        player2: m.player2,
        hero2: m.hero2.toString(),
        stake: formatEther(m.stake),
        winner: m.winner,
      }));

      setResolvedMatches(formatted.reverse());
    } catch (err) {
      console.error("Failed to fetch PvP history:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchHistory();
  }, []);

  return (
    <div className="quest-history-container">
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <h2 className="history-heading">⚔️ PvP Match History</h2>
        <button className="glow-button" onClick={fetchHistory}>🔄 Refetch</button>
      </div>

      {loading && <p>Loading match history...</p>}
      {!loading && resolvedMatches.length === 0 && <p>No resolved matches yet.</p>}

      {!loading && resolvedMatches.length > 0 && (
        <div className="history-scroll-wrapper">
          <div className="history-table-wrapper">
            <table className="history-table">
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Player 1</th>
                  <th>Hero 1</th>
                  <th>Player 2</th>
                  <th>Hero 2</th>
                  <th>Stake (AVAX)</th>
                  <th>Winner</th>
                </tr>
              </thead>
              <tbody>
                {resolvedMatches.map((m, idx) => (
                  <tr key={idx}>
                    <td>{m.id}</td>
                    <td>{m.player1.slice(0, 6)}...{m.player1.slice(-4)}</td>
                    <td>#{m.hero1}</td>
                    <td>{m.player2.slice(0, 6)}...{m.player2.slice(-4)}</td>
                    <td>#{m.hero2}</td>
                    <td>{m.stake}</td>
                    <td style={{ color: m.winner === m.player1 ? "#00ff88" : "#ff4444" }}>
                      {m.winner.slice(0, 6)}...{m.winner.slice(-4)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
