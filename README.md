# QuaiHeros Frontend

A blockchain gaming platform powered by 0xGasless account abstraction, featuring NFT heroes, dungeon quests, boss raids, PvP arena, and AI-powered automation.

![QuaiHeros](src/assets/background.png)

## 🎮 Features

### Core Gaming Features
- **Hero NFT System**: Mint, collect, and manage unique hero NFTs
- **Dungeon Quests**: Complete quests to earn rewards and experience
- **Boss Raids**: Team up to defeat powerful bosses and earn rare loot
- **PvP Arena**: Battle other players in competitive matches
- **Marketplace**: Trade heroes and loot with other players
- **Loot System**: Collect and forge equipment to enhance your heroes

### 0xGasless Integration
- **Smart Account Management**: Gasless transactions using account abstraction
- **AI Agent Automation**: Automated gameplay strategies
- **Token Management**: Transfer tokens without gas fees
- **Transaction Batching**: Execute multiple actions in a single transaction

## 🚀 Quick Start

### Prerequisites
- Node.js 18+ installed
- npm or yarn package manager
- MetaMask or compatible wallet

### Installation

1. **Clone the repository**
   ```bash
   git clone <repository-url>
   cd QuaiHeros-Frontend
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Set up environment variables**
   ```bash
   cp env.example .env
   ```
   
   Edit `.env` file with your configuration:
   ```env
   # 0xGasless Configuration
   VITE_0XGASLESS_API_KEY=your_0xgasless_api_key_here
   VITE_0XGASLESS_PAYMASTER_URL=https://paymaster.0xgasless.com
   VITE_0XGASLESS_BUNDLER_URL=https://bundler.0xgasless.com
   
   # Game Contract Addresses (Avalanche Fuji Testnet)
   VITE_HERO_NFT_ADDRESS=0x225Eb9C9ed617c978A9521830B1163d4C49Be2b4
   VITE_LOOT_NFT_ADDRESS=0x4072B1ecf603e7F4A03D85050fa509A88C1C61DC
   VITE_BOSS_RAID_ADDRESS=0x435A481DE4B916dE118fc6f8751E602b97A2C3a6
   VITE_DUNGEON_QUEST_ADDRESS=0xCf9868B0e3a3E3b0824501A0f74f813287a0571E
   VITE_PVP_ARENA_ADDRESS=0x03d693535F24A61c943c9047d7f662cB68afB269
   VITE_HERO_MARKETPLACE_ADDRESS=0x7F7b2Da25aBecd88A8ef7Af86Aa69b47a005b247
   ```

4. **Start the development server**
   ```bash
   npm run dev
   ```

5. **Open your browser**
   Navigate to `http://localhost:5174`

## 🎯 Game Components

### 🦸 Hero Management
- **Mint Heroes**: Create new hero NFTs with unique attributes
- **View Collection**: Browse your hero collection with detailed stats
- **Upgrade System**: Enhance hero abilities and equipment

### ⚔️ Combat Systems

#### Dungeon Quests
- Complete PvE challenges
- Earn experience and rewards
- Progress through difficulty levels

#### Boss Raids
- Collaborative boss battles
- Damage leaderboards
- Rare loot drops

#### PvP Arena
- Real-time player battles
- Ranking system
- Tournament modes

### 🏪 Marketplace
- Buy and sell heroes
- Trade rare equipment
- Auction system

### 🎒 Loot & Crafting
- Collect equipment and materials
- Forge new items
- Upgrade existing gear

## 🤖 0xGasless Dashboard

The 0xGasless integration provides advanced features for seamless gameplay:

### Smart Account Features
- **Gasless Transactions**: Play without worrying about gas fees
- **Account Abstraction**: Simplified wallet management
- **Batch Operations**: Execute multiple actions efficiently

### AI Agent Automation
Configure AI agents to automate gameplay:

#### Available Strategies
1. **Auto Quest Completion**
   - Automatically complete available quests
   - Claim rewards when ready
   - Optimize for experience gain

2. **Auto Marketplace Trading**
   - Monitor market conditions
   - Execute profitable trades
   - Manage inventory automatically

