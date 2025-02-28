# XFans 智能合约支付系统

这是一个基于以太坊的智能合约支付系统，允许用户使用 ETH 或 ERC20 代币购买数字商品，并自动分配收入给卖家和平台。

## 项目结构

```
├── contracts/                  # 智能合约代码
│   ├── PaymentContract.sol     # 主要支付合约
│   └── mocks/                  # 模拟合约（用于测试）
│       └── MockERC20.sol       # 模拟ERC20代币
├── scripts/                    # 部署脚本
│   └── deploy-payment.js       # 合约部署脚本
├── test/                       # 测试文件
│   └── PaymentContract.test.js # 合约测试用例
├── products-example.json       # 示例产品数据
├── hardhat.config.js           # Hardhat配置
└── .env                        # 环境变量配置
```

## 功能特点

- **多币种支付**：支持 ETH 和任何 ERC20 代币支付
- **收入分配**：自动将收入分配给卖家和平台
- **签名验证**：使用链下签名验证订单有效性
- **订单过期**：订单具有过期时间，防止长时间未处理的订单被执行
- **退款机制**：支持对已处理的订单进行退款
- **紧急提款**：合约所有者可以在紧急情况下提取资金
- **批量提款**：支持一次性提取多种代币
- **可暂停**：合约可以在紧急情况下暂停操作

## 技术栈

- Solidity (智能合约)
- Hardhat (开发环境)
- Ethers.js (区块链交互)
- OpenZeppelin (安全合约库)

## 安装与设置

1. 克隆仓库

```bash
git clone https://github.com/yourusername/xfans-contract.git
cd xfans-contract
```

2. 安装依赖

```bash
npm install
# 或
yarn
```

3. 配置环境变量
   复制`.env.example`文件为`.env`并填写必要的配置：

```
PRIVATE_KEY=your_private_key
SEPOLIA_RPC_URL=your_sepolia_rpc_url
ETHERSCAN_API_KEY=your_etherscan_api_key
VERIFIER_ADDRESS=your_verifier_address
SELLER_SHARE_BPS=80  # 80% 给卖家
ORDER_EXPIRATION_TIME=3600  # 订单过期时间（秒）
MAX_ORDER_AMOUNT=1000000000000000000000000  # 最大订单金额（wei）
```

## 编译合约

```bash
npx hardhat compile
```

## 测试合约

```bash
npx hardhat test
```

## 部署合约

```bash
npx hardhat run scripts/deploy-payment.js --network sepolia
```

## 合约交互

### 支付订单

```javascript
// 使用ETH支付
await contract.payWithNative(
  orderData, // 订单数据
  signature, // 签名
  { value: ethers.parseEther("0.01") }
);

// 使用ERC20代币支付
// 首先授权合约使用代币
await erc20Contract.approve(paymentContractAddress, amount);
// 然后支付
await contract.payWithERC20(
  tokenAddress, // ERC20代币地址
  amount, // 支付金额
  orderData, // 订单数据
  signature // 签名
);
```

### 提取代币

```javascript
// 提取所有代币
await contract.withdrawAllTokens(
  [token1Address, token2Address, ethers.ZeroAddress], // 代币地址数组
  recipientAddress // 接收地址
);
```

### 订单数据结构

订单数据使用以下结构进行编码：

```javascript
const orderData = ethers.AbiCoder.defaultAbiCoder().encode(
  ["bytes32", "uint256", "address", "address", "uint32", "uint64"],
  [orderId, amount, token, sellerAddress, timestamp, chainId]
);
```

### 签名生成

```javascript
// 创建消息哈希
const messageHash = ethers.keccak256(orderData);

// 签名消息
const signature = await verifier.signMessage(ethers.getBytes(messageHash));
```

## 合约配置

部署后，可以通过以下方法配置合约：

- `setVerifierAddress(address)`: 设置验证者地址
- `setSellerShare(uint8)`: 设置卖家分润比例
- `setOrderExpirationTime(uint256)`: 设置订单过期时间
- `setMaxOrderAmount(uint256)`: 设置最大订单金额

## 多链支持

合约支持部署到多个区块链网络，包括：

- 以太坊主网
- Sepolia 测试网
- BSC 主网和测试网
- Polygon 主网和测试网
- Arbitrum 主网和测试网
- Optimism 主网和测试网

## 安全考虑

- 所有敏感操作都受到访问控制保护
- 使用 ReentrancyGuard 防止重入攻击
- 实现了 Pausable 模式以应对紧急情况
- 订单签名包含足够的上下文信息以防止重放攻击
- 使用 OpenZeppelin 的安全库

## 许可证

MIT
