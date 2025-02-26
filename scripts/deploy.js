const hre = require("hardhat");
require("dotenv").config();

async function main() {
  console.log("开始部署合约...");

  // 获取部署账户
  const [deployer] = await hre.ethers.getSigners();
  console.log(`使用账户: ${deployer.address} 进行部署`);

  // 部署PaymentContract
  console.log("部署PaymentContract...");
  const PaymentContract = await hre.ethers.getContractFactory(
    "PaymentContract"
  );
  const paymentContract = await PaymentContract.deploy();
  await paymentContract.waitForDeployment();
  const paymentContractAddress = await paymentContract.getAddress();
  console.log(`PaymentContract已部署到: ${paymentContractAddress}`);

  // 部署ProductOracleChainlink
  console.log("部署ProductOracleChainlink...");
  const functionsRouter = process.env.CHAINLINK_FUNCTIONS_ROUTER;
  const donId = process.env.CHAINLINK_DON_ID;

  if (!functionsRouter || !donId) {
    console.error(
      "请在.env文件中设置CHAINLINK_FUNCTIONS_ROUTER和CHAINLINK_DON_ID"
    );
    process.exit(1);
  }

  const ProductOracleChainlink = await hre.ethers.getContractFactory(
    "ProductOracleChainlink"
  );
  const productOracle = await ProductOracleChainlink.deploy(
    functionsRouter,
    donId
  );
  await productOracle.waitForDeployment();
  const productOracleAddress = await productOracle.getAddress();
  console.log(`ProductOracleChainlink已部署到: ${productOracleAddress}`);

  // 设置订阅ID
  const subscriptionId = process.env.CHAINLINK_SUBSCRIPTION_ID;
  if (subscriptionId) {
    // 验证订阅ID是否为有效数字
    if (
      !/^\d+$/.test(subscriptionId) ||
      subscriptionId === "your_subscription_id"
    ) {
      console.warn(
        `警告: CHAINLINK_SUBSCRIPTION_ID "${subscriptionId}" 不是有效的数字。请部署后手动设置有效的订阅ID。`
      );
    } else {
      console.log(`设置Chainlink订阅ID: ${subscriptionId}...`);
      try {
        const tx = await productOracle.setSubscriptionId(subscriptionId);
        await tx.wait();
        console.log("订阅ID设置完成");
      } catch (error) {
        console.error(`设置订阅ID失败: ${error.message}`);
        console.warn("请部署后手动设置有效的订阅ID");
      }
    }
  } else {
    console.warn("未设置CHAINLINK_SUBSCRIPTION_ID，请部署后手动设置");
  }

  // 将预言机地址设置到PaymentContract
  console.log("将预言机地址设置到PaymentContract...");
  const setOracleTx = await paymentContract.setProductOracle(
    productOracleAddress
  );
  await setOracleTx.wait();
  console.log("预言机地址设置完成");

  console.log("部署完成！");
  console.log({
    paymentContract: paymentContractAddress,
    productOracle: productOracleAddress,
  });

  console.log("\n后续步骤:");
  console.log(
    "1. 将ProductOracleChainlink地址添加到.env文件: PRODUCT_ORACLE_ADDRESS=" +
      productOracleAddress
  );
  console.log("2. 在Chainlink Functions UI中创建订阅并添加LINK代币");
  console.log("3. 将ProductOracleChainlink合约地址添加为消费者");
  console.log("4. 更新.env文件中的CHAINLINK_SUBSCRIPTION_ID为有效的数字ID");
}

// 执行部署
main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
