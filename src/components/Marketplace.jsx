import { useEffect, useState } from "react";
import { ethers } from "ethers";
import heroAbi from "../abi/HeroNFT.json";
import marketAbi from "../abi/HeroMarketplace.json";
import dungeonAbi from "../abi/DungeonQuest.json";
import heroCardBg from "../assets/hero-card-bg.png";
import { useWallet } from "./WalletContext";
import "./MyHeroes.css";

const BOSS_CONTRACT       = import.meta.env.VITE_BOSS_CONTRACT;
const HERO_NFT_ADDRESS    = import.meta.env.VITE_HERO_NFT_ADDRESS;
const DUNGEON_CONTRACT    = import.meta.env.VITE_DUNGEON_CONTRACT;
const LOOT_CONTRACT       = import.meta.env.VITE_LOOT_CONTRACT;
const MARKETPLACE_ADDRESS = import.meta.env.VITE_MARKETPLACE_ADDRESS;
const ARENA_ADDRESS       = import.meta.env.VITE_ARENA_ADDRESS;

export default function Marketplace() {
  const {
    walletAddress,
    setHeroes,
    setResetTimes,
    setRefreshToken
  } = useWallet();

  const [listings, setListings] = useState([]);
  const [ownedUnlisted, setOwnedUnlisted] = useState([]);
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState("");
  const [showModal, setShowModal] = useState(false);
  const [selectedTokenId, setSelectedTokenId] = useState(null);
  const [listingPrice, setListingPrice] = useState("");

  function convertIPFSToURL(ipfsUrl) {
    return ipfsUrl?.startsWith("ipfs://")
      ? ipfsUrl.replace("ipfs://", "https://ipfs.io/ipfs/")
      : ipfsUrl;
  }

  const fetchListingsAndOwned = async () => {
  if (!walletAddress) return;
  setLoading(true);
  try {
    const provider = new ethers.BrowserProvider(window.okxwallet);
    const signer = await provider.getSigner();
    const market = new ethers.Contract(MARKETPLACE_ADDRESS, marketAbi.abi, signer);
    const hero = new ethers.Contract(HERO_NFT_ADDRESS, heroAbi.abi, signer);
    const dungeon = new ethers.Contract(DUNGEON_CONTRACT, dungeonAbi.abi, signer);

    // 1. Get listed token IDs from marketplace
    const tokenIds = await market.getActiveListings();
    const listed = [];

    const listedTokenURIs = await Promise.all(tokenIds.map(id => hero.tokenURI(id)));

    const listedPromises = tokenIds.map(async (tokenId, i) => {
      try {
        const [listing, level, onChainName] = await Promise.all([
  market.getListing(tokenId),
  dungeon.getHeroLevel(tokenId),
  hero.heroNames(tokenId), // ✅ fetch on-chain name
]);


        const metadata = await fetch(convertIPFSToURL(listedTokenURIs[i])).then(res => res.json());

        return {
          tokenId: Number(tokenId),
          image: convertIPFSToURL(metadata.image),
          name: onChainName || metadata.name,
          price: ethers.formatEther(listing.price),
          seller: listing.seller,
          level: Number(level),
        };
      } catch {
        return null;
      }
    });

    const listedFinal = (await Promise.all(listedPromises)).filter(Boolean);

    // 2. Get user's owned NFTs
    const ownedIds = await hero.getTokensOfOwner(walletAddress);
    const listedSet = new Set(tokenIds.map(id => Number(id)));

    const unlistedPromises = ownedIds.map(async (tokenIdRaw) => {
      const tokenId = Number(tokenIdRaw);
      if (listedSet.has(tokenId)) return null;

      try {
        const [tokenURI, level, onChainName] = await Promise.all([
  hero.tokenURI(tokenId),
  dungeon.getHeroLevel(tokenId),
  hero.heroNames(tokenId), // ✅ fetch on-chain name
]);

        const metadata = await fetch(convertIPFSToURL(tokenURI)).then(res => res.json());

        return {
          tokenId,
          image: convertIPFSToURL(metadata.image),
          name: onChainName || metadata.name,
          level: Number(level),
        };
      } catch {
        return null;
      }
    });

    const unlistedFinal = (await Promise.all(unlistedPromises)).filter(Boolean);

    setListings(listedFinal);
    setOwnedUnlisted(unlistedFinal);
  } catch (err) {
    console.error("Failed to load marketplace data:", err);
  } finally {
    setLoading(false);
  }
};

  useEffect(() => {
    fetchListingsAndOwned();
  }, [walletAddress]);

  const buyHero = async (tokenId, price) => {
    setStatus(`⏳ Buying Hero #${tokenId}...`);
    try {
      const provider = new ethers.BrowserProvider(window.okxwallet);
      const signer = await provider.getSigner();
      const market = new ethers.Contract(MARKETPLACE_ADDRESS, marketAbi.abi, signer);
      const tx = await market.buyHero(tokenId, { value: ethers.parseEther(price) });
      await tx.wait();

      setStatus(`✅ Bought Hero #${tokenId}`);
      setHeroes(null);
      setResetTimes({});
      setRefreshToken(prev => prev + 1);
      fetchListingsAndOwned();
    } catch (err) {
      setStatus(`❌ Purchase failed: ${err.reason || err.message}`);
    }
  };

  const cancelListing = async (tokenId) => {
    setStatus(`⏳ Canceling listing...`);
    try {
      const provider = new ethers.BrowserProvider(window.okxwallet);
      const signer = await provider.getSigner();
      const market = new ethers.Contract(MARKETPLACE_ADDRESS, marketAbi.abi, signer);
      const tx = await market.cancelListing(tokenId);
      await tx.wait();

      setStatus(`✅ Listing cancelled`);
      setHeroes(null);
      setResetTimes({});
      setRefreshToken(prev => prev + 1);
      fetchListingsAndOwned();
    } catch (err) {
      setStatus(`❌ Cancel failed: ${err.reason || err.message}`);
    }
  };

  const confirmListing = async () => {
    setStatus(`⏳ Listing NFT...`);
    try {
      const provider = new ethers.BrowserProvider(window.okxwallet);
      const signer = await provider.getSigner();
      const hero = new ethers.Contract(HERO_NFT_ADDRESS, heroAbi.abi, signer);
      const market = new ethers.Contract(MARKETPLACE_ADDRESS, marketAbi.abi, signer);

      const approved = await hero.isApprovedForAll(await signer.getAddress(), MARKETPLACE_ADDRESS);
      if (!approved) {
        const approvalTx = await hero.setApprovalForAll(MARKETPLACE_ADDRESS, true);
        await approvalTx.wait();
      }

      const tx = await market.listHero(selectedTokenId, ethers.parseEther(listingPrice));
      await tx.wait();

      setStatus(`✅ Listed Hero #${selectedTokenId}`);
      setShowModal(false);
      setListingPrice("");
      setHeroes(null);
      setResetTimes({});
      setRefreshToken(prev => prev + 1);
      fetchListingsAndOwned();
    } catch (err) {
      setStatus(`❌ Listing failed: ${err.reason || err.message}`);
    }
  };

  return (
    <div className="my-heroes-container">
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <h2 className="hero-heading">🛒 Marketplace – Buy & Sell Heroes</h2>
        <button className="glow-button" onClick={fetchListingsAndOwned}>🔄 Refresh</button>
      </div>

      {status && <p className="status-text">{status}</p>}
      {loading && <p>Loading Heroes...</p>}

      {listings.length > 0 && (
        <>
          <h3 className="hero-heading" style={{ marginTop: 24 }}>📦 Listed Heroes</h3>
          <div className="page-scroll-wrapper">
            <div className="heroes-grid">
              {listings.map(hero => (
                <div key={hero.tokenId} className="hero-card" style={{ backgroundImage: `url(${heroCardBg})` }}>
                  <img src={hero.image} alt={hero.name} className="hero-image" />
                  <h4 className="hero-title">{hero.name}</h4>
                  <p className="hero-token">NFT ID: {hero.tokenId}</p>
                  <div style={{ display: "flex", gap: "10px", justifyContent: "center", marginTop: "7px", marginBottom: "11px", flexWrap: "wrap" }}>
                    <div className="hero-info-box">🧠 Level: {hero.level}</div>
                    <div className="hero-info-box">💰 {hero.price} AVAX</div>
                  </div>
                  {hero.seller.toLowerCase() === walletAddress?.toLowerCase() ? (
                    <button onClick={() => cancelListing(hero.tokenId)} className="glow-button">❌ Cancel Listing</button>
                  ) : (
                    <button onClick={() => buyHero(hero.tokenId, hero.price)} className="glow-button">🛒 Buy Now</button>
                  )}
                </div>
              ))}
            </div>
          </div>
        </>
      )}

      {ownedUnlisted.length > 0 && (
        <>
          <h3 className="hero-heading" style={{ marginTop: 32 }}>🗃️ Your Unlisted Heroes</h3>
          <div className="page-scroll-wrapper">
            <div className="heroes-grid">
              {ownedUnlisted.map(hero => (
                <div key={hero.tokenId} className="hero-card" style={{ backgroundImage: `url(${heroCardBg})` }}>
                  <img src={hero.image} alt={hero.name} className="hero-image" />
                  <h4 className="hero-title">{hero.name}</h4>
                  <p className="hero-token">NFT ID: {hero.tokenId}</p>
                  <div className="hero-info-box" style={{ marginTop: "8px" }}>🧠 Level: {hero.level}</div>
                  <button
                    className="glow-button"
                    style={{ marginTop: "12px" }}
                    onClick={() => {
                      setSelectedTokenId(hero.tokenId);
                      setShowModal(true);
                    }}
                  >
                    📤 List This NFT
                  </button>
                </div>
              ))}
            </div>
          </div>
        </>
      )}

      {showModal && (
        <div className="quest-overlay">
          <div style={{
            background: "#1a202c",
            padding: "24px",
            borderRadius: "12px",
            border: "2px solid #ffcc00",
            textAlign: "center",
            maxWidth: "300px"
          }}>
            <h3 style={{ color: "#ffcc00" }}>📤 List Hero #{selectedTokenId}</h3>
            <input
              type="text"
              value={listingPrice}
              onChange={(e) => setListingPrice(e.target.value)}
              placeholder="Price in AVAX"
              style={{
                padding: "8px",
                width: "100%",
                marginTop: "12px",
                borderRadius: "6px",
                fontSize: "16px"
              }}
            />
            <div style={{ marginTop: "20px", display: "flex", gap: "10px", justifyContent: "center" }}>
              <button onClick={confirmListing} className="glow-button">✅ Confirm</button>
              <button onClick={() => setShowModal(false)} className="glow-button">❌ Cancel</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
