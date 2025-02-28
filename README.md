# XFans 智能合约支付系统

这是一个基于以太坊的智能合约支付系统，允许用户使用 ETH 或 ERC20 代币购买数字商品，并自动分配收入给卖家和平台。

## 项目结构

```
├── contracts/                  # 智能合约代码
│   └── PaymentContract.sol     # 主要支付合约
├── scripts/                    # 部署脚本
│   └── deploy-payment.js       # 合约部署脚本
├── test/                       # 测试文件
│   └── PaymentContract.test.js # 合约测试用例
├── app/                        # Next.js应用
│   ├── api/                    # API路由
│   │   └── vlink/order/[productId]/route.js # 订单生成API
│   ├── components/             # React组件
│   │   └── PaymentButton.jsx   # 支付按钮组件
│   └── page.jsx                # 主页面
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

## 技术栈

- Solidity (智能合约)
- Hardhat (开发环境)
- Ethers.js (区块链交互)
- Next.js (前端和 API)
- React (UI 组件)

## 安装与设置

1. 克隆仓库

```bash
git clone https://github.com/yourusername/xfans-contract.git
cd xfans-contract
```

2. 安装依赖

```bash
npm install
```

3. 配置环境变量
   复制`.env.example`文件为`.env`并填写必要的配置：

```
PRIVATE_KEY=your_private_key
SEPOLIA_RPC_URL=your_sepolia_rpc_url
ETHERSCAN_API_KEY=your_etherscan_api_key
VERIFIER_ADDRESS=your_verifier_address
SELLER_SHARE_BPS=8000  # 80% 给卖家
ORDER_EXPIRATION_TIME=3600  # 订单过期时间（秒）
MAX_ORDER_AMOUNT=1000000000000000000000  # 最大订单金额（wei）
```

## 部署合约

```bash
npx hardhat run scripts/deploy-payment.js --network sepolia
```

## 运行前端应用

```bash
npm run dev
```

访问 http://localhost:3000 查看应用。

## API 使用

### 生成订单

**请求**:

```
POST /api/vlink/order/{productId}
Content-Type: application/json

{
  "userAddress": "0x..."
}
```

**响应**:

```json
{
  "product": {
    "id": "1",
    "title": "高级会员",
    "price": "10000000000000000",
    "tokenAddress": "0x0000000000000000000000000000000000000000"
  },
  "order": {
    "orderId": "1_1234567890_0x...",
    "orderData": "0x...",
    "signature": "0x...",
    "timestamp": 1234567890,
    "chainId": 1
  },
  "transaction": {
    "to": "0x...",
    "data": "0x...",
    "value": "10000000000000000"
  },
  "paymentContractAddress": "0x..."
}
```

## 合约交互

### 支付订单

```javascript
// 使用ETH支付
await contract.payWithNative(orderId, orderData, signature, {
  value: ethers.parseEther("0.01"),
});

// 使用ERC20代币支付
// 首先授权合约使用代币
await erc20Contract.approve(paymentContractAddress, amount);
// 然后支付
await contract.payWithERC20(orderId, orderData, signature);
```

### 提取代币

```javascript
// 提取所有代币
await contract.withdrawAllTokens([
  token1Address,
  token2Address,
  ethers.ZeroAddress,
]);
```

## 测试

```bash
npx hardhat test
```

## 安全考虑

- 所有敏感操作都受到访问控制保护
- 使用 ReentrancyGuard 防止重入攻击
- 实现了 Pausable 模式以应对紧急情况
- 订单签名包含足够的上下文信息以防止重放攻击
- 所有金额检查都使用 SafeMath 以防止溢出

## 许可证

MIT
