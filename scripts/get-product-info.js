// 获取商品信息脚本
const hre = require("hardhat");
require("dotenv").config();

async function main() {
  console.log("开始获取商品信息...");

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

  // 从环境变量或命令行参数获取商品ID
  let productId = process.env.PRODUCT_ID;

  // 如果没有设置环境变量，提示用户
  if (!productId) {
    console.error("请提供商品ID，可以通过以下方式之一：");
    console.error(
      "1. 设置环境变量: PRODUCT_ID=product123 npx hardhat run scripts/get-product-info.js --network sepolia"
    );
    console.error("2. 在 .env 文件中添加 PRODUCT_ID=product123");
    process.exit(1);
  }

  console.log(`获取商品ID: ${productId} 的信息...`);

  try {
    // 获取商品信息
    const productInfo = await productOracle.getProductInfo(productId);

    console.log("商品信息:");
    console.log(`价格: ${hre.ethers.formatEther(productInfo[0])} ETH`);
    console.log(`所有者: ${productInfo[1]}`);
  } catch (error) {
    console.error("获取商品信息失败:", error.message);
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