3. **Auto Boss Raid**
   - Join boss raids when available
   - Optimize damage output
   - Claim raid rewards

#### Configuration Options
- **Max Transaction Value**: Set spending limits
- **Daily Transaction Limit**: Control automation frequency
- **Strategy Selection**: Choose preferred automation mode

### Token Management
- **Balance Monitoring**: Track AVAX, USDC, and USDT balances
- **Transfer Interface**: Send tokens without gas fees
- **Transaction History**: Monitor all activities

## 📁 Project Structure

```
src/
├── components/           # React components
│   ├── 0xGaslessDashboard.jsx    # 0xGasless integration
│   ├── HeroMint.jsx              # Hero creation
│   ├── MyHeroes.jsx              # Hero collection
│   ├── BossRaid.jsx              # Boss battle system
│   ├── PvPArena.jsx              # PvP battles
│   ├── Marketplace.jsx           # Trading system
│   ├── MyLoots.jsx               # Inventory management
│   └── ...
├── services/             # Blockchain services
│   └── 0xgasless/        # 0xGasless integration
├── abi/                  # Contract ABIs
├── assets/               # Images and static files
└── config/               # Configuration files
```

## 🔧 Configuration

### Environment Variables

| Variable | Description | Required |
|----------|-------------|----------|
| `VITE_0XGASLESS_API_KEY` | 0xGasless API key | Yes |
| `VITE_0XGASLESS_PAYMASTER_URL` | Paymaster service URL | Yes |
| `VITE_0XGASLESS_BUNDLER_URL` | Bundler service URL | Yes |
| `VITE_HERO_NFT_ADDRESS` | Hero NFT contract address | Yes |
| `VITE_LOOT_NFT_ADDRESS` | Loot NFT contract address | Yes |
| `VITE_BOSS_RAID_ADDRESS` | Boss Raid contract address | Yes |
| `VITE_DUNGEON_QUEST_ADDRESS` | Dungeon Quest contract address | Yes |
| `VITE_PVP_ARENA_ADDRESS` | PvP Arena contract address | Yes |
| `VITE_HERO_MARKETPLACE_ADDRESS` | Marketplace contract address | Yes |

### Network Configuration
- **Network**: Avalanche Fuji Testnet
- **Chain ID**: 43113
- **RPC URL**: https://api.avax-test.network/ext/bc/C/rpc
- **Explorer**: https://testnet.snowtrace.io

## 🛠️ Development

### Available Scripts

```bash
# Development server
npm run dev

# Build for production
npm run build

# Preview production build
npm run preview

# Lint code
npm run lint
```

### Technology Stack

- **Frontend**: React 19, Vite
- **Blockchain**: Ethers.js, Wagmi, Viem
- **Styling**: CSS3 with custom animations
- **Account Abstraction**: 0xGasless SDK
- **State Management**: React Context
- **Routing**: React Router DOM

## 🔐 Security Features

- **Smart Account Security**: Multi-signature support
- **Transaction Validation**: Pre-execution checks
- **Rate Limiting**: Automated constraint enforcement
- **Secure Key Management**: Hardware wallet support

## 🎨 UI/UX Features

- **Responsive Design**: Mobile and desktop optimized
- **Dark Theme**: Gaming-focused aesthetic
- **Smooth Animations**: Engaging user interactions
- **Real-time Updates**: Live game state synchronization

## 📊 Game Analytics

- **Player Statistics**: Track performance metrics
- **Leaderboards**: Competitive rankings
- **Transaction History**: Complete audit trail
- **AI Agent Reports**: Automation insights

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Run tests and linting
5. Submit a pull request

## 📄 License

This project is licensed under the MIT License - see the LICENSE file for details.

## 🆘 Support

- **Documentation**: Check the `/docs` folder for detailed guides
- **Issues**: Report bugs via GitHub Issues
- **Community**: Join our Discord server for support

## 🔗 Links

- **0xGasless Documentation**: https://docs.0xgasless.com/
- **Avalanche Fuji Testnet**: https://docs.avax.network/
- **Smart Contract Source**: [Link to contract repository]

---

**Happy Gaming!** 🎮⚔️🏆