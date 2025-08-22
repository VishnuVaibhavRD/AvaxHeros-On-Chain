import { useEffect, useState } from "react";
import { ethers } from "ethers";
import dungeonAbi from "../abi/DungeonQuest.json";
import { useWallet } from "../components/WalletContext";
import "./QuestHistory.css";

const BOSS_CONTRACT       = import.meta.env.VITE_BOSS_CONTRACT;
const HERO_NFT_ADDRESS    = import.meta.env.VITE_HERO_NFT_ADDRESS;
const DUNGEON_CONTRACT    = import.meta.env.VITE_DUNGEON_CONTRACT;
const LOOT_CONTRACT       = import.meta.env.VITE_LOOT_CONTRACT;
const MARKETPLACE_ADDRESS = import.meta.env.VITE_MARKETPLACE_ADDRESS;
const ARENA_ADDRESS       = import.meta.env.VITE_ARENA_ADDRESS;

export default function QuestHistory() {
  const { walletAddress, questHistory, setQuestHistory } = useWallet();
  const [loading, setLoading] = useState(false);

  const loadHistory = async () => {
  if (!walletAddress) return;

  try {
    setLoading(true);
    const provider = new ethers.BrowserProvider(window.okxwallet);
    const signer = await provider.getSigner();

    const contract = new ethers.Contract(DUNGEON_CONTRACT, dungeonAbi.abi, signer);
    const historyData = await contract.getQuestHistory(walletAddress);

    const parsed = historyData.map((q) => ({
      tokenId: Number(q.tokenId),
      outcome: q.outcome,
      reward: ethers.formatEther(q.reward),
      timestamp: new Date(Number(q.timestamp) * 1000).toLocaleString(),
      rawTimestamp: Number(q.timestamp), // ⬅️ For sorting
    }));

    // ✅ Sort in descending order by timestamp (newest first)
    parsed.sort((a, b) => b.rawTimestamp - a.rawTimestamp);

    setQuestHistory(parsed);
  } catch (err) {
    console.error("Failed to load history:", err);
  } finally {
    setLoading(false);
  }
};

  useEffect(() => {
    if (!walletAddress || questHistory) return;
    loadHistory();
  }, [walletAddress]);

  return (
    <div className="quest-history-container">
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <h2 className="history-heading">🧾 My Quest History</h2>
        <button className="glow-button" onClick={loadHistory}>🔄 Refetch</button>
      </div>

      {loading && <p>Loading quest history...</p>}
      {!loading && (!questHistory || questHistory.length === 0) && <p>No quests yet.</p>}

      {!loading && questHistory && questHistory.length > 0 && (
        <div className="history-scroll-wrapper">
          <div className="history-table-wrapper">
            <table className="history-table">
              <thead>
                <tr>
                  <th>NFT ID</th>
                  <th>Outcome</th>
                  <th>Reward (AVAX)</th>
                  <th>Time</th>
                </tr>
              </thead>
              <tbody>
                {questHistory.map((q, idx) => (
                  <tr key={idx}>
                    <td>{q.tokenId}</td>
                    <td>{q.outcome}</td>
                    <td>{q.reward}</td>
                    <td>{new Date(q.rawTimestamp * 1000).toLocaleString()}</td>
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
