const hre = require("hardhat");
require("dotenv").config();

async function main() {
  console.log("开始部署支付合约...");

  // 获取部署账户
  const [deployer] = await hre.ethers.getSigners();
  console.log(`使用账户: ${deployer.address} 进行部署`);

  // 检查是否有预言机地址
  let customOracleAddress = process.env.CUSTOM_ORACLE_ADDRESS;

  if (!customOracleAddress) {
    console.log("警告: 未在.env文件中找到CUSTOM_ORACLE_ADDRESS");
    console.log("您需要在部署后手动设置预言机地址");
  } else {
    console.log(`将使用预言机地址: ${customOracleAddress}`);
  }

  // 部署PaymentContract
  console.log("部署PaymentContract...");
  const PaymentContract = await hre.ethers.getContractFactory(
    "PaymentContract"
  );
  const paymentContract = await PaymentContract.deploy();
  await paymentContract.waitForDeployment();
  const paymentContractAddress = await paymentContract.getAddress();
  console.log(`PaymentContract已部署到: ${paymentContractAddress}`);

  // 如果有预言机地址，则设置到PaymentContract
  if (customOracleAddress) {
    console.log("将预言机地址设置到PaymentContract...");
    const setOracleTx = await paymentContract.setProductOracle(
      customOracleAddress
    );
    await setOracleTx.wait();
    console.log("预言机地址设置完成");
  }

  console.log("\n支付合约部署完成！");
  console.log({
    paymentContract: paymentContractAddress,
    customOracle: customOracleAddress || "未设置",
  });

  console.log("\n后续步骤:");
  if (!customOracleAddress) {
    console.log("1. 部署预言机合约 (使用deploy-oracle.js)");
    console.log("2. 将预言机地址添加到.env文件: CUSTOM_ORACLE_ADDRESS=<地址>");
    console.log("3. 手动设置预言机地址到支付合约:");
    console.log(
      `   - 调用合约 ${paymentContractAddress} 的setProductOracle方法`
    );
  } else {
    console.log("1. 使用update-product-custom-oracle.js脚本更新商品信息");
    console.log("2. 使用get-product-custom-oracle.js脚本查询商品信息");
  }
}

// 执行部署
main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
