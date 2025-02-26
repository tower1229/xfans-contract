// 设置Chainlink订阅ID脚本
const hre = require("hardhat");
require("dotenv").config();

async function main() {
  console.log("开始设置Chainlink订阅ID...");

  // 获取部署账户
  const [deployer] = await hre.ethers.getSigners();
  console.log(`使用账户: ${deployer.address}`);

  // 获取预言机合约实例
  const productOracleAddress = process.env.PRODUCT_ORACLE_ADDRESS;
  if (!productOracleAddress) {
    console.error("请在.env文件中设置PRODUCT_ORACLE_ADDRESS");
    process.exit(1);
  }

  // 获取订阅ID
  const subscriptionId = process.env.CHAINLINK_SUBSCRIPTION_ID;
  if (!subscriptionId) {
    console.error("请在.env文件中设置CHAINLINK_SUBSCRIPTION_ID");
    process.exit(1);
  }

  // 验证订阅ID是否为有效数字
  if (
    !/^\d+$/.test(subscriptionId) ||
    subscriptionId === "your_subscription_id"
  ) {
    console.error(
      `错误: CHAINLINK_SUBSCRIPTION_ID "${subscriptionId}" 不是有效的数字`
    );
    process.exit(1);
  }

  console.log(`预言机合约地址: ${productOracleAddress}`);
  console.log(`要设置的订阅ID: ${subscriptionId}`);

  try {
    const ProductOracleChainlink = await hre.ethers.getContractFactory(
      "ProductOracleChainlink"
    );
    const productOracle = ProductOracleChainlink.attach(productOracleAddress);

    // 检查当前所有者
    const owner = await productOracle.owner();
    console.log(`合约所有者: ${owner}`);

    if (owner.toLowerCase() !== deployer.address.toLowerCase()) {
      console.error("错误: 当前账户不是合约所有者，无法设置订阅ID");
      console.error("请使用合约所有者账户，或者将所有权转移给当前账户");
      process.exit(1);
    }

    // 检查当前订阅ID
    const currentSubscriptionId = await productOracle.subscriptionId();
    console.log(`当前订阅ID: ${currentSubscriptionId.toString()}`);

    if (currentSubscriptionId.toString() === subscriptionId) {
      console.log("订阅ID已经设置为指定值，无需更改");
      process.exit(0);
    }

    // 设置订阅ID
    console.log("设置订阅ID...");
    const tx = await productOracle.setSubscriptionId(subscriptionId, {
      gasLimit: 500000, // 增加 gas 限制
    });
    console.log(`交易已发送，交易哈希: ${tx.hash}`);
    console.log("等待交易确认...");

    const receipt = await tx.wait();
    console.log(`交易已确认，区块号: ${receipt.blockNumber}`);

    // 验证设置是否成功
    const newSubscriptionId = await productOracle.subscriptionId();
    console.log(`新的订阅ID: ${newSubscriptionId.toString()}`);

    if (newSubscriptionId.toString() === subscriptionId) {
      console.log("订阅ID设置成功！");
    } else {
      console.error("订阅ID设置失败，请检查交易详情");
    }
  } catch (error) {
    console.error("设置订阅ID失败:", error.message);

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
