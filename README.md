# 电商平台支付合约

这是一个基于区块链的电商平台支付系统，使用自定义预言机获取商品信息。该系统支持使用原生代币（如 ETH）和 ERC20 代币进行支付。

## 功能特点

- 支持原生代币（ETH）和 ERC20 代币支付
- 使用自定义预言机获取商品信息（价格和所有者）
- 自动验证支付金额与商品价格是否匹配
- 支持退款机制
- 安全的资金提取功能

## 技术栈

- Solidity ^0.8.20
- Hardhat
- OpenZeppelin Contracts

## 项目结构

```
├── contracts/
│   ├── PaymentContract.sol        # 主支付合约
│   ├── oracle/
│   │   └── CustomProductOracle.sol  # 自定义预言机实现
│   └── mocks/                     # 测试用模拟合约
│       ├── MockERC20.sol
│       └── MockProductOracle.sol
├── scripts/
│   ├── deploy.js                  # 部署脚本
│   ├── update-product-custom-oracle.js  # 更新商品信息脚本
│   ├── get-product-custom-oracle.js     # 获取商品信息脚本
│   ├── batch-update-products.js         # 批量更新商品信息脚本
│   └── add-updater.js                   # 添加更新者脚本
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

## 部署

1. 编译合约：

```bash
npx hardhat compile
```

2. 部署到测试网（Sepolia）：

```bash
npx hardhat run scripts/deploy.js --network sepolia
```

部署完成后，记录下 PaymentContract 和 CustomProductOracle 的地址，并将 CustomProductOracle 地址添加到 .env 文件中：

```
PRODUCT_ORACLE_ADDRESS=your_oracle_contract_address
```

## 使用自定义预言机更新商品信息

1. 添加更新者（如果需要）：

```bash
npm run add-updater
```

2. 更新单个商品信息：

```bash
npm run update-product
```

3. 批量更新商品信息：

```bash
npm run batch-update
```

4. 获取商品信息：

```bash
npm run get-product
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
