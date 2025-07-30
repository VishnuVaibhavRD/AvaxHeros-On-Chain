import { useState } from "react";
import { ethers } from "ethers";
import heroAbi from "../abi/HeroNFT.json";

const HERO_NFT_ADDRESS = "0xC5b2EeB1d0d0fd5066aAD08a7243Cc3130839f61";

export default function HeroMint() {
  const [imageUrl, setImageUrl] = useState("");
  const [mintedImage, setMintedImage] = useState(null);
  const [status, setStatus] = useState("");

  async function mint() {
  try {
    if (!window.okxwallet) throw new Error("OKX Wallet not found");

    const provider = new ethers.BrowserProvider(window.okxwallet);
    const signer = await provider.getSigner();
    const contract = new ethers.Contract(HERO_NFT_ADDRESS, heroAbi.abi, signer);

    const tx = await contract.mintHero(imageUrl, {
      value: ethers.parseEther("0.1")
    });

    setStatus("⏳ Minting...");
    const receipt = await tx.wait();

    const totalMinted = await contract.totalMinted();
    const newTokenId = Number(totalMinted);

    const tokenUri = await contract.tokenURI(newTokenId);
    const resolvedUri = tokenUri.startsWith("ipfs://")
      ? tokenUri.replace("ipfs://", "https://ipfs.io/ipfs/")
      : tokenUri;

    const res = await fetch(resolvedUri);
    if (!res.ok) {
      throw new Error(`Failed to fetch metadata: ${res.status} ${res.statusText}`);
    }

    const metadata = await res.json();
    setMintedImage(resolvedUri.startsWith("https://") ? metadata.image.replace("ipfs://", "https://ipfs.io/ipfs/") : metadata.image);
    setStatus(`✅ Minted Hero ID #${newTokenId}`);
  } catch (err) {
    console.error(err);
    setStatus("❌ Mint failed: " + (err.reason || err.message));
  }
}

  return (
    <div style={{ padding: 20 }}>
      <h2>🛡️ Mint a Hero NFT</h2>
      <input
        value={imageUrl}
        onChange={(e) => setImageUrl(e.target.value)}
        placeholder="Paste IPFS metadata URL"
        style={{ width: "60%", padding: 10 }}
      />
      <button onClick={mint} style={{ marginLeft: 10, padding: "10px 20px" }}>
        Mint for 0.1 AVAX
      </button>
      <p>{status}</p>
      {mintedImage && (
        <div>
          <h4>Your New Hero 👇</h4>
          <img src={mintedImage} alt="Hero" width="200" />
        </div>
      )}
    </div>
  );
}
