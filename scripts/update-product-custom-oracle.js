// 更新自定义预言机商品信息脚本
const hre = require("hardhat");
require("dotenv").config();

async function main() {
  console.log("开始更新自定义预言机商品信息...");

  // 获取部署账户
  const [deployer] = await hre.ethers.getSigners();
  console.log(`使用账户: ${deployer.address}`);

  // 获取预言机合约实例
  const customOracleAddress = process.env.CUSTOM_ORACLE_ADDRESS;
  if (!customOracleAddress) {
    console.error("请在.env文件中设置CUSTOM_ORACLE_ADDRESS");
    process.exit(1);
  }

  const CustomProductOracle = await hre.ethers.getContractFactory(
    "CustomProductOracle"
  );
  const customOracle = CustomProductOracle.attach(customOracleAddress);

  // 从环境变量或命令行参数获取商品ID
  let productId = process.env.PRODUCT_ID;
  let productPrice = process.env.PRODUCT_PRICE || "0.1"; // 默认0.1 ETH
  let productOwner = process.env.PRODUCT_OWNER || deployer.address; // 默认为部署者地址

  // 如果没有设置环境变量，提示用户
  if (!productId) {
    console.error("请提供商品ID，可以通过以下方式之一：");
    console.error(
      "1. 设置环境变量: PRODUCT_ID=product123 PRODUCT_PRICE=0.2 PRODUCT_OWNER=0x... npx hardhat run scripts/update-product-custom-oracle.js --network sepolia"
    );
    console.error("2. 在 .env 文件中添加 PRODUCT_ID=product123");
    process.exit(1);
  }

  // 将价格转换为wei
  const price = hre.ethers.parseEther(productPrice);

  console.log(`更新商品ID: ${productId} 的信息...`);
  console.log(`价格: ${productPrice} ETH (${price} wei)`);
  console.log(`所有者: ${productOwner}`);

  try {
    // 检查调用者是否为授权更新者
    const isAuthorized = await customOracle.isAuthorizedUpdater(
      deployer.address
    );
    console.log(`当前账户是否为授权更新者: ${isAuthorized}`);

    if (!isAuthorized) {
      console.error("错误: 当前账户不是授权更新者，无法更新商品信息");
      process.exit(1);
    }

    // 发送交易
    const tx = await customOracle.updateProductInfo(
      productId,
      price,
      productOwner
    );
    console.log("交易已发送，等待确认...");
    console.log(`交易哈希: ${tx.hash}`);
    await tx.wait();

    console.log("商品信息更新成功！");

    // 验证更新是否成功
    const productInfo = await customOracle.getProductInfo(productId);
    console.log("商品信息验证:");
    console.log(`价格: ${hre.ethers.formatEther(productInfo[0])} ETH`);
    console.log(`所有者: ${productInfo[1]}`);
  } catch (error) {
    console.error("更新商品信息失败:", error.message);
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
