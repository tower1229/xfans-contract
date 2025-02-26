# 自定义商品预言机使用指南

## 概述

我们实现了一个自定义的商品预言机合约，提供以下功能：

1. 更新单个商品信息
2. 批量更新多个商品信息
3. 查询商品信息
4. 管理授权更新者

## 部署合约

首先，需要部署自定义预言机合约：

```bash
# 部署到Sepolia测试网
npx hardhat run scripts/deploy-custom-oracle.js --network sepolia

# 部署到本地网络
npx hardhat run scripts/deploy-custom-oracle.js --network localhost
```

部署成功后，将输出的合约地址添加到`.env`文件中：

```
CUSTOM_ORACLE_ADDRESS=0x...
```

## 更新商品信息

### 更新单个商品

```bash
# 更新单个商品信息
PRODUCT_ID=product123 PRODUCT_PRICE=0.1 npx hardhat run scripts/update-product-custom-oracle.js --network sepolia

# 指定商品所有者
PRODUCT_ID=product123 PRODUCT_PRICE=0.1 PRODUCT_OWNER=0x... npx hardhat run scripts/update-product-custom-oracle.js --network sepolia
```

### 批量更新商品

1. 首先，创建一个包含商品信息的 JSON 文件，例如`products.json`：

```json
[
  {
    "id": "product1",
    "price": "0.1",
    "owner": "0x34d0B59D2E1262FD04445F7768F649fF6DC431a7"
  },
  {
    "id": "product2",
    "price": "0.2",
    "owner": "0x34d0B59D2E1262FD04445F7768F649fF6DC431a7"
  }
]
```

2. 然后，运行批量更新脚本：

```bash
PRODUCTS_FILE=./products.json npx hardhat run scripts/batch-update-products.js --network sepolia
```

## 查询商品信息

```bash
# 查询商品信息
PRODUCT_ID=product123 npx hardhat run scripts/get-product-custom-oracle.js --network sepolia
```

## 管理授权更新者

自定义预言机合约使用授权更新者机制来控制谁可以更新商品信息。默认情况下，合约部署者是唯一的授权更新者。

您可以通过合约的`setUpdaterAuthorization`函数添加或移除授权更新者：

```solidity
// 添加授权更新者
customOracle.setUpdaterAuthorization(updaterAddress, true);

// 移除授权更新者
customOracle.setUpdaterAuthorization(updaterAddress, false);
```

## 与支付合约集成

在部署支付合约时，使用自定义预言机的地址作为构造函数参数：

```javascript
const PaymentContract = await hre.ethers.getContractFactory("PaymentContract");
const paymentContract = await PaymentContract.deploy(customOracleAddress);
```

## 安全注意事项

1. 确保只有受信任的地址被添加为授权更新者。
2. 在生产环境中，应考虑实现更复杂的安全机制，如多重签名或时间锁定。

## 故障排除

如果遇到问题，请检查：

1. 确保您的账户是授权更新者。
2. 确保您的账户有足够的 ETH 支付 gas 费用。
3. 检查商品 ID 是否正确。
4. 检查合约地址是否正确设置在`.env`文件中。
