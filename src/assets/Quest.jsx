import { useState } from "react";
import { ethers } from "ethers";
import heroAbi from "../abi/HeroNFT.json";
import dungeonAbi from "../abi/DungeonQuest.json";

const HERO_NFT_ADDRESS = "0xF2ff76cEE0524113F4908ca9C2b00b49BAc6Dba0"; // update if needed
const DUNGEON_CONTRACT = "0xb8d598187801A6df07d4390Af63a360118D48A16"; // latest deployment

export default function Quest() {
  const [heroId, setHeroId] = useState("");
  const [status, setStatus] = useState("");

  async function startQuest() {
    try {
      if (!window.okxwallet) throw new Error("OKX Wallet not found");

      const provider = new ethers.BrowserProvider(window.okxwallet);
      const signer = await provider.getSigner();
      const userAddress = await signer.getAddress();

      // Step 1: Approve the NFT
      const heroContract = new ethers.Contract(HERO_NFT_ADDRESS, heroAbi.abi, signer);
      await heroContract.approve(DUNGEON_CONTRACT, heroId);
      console.log("✅ Hero approved");

      // Step 2: Start quest
      const questContract = new ethers.Contract(DUNGEON_CONTRACT, dungeonAbi.abi, signer);
      const tx = await questContract.startQuest(heroId, {
        value: ethers.parseEther("0.05")
      });

      setStatus("⏳ Quest in progress...");
      const receipt = await tx.wait();

      // Step 3: Get outcome
      const [outcome, reward] = await questContract.getLastOutcome(userAddress);
      const rewardAvax = ethers.formatEther(reward);
      const txLink = `https://testnet.snowtrace.io/tx/${receipt.hash}`;

      setStatus(
        `🎯 Outcome: ${outcome} (Reward: ${rewardAvax} AVAX)\n🔗 Transaction: ${txLink}`
      );
    } catch (err) {
      console.error("❌ Quest error:", err);
      setStatus("❌ Quest failed: " + (err.reason || err.message));
    }
  }

  return (
    <div style={{ marginTop: 40 }}>
      <h2>⚔️ Start a Dungeon Quest</h2>
      <input
        value={heroId}
        onChange={(e) => setHeroId(e.target.value)}
        placeholder="Enter your Hero Token ID"
        style={{ padding: "10px", marginRight: "10px" }}
      />
      <button onClick={startQuest} style={{ padding: "10px 20px" }}>
        Start Quest (0.05 AVAX)
      </button>
      <pre style={{ whiteSpace: "pre-wrap", marginTop: "20px" }}>{status}</pre>
    </div>
  );
}
