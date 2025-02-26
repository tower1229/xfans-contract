// 设置Gas限制脚本
const hre = require("hardhat");
require("dotenv").config();

async function main() {
  console.log("开始设置Gas限制...");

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

  // 检查当前Gas限制
  const currentGasLimit = await productOracle.gasLimit();
  console.log(`当前Gas限制: ${currentGasLimit.toString()}`);

  // 设置新的Gas限制
  const newGasLimit = 1000000;
  console.log(`设置新的Gas限制: ${newGasLimit}`);

  try {
    // 检查调用者是否为合约所有者
    const owner = await productOracle.owner();
    console.log(`合约所有者: ${owner}`);
    console.log(`当前调用者: ${deployer.address}`);

    if (owner.toLowerCase() !== deployer.address.toLowerCase()) {
      console.error("错误: 当前调用者不是合约所有者，无法设置Gas限制");
      process.exit(1);
    }

    // 发送交易
    const tx = await productOracle.setGasLimit(newGasLimit);
    console.log("交易已发送，等待确认...");
    console.log(`交易哈希: ${tx.hash}`);
    await tx.wait();

    // 验证新的Gas限制
    const updatedGasLimit = await productOracle.gasLimit();
    console.log(`更新后的Gas限制: ${updatedGasLimit.toString()}`);
    console.log("Gas限制设置成功！");
  } catch (error) {
    console.error("设置Gas限制失败:", error.message);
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
