const hre = require("hardhat");
require("dotenv").config();

async function main() {
  console.log("开始部署预言机合约...");

  // 获取部署账户
  const [deployer] = await hre.ethers.getSigners();
  console.log(`使用账户: ${deployer.address} 进行部署`);

  // 部署CustomProductOracle
  console.log("部署CustomProductOracle...");
  const CustomProductOracle = await hre.ethers.getContractFactory(
    "CustomProductOracle"
  );
  const customOracle = await CustomProductOracle.deploy();
  await customOracle.waitForDeployment();
  const customOracleAddress = await customOracle.getAddress();
  console.log(`CustomProductOracle已部署到: ${customOracleAddress}`);

  // 测试更新商品信息功能
  console.log("\n测试更新商品信息...");
  const testProductId = "test123";
  const testPrice = hre.ethers.parseEther("0.1"); // 0.1 ETH
  const testOwner = deployer.address;

  console.log(`更新测试商品信息 (ID: ${testProductId})...`);
  const tx = await customOracle.updateProductInfo(
    testProductId,
    testPrice,
    testOwner
  );
  await tx.wait();
  console.log("商品信息已更新");

  // 测试获取商品信息功能
  console.log("\n获取商品信息...");
  const productInfo = await customOracle.getProductInfo(testProductId);
  console.log(`价格: ${hre.ethers.formatEther(productInfo[0])} ETH`);
  console.log(`所有者: ${productInfo[1]}`);

  console.log("\n预言机合约部署完成！");
  console.log({
    customOracle: customOracleAddress,
  });

  console.log("\n后续步骤:");
  console.log(
    "1. 将CustomProductOracle地址添加到.env文件: CUSTOM_ORACLE_ADDRESS=" +
      customOracleAddress
  );
  console.log("2. 使用deploy-payment.js脚本部署支付合约");
  console.log("3. 使用update-product脚本更新商品信息");
  console.log("4. 使用get-product-custom-oracle.js脚本查询商品信息");
}

// 执行部署
main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
