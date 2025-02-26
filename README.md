# 电商平台支付合约

这是一个基于区块链的电商平台支付系统，使用 Chainlink 预言机获取商品信息。该系统支持使用原生代币（如 ETH）和 ERC20 代币进行支付。

## 功能特点

- 支持原生代币（ETH）和 ERC20 代币支付
- 使用 Chainlink Functions 获取商品信息（价格和所有者）
- 自动验证支付金额与商品价格是否匹配
- 支持退款机制
- 安全的资金提取功能

## 技术栈

- Solidity ^0.8.20
- Hardhat
- OpenZeppelin Contracts
- Chainlink Functions

## 项目结构

```
├── contracts/
│   ├── PaymentContract.sol        # 主支付合约
│   ├── oracle/
│   │   ├── ProductOracleChainlink.sol  # Chainlink预言机实现
│   │   └── productInfo.js         # Chainlink Functions源代码
│   └── mocks/                     # 测试用模拟合约
│       ├── MockERC20.sol
│       └── MockProductOracle.sol
├── scripts/
│   ├── deploy.js                  # 部署脚本
│   └── request-product-info.js    # 请求商品信息脚本
├── test/
│   └── PaymentContract.test.js    # 测试脚本
├── .env.example                   # 环境变量示例
├── hardhat.config.js              # Hardhat配置
└── README.md                      # 项目说明
```

## 安装

1. 克隆仓库：

```bash
git clone <repository-url>
cd xfans-contract
```

2. 安装依赖：

```bash
npm install
```

3. 复制环境变量示例文件并填写必要信息：

```bash
cp .env.example .env
```

## 配置 Chainlink Functions

要使用 Chainlink Functions，您需要完成以下步骤：

1. 访问 [Chainlink Functions 订阅管理器](https://functions.chain.link/)
2. 连接您的钱包并创建一个新的订阅
3. 为您的订阅添加 LINK 代币
4. 将您的 ProductOracleChainlink 合约地址添加为消费者
5. 在 .env 文件中设置您的订阅 ID

## 部署

1. 编译合约：

```bash
npx hardhat compile
```

2. 部署到测试网（Sepolia）：

```bash
npx hardhat run scripts/deploy.js --network sepolia
```

部署完成后，记录下 PaymentContract 和 ProductOracleChainlink 的地址，并将 ProductOracleChainlink 地址添加到 .env 文件中：

```
PRODUCT_ORACLE_ADDRESS=your_oracle_contract_address
```

## 使用 Chainlink Functions 更新商品信息

1. 确保您已经在 Chainlink Functions 订阅管理器中添加了您的合约地址作为消费者
2. 运行请求脚本，提供商品 ID：

```bash
npx hardhat run scripts/request-product-info.js --network sepolia product123
```

## 测试

运行测试：

```bash
npx hardhat test
```

## 与合约交互

### 支付流程

1. 用户选择商品并获取商品 ID
2. 用户选择支付方式（原生代币或 ERC20 代币）
3. 如果使用 ERC20 代币，用户需要先授权支付合约使用代币
4. 用户调用相应的支付函数（`payWithNative` 或 `payWithERC20`）
5. 合约通过预言机获取商品信息并验证价格
6. 如果价格匹配，支付成功；否则退款

### 示例代码（前端）

```javascript
// 使用ethers.js与合约交互
const { ethers } = require("ethers");
const paymentContractABI = require("./abis/PaymentContract.json");

// 连接到提供者
const provider = new ethers.providers.Web3Provider(window.ethereum);
const signer = provider.getSigner();

// 创建合约实例
const paymentContract = new ethers.Contract(
  paymentContractAddress,
  paymentContractABI,
  signer
);

// 使用原生代币支付
async function payWithNative(productId, amount) {
  const tx = await paymentContract.payWithNative(productId, {
    value: ethers.utils.parseEther(amount),
  });
  await tx.wait();
  console.log("支付成功！");
}

// 使用ERC20代币支付
async function payWithERC20(tokenAddress, productId, amount) {
  // 先授权
  const erc20 = new ethers.Contract(
    tokenAddress,
    ["function approve(address spender, uint256 amount) returns (bool)"],
    signer
  );

  const amountWei = ethers.utils.parseEther(amount);
  await erc20.approve(paymentContractAddress, amountWei);

  // 然后支付
  const tx = await paymentContract.payWithERC20(
    tokenAddress,
    amountWei,
    productId
  );
  await tx.wait();
  console.log("支付成功！");
}
```

## 安全考虑

- 所有敏感操作都有权限控制
- 使用 ReentrancyGuard 防止重入攻击
- 验证所有外部输入
- 使用自定义错误代替字符串错误消息，以节省 gas
- 在转账前验证余额

## 许可证

MIT
