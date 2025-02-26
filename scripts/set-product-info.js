// 手动设置商品信息脚本
const hre = require("hardhat");
require("dotenv").config();

async function main() {
  console.log("开始手动设置商品信息...");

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
      "1. 设置环境变量: PRODUCT_ID=product123 npx hardhat run scripts/set-product-info.js --network sepolia"
    );
    console.error("2. 在 .env 文件中添加 PRODUCT_ID=product123");
    process.exit(1);
  }

  // 设置商品信息
  const price = hre.ethers.parseEther("0.1"); // 0.1 ETH
  const owner = deployer.address; // 使用部署者地址作为商品所有者

  console.log(`设置商品ID: ${productId} 的信息...`);
  console.log(`价格: ${hre.ethers.formatEther(price)} ETH`);
  console.log(`所有者: ${owner}`);

  try {
    // 检查调用者是否为合约所有者
    const contractOwner = await productOracle.owner();
    console.log(`合约所有者: ${contractOwner}`);
    console.log(`当前调用者: ${deployer.address}`);

    if (contractOwner.toLowerCase() !== deployer.address.toLowerCase()) {
      console.error("错误: 当前调用者不是合约所有者，无法设置商品信息");
      process.exit(1);
    }

    // 发送交易
    const tx = await productOracle.setProductInfo(productId, price, owner);
    console.log("交易已发送，等待确认...");
    console.log(`交易哈希: ${tx.hash}`);
    await tx.wait();

    console.log("商品信息设置成功！");

    // 验证设置是否成功
    const productInfo = await productOracle.getProductInfo(productId);
    console.log("商品信息验证:");
    console.log(`价格: ${hre.ethers.formatEther(productInfo[0])} ETH`);
    console.log(`所有者: ${productInfo[1]}`);
  } catch (error) {
    console.error("设置商品信息失败:", error.message);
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
