// 使用更新后的源代码请求商品信息脚本
const hre = require("hardhat");
const fs = require("fs");
const path = require("path");
require("dotenv").config();

async function main() {
  console.log("开始请求商品信息更新 (使用更新后的源代码)...");

  // 获取部署账户
  const [deployer] = await hre.ethers.getSigners();
  console.log(`使用账户: ${deployer.address}`);

  // 获取预言机合约实例
  const productOracleAddress = process.env.PRODUCT_ORACLE_ADDRESS;
  if (!productOracleAddress) {
    console.error("请在.env文件中设置PRODUCT_ORACLE_ADDRESS");
    process.exit(1);
  }

  const ProductOracleChainlink = await hre.ethers.getContractFactory(
    "ProductOracleChainlink"
  );
  const productOracle = ProductOracleChainlink.attach(productOracleAddress);

  // 检查订阅ID是否已设置
  const subscriptionId = await productOracle.subscriptionId();
  if (subscriptionId.toString() === "0") {
    console.error("合约中未设置订阅ID，请先设置订阅ID");
    process.exit(1);
  }

  // 读取更新后的JavaScript源代码
  const sourceFilePath = path.join(
    __dirname,
    "../contracts/oracle/productInfo-updated.js"
  );
  const source = fs.readFileSync(sourceFilePath, "utf8");

  // 从环境变量或命令行参数获取商品ID
  let productId = process.env.PRODUCT_ID;

  // 如果没有设置环境变量，提示用户
  if (!productId) {
    console.error("请提供商品ID，可以通过以下方式之一：");
    console.error(
      "1. 设置环境变量: PRODUCT_ID=product123 npx hardhat run scripts/request-with-updated-source.js --network sepolia"
    );
    console.error("2. 在 .env 文件中添加 PRODUCT_ID=product123");
    process.exit(1);
  }

  const apiUrl = process.env.PRODUCT_API_URL;
  if (!apiUrl) {
    console.error("请在.env文件中设置PRODUCT_API_URL");
    process.exit(1);
  }

  const args = [productId, apiUrl];
  const secrets = "0x"; // 如果有加密的秘密信息，可以在这里设置

  console.log(`请求商品ID: ${productId} 的信息更新...`);
  console.log(`API URL: ${apiUrl}`);

  try {
    // 检查合约状态
    console.log("检查合约状态...");
    console.log(`合约地址: ${productOracleAddress}`);
    console.log(`订阅ID: ${subscriptionId.toString()}`);

    // 检查调用者是否为合约所有者
    const owner = await productOracle.owner();
    console.log(`合约所有者: ${owner}`);
    console.log(`当前调用者: ${deployer.address}`);

    if (owner.toLowerCase() !== deployer.address.toLowerCase()) {
      console.warn("警告: 当前调用者不是合约所有者，可能没有权限调用此函数");
    }

    // 检查源代码长度
    console.log(`源代码长度: ${source.length} 字符`);
    if (source.length > 10000) {
      console.warn("警告: 源代码可能过长，可能会导致gas不足");
    }

    // 检查Gas限制
    const gasLimit = await productOracle.gasLimit();
    console.log(`合约Gas限制: ${gasLimit.toString()}`);
    if (gasLimit.toString() < "1000000") {
      console.warn("警告: 合约Gas限制可能不足，建议先运行 set-gas-limit 脚本");
    }

    // 发送请求
    console.log("发送请求...");
    const tx = await productOracle.requestProductInfo(
      productId,
      source,
      args,
      secrets,
      { gasLimit: 1500000 } // 增加 gas 限制
    );
    console.log("交易已发送，等待确认...");
    console.log(`交易哈希: ${tx.hash}`);
    const receipt = await tx.wait();

    // 从事件中获取请求ID
    const requestSentEvent = receipt.logs.find(
      (log) => log.fragment && log.fragment.name === "RequestSent"
    );

    if (requestSentEvent) {
      const requestId = requestSentEvent.args[0];
      console.log(`请求已发送，请求ID: ${requestId}`);
      console.log("请等待Chainlink节点处理请求并回调...");
      console.log("您可以在Chainlink Functions UI中查看请求状态");
    } else {
      console.log("请求已发送，但无法获取请求ID");
    }
  } catch (error) {
    console.error("请求失败:", error.message);

    // 提取更详细的错误信息
    if (error.data) {
      console.error("错误数据:", error.data);
    }

    if (error.transaction) {
      console.error("交易数据:", {
        from: error.transaction.from,
        to: error.transaction.to,
        data: error.transaction.data.substring(0, 100) + "...", // 只显示部分数据
      });
    }

    if (error.message.includes("insufficient funds")) {
      console.error("可能是因为订阅中没有足够的LINK代币");
    } else if (error.message.includes("execution reverted")) {
      console.error("合约执行被回滚，可能的原因:");
      console.error("1. 调用者不是合约所有者（onlyOwner 限制）");
      console.error("2. 订阅ID无效或未在Chainlink Functions中正确设置");
      console.error("3. 源代码格式不正确或过长");
      console.error("4. Gas不足");
    }

    process.exit(1);
  }
}

// 执行脚本
main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error("未捕获的错误:", error);
    process.exit(1);
  });
