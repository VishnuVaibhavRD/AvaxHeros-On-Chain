import { useEffect, useState } from "react";
import { ethers } from "ethers";
import dungeonAbi from "../abi/DungeonQuest.json";
import { useWallet } from "./WalletContext";
import "./AdminPanel.css";

const DUNGEON_CONTRACT = "0x095a36850904E4f35C37F45b01D8b6651044d276";

export default function LootAdminPanel() {
  const { walletAddress } = useWallet();
  const [isOwner, setIsOwner] = useState(false);
  const [questPrice, setQuestPrice] = useState("");
  const [lootUri, setLootUri] = useState("");
  const [lootType, setLootType] = useState("sword");
  const [status, setStatus] = useState("");
  const [lootPool, setLootPool] = useState([]);

  useEffect(() => {
    if (walletAddress) {
      checkIsOwner();
      fetchLootPool();
    }
  }, [walletAddress]);

  const checkIsOwner = async () => {
    try {
      const provider = new ethers.BrowserProvider(window.okxwallet);
      const signer = await provider.getSigner();
      const contract = new ethers.Contract(DUNGEON_CONTRACT, dungeonAbi.abi, signer);
      const owner = await contract.owner();
      setIsOwner(owner.toLowerCase() === walletAddress.toLowerCase());
    } catch (err) {
      console.error("Owner check failed:", err);
    }
  };

  const fetchLootPool = async () => {
    try {
      const provider = new ethers.BrowserProvider(window.okxwallet);
      const signer = await provider.getSigner();
      const contract = new ethers.Contract(DUNGEON_CONTRACT, dungeonAbi.abi, signer);
      const result = await contract.getLootPool();
      setLootPool(result);
    } catch (err) {
      console.error("Failed to fetch loot pool:", err);
    }
  };

  const updateQuestPrice = async () => {
    try {
      const provider = new ethers.BrowserProvider(window.okxwallet);
      const signer = await provider.getSigner();
      const contract = new ethers.Contract(DUNGEON_CONTRACT, dungeonAbi.abi, signer);
      const tx = await contract.updateQuestPrice(ethers.parseEther(questPrice));
      await tx.wait();
      setStatus("✅ Quest price updated!");
    } catch {
      setStatus("❌ Failed to update price");
    }
  };

  const addLoot = async () => {
    try {
      const provider = new ethers.BrowserProvider(window.okxwallet);
      const signer = await provider.getSigner();
      const contract = new ethers.Contract(DUNGEON_CONTRACT, dungeonAbi.abi, signer);
      const tx = await contract.addLootItem(lootUri, lootType);
      await tx.wait();
      setStatus("✅ Loot added");
      fetchLootPool();
    } catch {
      setStatus("❌ Failed to add loot");
    }
  };

  const removeLootByIndex = async (index) => {
    try {
      const provider = new ethers.BrowserProvider(window.okxwallet);
      const signer = await provider.getSigner();
      const contract = new ethers.Contract(DUNGEON_CONTRACT, dungeonAbi.abi, signer);
      const tx = await contract.removeLootItem(index);
      await tx.wait();
      setStatus(`✅ Loot #${index} removed`);
      fetchLootPool();
    } catch {
      setStatus("❌ Failed to remove loot");
    }
  };

  if (!isOwner) return null;

  return (
    <div className="admin-panel">
      <h3 className="admin-heading">🛠️ Admin Panel</h3>
      {status && <p className="admin-status">{status}</p>}

      <div className="admin-section">
        <h4>💰 Update Quest Price</h4>
        <input
          type="text"
          placeholder="New price in AVAX (e.g. 0.05)"
          value={questPrice}
          onChange={(e) => setQuestPrice(e.target.value)}
        />
        <button onClick={updateQuestPrice} className="glow-button">💾 Update</button>
      </div>

      <div className="admin-section">
        <h4>➕ Add Loot</h4>
        <input
          type="text"
          placeholder="IPFS URI"
          value={lootUri}
          onChange={(e) => setLootUri(e.target.value)}
        />
        <select value={lootType} onChange={(e) => setLootType(e.target.value)}>
          <option value="sword">🗡️ Sword</option>
          <option value="boots">👟 Boots</option>
          <option value="shield">🛡️ Shield</option>
        </select>
        <button onClick={addLoot} className="glow-button">➕ Add</button>
      </div>

      <div className="admin-section">
        <h4>🗑️ Loot Pool</h4>
        {lootPool.length === 0 && <p>No loot configured yet.</p>}
        <ul style={{ listStyle: "none", padding: 0 }}>
          {lootPool.map((item, index) => (
            <li key={index} style={{ marginBottom: "12px", borderBottom: "1px solid #555", paddingBottom: "8px" }}>
              <div><strong>#{index}</strong> — <code>{item.uri.slice(0, 38)}...</code></div>
              <div>Type: <strong>{item.lootType}</strong></div>
              <button onClick={() => removeLootByIndex(index)} className="glow-button" style={{ marginTop: "6px" }}>
                ❌ Remove
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
