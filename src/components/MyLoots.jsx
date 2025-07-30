import { useState, useEffect } from "react";
import { ethers } from "ethers";
import dungeonAbi from "../abi/DungeonQuest.json";
import lootAbi from "../abi/LootNFT.json";
import { useWallet } from "../components/WalletContext";
import "./MyHeroes.css"; // ✅ for shared styles like .glow-button and loot styles

const DUNGEON_CONTRACT = "0x8ad82b9bD94EC0d3C221c95119563F62caDA3fc2";

export default function MyLoots() {
  const { walletAddress, loot, setLoot } = useWallet();
  const [loading, setLoading] = useState(false);

  function convertIPFSToURL(ipfsUrl) {
    return ipfsUrl?.startsWith("ipfs://")
      ? ipfsUrl.replace("ipfs://", "https://ipfs.io/ipfs/")
      : ipfsUrl;
  }

  const fetchLoots = async () => {
    if (!walletAddress) return;

    try {
      setLoading(true);
      const provider = new ethers.BrowserProvider(window.okxwallet);
      const signer = await provider.getSigner();

      const dungeonContract = new ethers.Contract(DUNGEON_CONTRACT, dungeonAbi.abi, signer);
      const lootAddress = await dungeonContract.getLootAddress();

      const lootContract = new ethers.Contract(lootAddress, lootAbi.abi, signer);
      const tokenIds = await lootContract.getTokensOfOwner(walletAddress);

      const lootData = [];

      for (let i = 0; i < tokenIds.length; i++) {
        const tokenId = Number(tokenIds[i]);
        const tokenURI = await lootContract.tokenURI(tokenId);
        const metadataUrl = convertIPFSToURL(tokenURI);

        try {
          const res = await fetch(metadataUrl);
          const metadata = await res.json();

          lootData.push({
            id: tokenId,
            name: metadata.name || `Loot #${tokenId}`,
            image: convertIPFSToURL(metadata.image),
            description: metadata.description || "",
          });
        } catch (err) {
          console.warn(`Failed to load metadata for Loot #${tokenId}:`, err);
        }
      }

      setLoot(lootData);
    } catch (err) {
      console.error("Failed to fetch Loot NFTs:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!walletAddress || loot) return;
    fetchLoots();
  }, [walletAddress]);

  return (
    <div className="my-heroes-container">
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <h2 className="hero-heading">🎁 My Loot NFTs</h2>
        <button className="glow-button" onClick={fetchLoots}>🔄 Refetch</button>
      </div>

      {loading && <p>Loading Loot NFTs...</p>}
      {!loading && loot?.length === 0 && <p>No Loot NFTs found in your wallet.</p>}

      <div style={{ display: "flex", flexWrap: "wrap", gap: 20, marginTop: 20 }}>
        {loot?.map((loot) => (
          <div key={loot.id} className="loot-card">
            <img src={loot.image} alt={loot.name} className="loot-image" />
            <div className="loot-info">
              <h4 className="loot-name">{loot.name}</h4>
              <p className="loot-desc">{loot.description}</p>
              <p className="loot-id">Token ID: {loot.id}</p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
