import { useState, useEffect } from "react";
import { ethers } from "ethers";
import heroAbi from "../abi/HeroNFT.json";
import dungeonAbi from "../abi/DungeonQuest.json";
import marketAbi from "../abi/HeroMarketplace.json";
import heroCardBg from "../assets/hero-card-bg.png";
import treasure from "../assets/treasure.png";
import { useWallet } from "../components/WalletContext";
import "./HeroMint.css";

const BOSS_CONTRACT       = import.meta.env.VITE_BOSS_CONTRACT;
const HERO_NFT_ADDRESS    = import.meta.env.VITE_HERO_NFT_ADDRESS;
const DUNGEON_CONTRACT    = import.meta.env.VITE_DUNGEON_CONTRACT;
const LOOT_CONTRACT       = import.meta.env.VITE_LOOT_CONTRACT;
const MARKETPLACE_ADDRESS = import.meta.env.VITE_MARKETPLACE_ADDRESS;
const ARENA_ADDRESS       = import.meta.env.VITE_ARENA_ADDRESS;

export default function HeroMint() {
  const { walletAddress } = useWallet();
  const [mintedImage, setMintedImage] = useState(null);
  const [status, setStatus] = useState("");
  const [isAdmin, setIsAdmin] = useState(false);
  const [loadingAdminCheck, setLoadingAdminCheck] = useState(true);
  const [heroPool, setHeroPool] = useState([]);
  const [newURI, setNewURI] = useState("");
  const [newWeight, setNewWeight] = useState("");
  const [totalMinted, setTotalMinted] = useState(0);
  const [maxSupply, setMaxSupply] = useState(0);
  const [heroes, setHeroes] = useState([]);
  const [renameInputs, setRenameInputs] = useState({});
  const [editingHeroId, setEditingHeroId] = useState(null);
  const [editingIndex, setEditingIndex] = useState(null);
  const [editWeight, setEditWeight] = useState("");
  const [mintPrice, setMintPrice] = useState("");
  const [contractBalance, setContractBalance] = useState("0"); // default fallback


  const convertIPFS = (url) => url.replace("ipfs://", "https://ipfs.io/ipfs/");

  useEffect(() => {
    if (window.okxwallet) connectWallet();
  }, []);

  async function connectWallet() {
    try {
      const provider = new ethers.BrowserProvider(window.okxwallet);
      const signer = await provider.getSigner();
      const addr = await signer.getAddress();

      const contract = new ethers.Contract(HERO_NFT_ADDRESS, heroAbi.abi, signer);
      const owner = await contract.owner();
      const minted = await contract.totalMinted();
      const max = await contract.maxSupply();
      const price = await contract.mintPrice();
      setTotalMinted(Number(minted));
      setMaxSupply(Number(max));
      setMintPrice(ethers.formatEther(price));

      const isOwner = addr.toLowerCase() === owner.toLowerCase();
      setIsAdmin(isOwner);
      if (isOwner) {
        const heroes = await contract.getAllHeroes();
        setHeroPool(heroes);
      }
      setLoadingAdminCheck(false);
      fetchMyHeroes();
    } catch (err) {
      console.error("Wallet connection failed:", err);
      setLoadingAdminCheck(false);
    }
  }

  async function fetchMyHeroes() {
    const provider = new ethers.BrowserProvider(window.okxwallet);
    const signer = await provider.getSigner();
    const contract = new ethers.Contract(HERO_NFT_ADDRESS, heroAbi.abi, signer);
    const quest = new ethers.Contract(DUNGEON_CONTRACT, dungeonAbi.abi, signer);
    const market = new ethers.Contract(MARKETPLACE_ADDRESS, marketAbi.abi, signer);

    const ids = await contract.getTokensOfOwner(await signer.getAddress());
    const listed = new Set((await market.getActiveListings()).map(n => Number(n)));

    const heroData = await Promise.all(ids.map(async (idRaw) => {
      const id = Number(idRaw);
      if (listed.has(id)) return null;

      try {
        const tokenURI = await contract.tokenURI(id);
        const meta = await fetch(convertIPFS(tokenURI)).then(r => r.json());

        const [level, xp] = await Promise.all([
          quest.getHeroLevel(id),
          quest.getHeroXP(id)
        ]);
        const name = await contract.heroNames(id);

        return {
          id,
          name: name || meta.name || `Hero #${id}`,
          image: convertIPFS(meta.image || ""),
          description: meta.description || "",
          level: Number(level),
          xp: Number(xp),
          attributes: meta.attributes || []
        };
      } catch (err) {
        console.error("Metadata fetch failed for token", id, err);
        return null;
      }
    }));

    setHeroes(heroData.filter(Boolean));
  }

  async function updateMintPrice(newPriceEther) {
    try {
      const provider = new ethers.BrowserProvider(window.okxwallet);
      const signer = await provider.getSigner();
      const contract = new ethers.Contract(HERO_NFT_ADDRESS, heroAbi.abi, signer);
      const tx = await contract.updateMintPrice(ethers.parseEther(newPriceEther));
      await tx.wait();
      setStatus("✅ Mint Price Updated!");
    } catch (err) {
      alert("Failed to update mint price: " + err.message);
    }
  }

  async function updateRenameFee(newFeeEther) {
    try {
      const provider = new ethers.BrowserProvider(window.okxwallet);
      const signer = await provider.getSigner();
      const contract = new ethers.Contract(HERO_NFT_ADDRESS, heroAbi.abi, signer);
      const tx = await contract.updateRenameFee(ethers.parseEther(newFeeEther));
      await tx.wait();
      setStatus("✅ Rename Fee Updated!");
    } catch (err) {
      alert("Failed to update rename fee: " + err.message);
    }
  }

  async function updateMaxSupply(newMax) {
    try {
      const provider = new ethers.BrowserProvider(window.okxwallet);
      const signer = await provider.getSigner();
      const contract = new ethers.Contract(HERO_NFT_ADDRESS, heroAbi.abi, signer);
      const tx = await contract.updateMaxSupply(Number(newMax));
      await tx.wait();
      setStatus("✅ Max Supply Updated!");
      setMaxSupply(Number(newMax));
    } catch (err) {
      alert("Failed to update max supply: " + err.message);
    }
  }

  async function withdrawAll() {
  try {
    const provider = new ethers.BrowserProvider(window.okxwallet);
    const signer = await provider.getSigner();
    const contract = new ethers.Contract(HERO_NFT_ADDRESS, heroAbi.abi, signer);

    const tx = await contract.withdraw();
    setStatus("⏳ Withdrawing all AVAX...");
    await tx.wait();
    setStatus("✅ All funds withdrawn!");
  } catch (err) {
    alert("❌ Withdraw failed: " + (err.reason || err.message));
  }
}

    async function mint() {
  try {
    const provider = new ethers.BrowserProvider(window.okxwallet);
    const signer = await provider.getSigner();
    const contract = new ethers.Contract(HERO_NFT_ADDRESS, heroAbi.abi, signer);

    const price = await contract.mintPrice(); // 🟡 fetch actual price
    const tx = await contract.mintHero({ value: price });

    setStatus("⏳ Minting...");
    await tx.wait();

    const minted = await contract.totalMinted();
    const uri = await contract.tokenURI(minted);
    const meta = await fetch(convertIPFS(uri)).then(r => r.json());
    setMintedImage(convertIPFS(meta.image));
    setTotalMinted(Number(minted));
    setStatus(`✅ Minted Hero ID #${minted}`);
    fetchMyHeroes();
  } catch (err) {
    setStatus("❌ Mint failed: " + (err.reason || err.message));
  }
}

  async function renameHero(heroId) {
    try {
      const newName = renameInputs[heroId];
      if (!/^[a-zA-Z ]{1,25}$/.test(newName)) return alert("Name must be alphabet only");

      const provider = new ethers.BrowserProvider(window.okxwallet);
      const signer = await provider.getSigner();
      const contract = new ethers.Contract(HERO_NFT_ADDRESS, heroAbi.abi, signer);

      const fee = await contract.renameFee();
      const tx = await contract.renameHero(heroId, newName, { value: fee });
      await tx.wait();
      setEditingHeroId(null);
      setRenameInputs({ ...renameInputs, [heroId]: "" });
      fetchMyHeroes();
    } catch (err) {
      alert("Rename failed: " + (err.reason || err.message));
    }
  }

  async function addHeroURI() {
    try {
      const provider = new ethers.BrowserProvider(window.okxwallet);
      const signer = await provider.getSigner();
      const contract = new ethers.Contract(HERO_NFT_ADDRESS, heroAbi.abi, signer);
      const tx = await contract.addHeroURI(newURI, Number(newWeight));
      await tx.wait();
      setNewURI("");
      setNewWeight("");
      const updated = await contract.getAllHeroes();
      setHeroPool(updated);
    } catch (err) {
      alert("Add failed: " + err.message);
    }
  }

  async function confirmWeightUpdate(index) {
    try {
      const provider = new ethers.BrowserProvider(window.okxwallet);
      const signer = await provider.getSigner();
      const contract = new ethers.Contract(HERO_NFT_ADDRESS, heroAbi.abi, signer);

      const tx = await contract.updateHeroWeight(index, Number(editWeight));
      setStatus("⏳ Updating drop weight...");
      await tx.wait();

      setEditingIndex(null);
      setEditWeight("");
      const updated = await contract.getAllHeroes();
      setHeroPool(updated);
      setStatus("✅ Drop % updated!");
    } catch (err) {
      console.error(err);
      setStatus("❌ Failed to update weight: " + (err.reason || err.message));
    }
  }

  async function removeHero(i) {
    try {
      const provider = new ethers.BrowserProvider(window.okxwallet);
      const signer = await provider.getSigner();
      const contract = new ethers.Contract(HERO_NFT_ADDRESS, heroAbi.abi, signer);
      const tx = await contract.removeHero(i);
      await tx.wait();
      const updated = await contract.getAllHeroes();
      setHeroPool(updated);
    } catch (err) {
      alert("Remove failed: " + err.message);
    }
  }

  function getTierBorderClass(hero) {
  const rarityAttr = hero.attributes?.find(attr => attr.trait_type === "Rarity");
  const rarity = rarityAttr?.value?.toLowerCase() || "";

  if (["legendary", "epic"].includes(rarity)) return "tier-gold";
  if (["rare"].includes(rarity)) return "tier-silver";
  return "tier-bronze";
}


    return (
    <div className="mint-page">
      <div className="left-panel">
                  <h2 className="mint-title">🛡️ Mint a Hero</h2>
        <div className="treasure-wrapper">
          <img src={treasure} alt="Treasure" className="treasure-image" />
          <div className="sparkle sparkle-1" />
          <div className="sparkle sparkle-2" />
          <div className="sparkle sparkle-3" />
        </div>
        <button onClick={mint} className="mint-btn">⚔️ Mint for {mintPrice} AVAX</button>
        <p className="mint-count">⛏ {totalMinted} / {maxSupply} Heroes Minted</p>
        <p>{status}</p>

        {!loadingAdminCheck && isAdmin && (
          <div className="admin-panel">
            <h3>⚙️ Admin Panel</h3>
            <input value={newURI} onChange={(e) => setNewURI(e.target.value)} placeholder="IPFS URI" />
            <input value={newWeight} onChange={(e) => setNewWeight(e.target.value)} placeholder="Drop %" type="number" />
            <button className="glow-button" onClick={addHeroURI}>➕ Add Hero</button>
            <ul>
              {heroPool.map((h, i) => (
                <li key={i} style={{ fontSize: "14px", marginBottom: "8px" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                    <code style={{ maxWidth: "360px", wordBreak: "break-all" }}>{h.uri}</code>
                    {editingIndex === i ? (
                      <>
                        <input
                          type="number"
                          value={editWeight}
                          onChange={(e) => setEditWeight(e.target.value)}
                          style={{ width: "80px", padding: "4px" }}
                        />
                        <button onClick={() => confirmWeightUpdate(i)} className="glow-button" style={{ padding: "4px 10px", fontSize: "14px" }}>✅</button>
                      </>
                    ) : (
                      <>
                        <span>🎯 {h.weight}</span>
                        <button onClick={() => {
                          setEditingIndex(i);
                          setEditWeight(h.weight);
                        }} className="glow-button" style={{ padding: "4px 10px", fontSize: "14px" }}>✏️</button>
                      </>
                    )}
                    <button onClick={() => removeHero(i)} className="glow-button" style={{ padding: "4px 10px", fontSize: "14px", background: "#862020" }}>❌</button>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        )}

        {!loadingAdminCheck && isAdmin && (
          <div className="admin-settings">
            <h4 style={{ marginBottom: "10px", color: "#ffcc00" }}>🛠 Contract Settings</h4>

            <label>💰 Withdraw All Contract AVAX</label>
            <button className="glow-button" onClick={withdrawAll}>Withdraw All</button>

            <div className="admin-setting">
              <label>🪙 Update Mint Price (AVAX)</label>
              <input
                type="number"
                step="0.01"
                placeholder="e.g. 0.1"
                onKeyDown={(e) => {
                  if (e.key === "Enter") updateMintPrice(e.target.value);
                }}
              />
            </div>

            <div className="admin-setting">
              <label>✏️ Update Rename Fee (AVAX)</label>
              <input
                type="number"
                step="0.01"
                placeholder="e.g. 0.02"
                onKeyDown={(e) => {
                  if (e.key === "Enter") updateRenameFee(e.target.value);
                }}
              />
            </div>

            <p style={{ color: "#ffcc00", marginTop: "4px" }}>
  💼 Contract Balance: {contractBalance} AVAX
</p>

            <div className="admin-setting">
              <label>📈 Update Max Supply</label>
              <input
                type="number"
                placeholder="e.g. 5000"
                onKeyDown={(e) => {
                  if (e.key === "Enter") updateMaxSupply(e.target.value);
                }}
              />
            </div>
          </div>
        )}
      </div>

      <div className="right-panel">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <h3 style={{ color: "#ffcc00" }}>🎯 You Own These:</h3>
          <button className="glow-button" onClick={fetchMyHeroes}>🔄 Refetch</button>
        </div>
        <div className="heroes-grid">
          {heroes.map((hero) => (
            <div key={hero.id} className={`hero-card ${getTierBorderClass(hero)}`} style={{ backgroundImage: `url(${heroCardBg})` }}>
              <img src={hero.image} alt={hero.name} className="hero-image" />
              <div style={{ display: "flex", justifyContent: "center", alignItems: "center", gap: "6px" }}>
                {editingHeroId === hero.id ? (
                  <>
                    <input
                      value={renameInputs[hero.id] || ""}
                      onChange={(e) => setRenameInputs({ ...renameInputs, [hero.id]: e.target.value })}
                      placeholder="New Name"
                    />
                    <button onClick={() => renameHero(hero.id)}>✅</button>
                  </>
                ) : (
                  <>
                    <h4 className="hero-title">{hero.name}</h4>
                    <button onClick={() => {
                      setRenameInputs({ ...renameInputs, [hero.id]: hero.name });
                      setEditingHeroId(hero.id);
                    }}>✏️</button>
                  </>
                )}
              </div>
              <p className="hero-token">ID: #{hero.id}</p>
              <p className="hero-token">⭐ Level {hero.level}</p>
              <p className="hero-token">🧠 {hero.xp} XP</p>
              <p className="hero-token">{hero.description}</p>

              {hero.attributes?.length > 0 && (
                <div className="hero-attributes">
                  {hero.attributes.map((attr, i) => (
                    <p key={i} className="hero-attribute">
                      🧩 <strong>{attr.trait_type}:</strong> {attr.value}
                    </p>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}