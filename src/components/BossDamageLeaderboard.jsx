import { useEffect, useState } from "react";
import { ethers } from "ethers";
import bossAbi from "../abi/BossRaid.json";
import { useWallet } from "./WalletContext";
import "./QuestHistory.css"; // ✅ Reuse same styling

const BOSS_CONTRACT       = import.meta.env.VITE_BOSS_CONTRACT;
const HERO_NFT_ADDRESS    = import.meta.env.VITE_HERO_NFT_ADDRESS;
const DUNGEON_CONTRACT    = import.meta.env.VITE_DUNGEON_CONTRACT;
const LOOT_CONTRACT       = import.meta.env.VITE_LOOT_CONTRACT;
const MARKETPLACE_ADDRESS = import.meta.env.VITE_MARKETPLACE_ADDRESS;
const ARENA_ADDRESS       = import.meta.env.VITE_ARENA_ADDRESS;// Replace with actual

export default function BossDamageLeaderboard() {
  const { walletAddress } = useWallet();
  const [loading, setLoading] = useState(false);
  const [leaderboard, setLeaderboard] = useState([]);

  const fetchLeaderboard = async () => {
    if (!walletAddress) return;
    setLoading(true);

    try {
      const provider = new ethers.BrowserProvider(window.okxwallet);
      const contract = new ethers.Contract(BOSS_CONTRACT, bossAbi.abi, provider);

      const count = await contract.getAttackerCount();
      const addresses = await Promise.all(
        [...Array(Number(count)).keys()].map((i) => contract.getAttackerAt(i))
      );

      const entries = await Promise.all(
        addresses.map(async (addr) => {
          const dmg = await contract.playerDamage(addr);
          return { addr, damage: parseInt(dmg) };
        })
      );

      const sorted = entries.sort((a, b) => b.damage - a.damage);
      setLeaderboard(sorted);
    } catch (err) {
      console.error("Error loading leaderboard:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!walletAddress) return;
    fetchLeaderboard();
  }, [walletAddress]);

  return (
    <div className="quest-history-container">
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <h2 className="history-heading">🏆 Boss Damage Leaderboard</h2>
        <button className="glow-button" onClick={fetchLeaderboard}>🔄 Refetch</button>
      </div>

      {loading && <p>Loading leaderboard...</p>}
      {!loading && leaderboard.length === 0 && <p>No attacks recorded yet.</p>}

      {!loading && leaderboard.length > 0 && (
        <div className="history-scroll-wrapper">
          <div className="history-table-wrapper">
            <table className="history-table">
              <thead>
                <tr>
                  <th>Rank</th>
                  <th>Address</th>
                  <th>Total Damage</th>
                </tr>
              </thead>
              <tbody>
                {leaderboard.map((entry, idx) => (
                  <tr key={idx}>
                    <td>#{idx + 1}</td>
                    <td>{entry.addr.slice(0, 6)}...{entry.addr.slice(-4)}</td>
                    <td>{entry.damage}</td>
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