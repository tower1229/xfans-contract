// 检查预言机合约状态脚本
const hre = require("hardhat");
require("dotenv").config();

async function main() {
  console.log("开始检查预言机合约状态...");

  // 获取部署账户
  const [deployer] = await hre.ethers.getSigners();
  console.log(`使用账户: ${deployer.address}`);

  // 获取预言机合约实例
  const productOracleAddress = process.env.PRODUCT_ORACLE_ADDRESS;
  if (!productOracleAddress) {
    console.error("请在.env文件中设置PRODUCT_ORACLE_ADDRESS");
    process.exit(1);
  }

  console.log(`预言机合约地址: ${productOracleAddress}`);

  try {
    const ProductOracleChainlink = await hre.ethers.getContractFactory(
      "ProductOracleChainlink"
    );
    const productOracle = ProductOracleChainlink.attach(productOracleAddress);

    // 检查合约基本信息
    console.log("\n=== 合约基本信息 ===");
    const owner = await productOracle.owner();
    console.log(`合约所有者: ${owner}`);
    console.log(`当前调用者: ${deployer.address}`);
    console.log(
      `是否为所有者: ${
        owner.toLowerCase() === deployer.address.toLowerCase() ? "是" : "否"
      }`
    );

    // 检查Chainlink配置
    console.log("\n=== Chainlink配置 ===");
    const router = await productOracle.router();
    console.log(`Router地址: ${router}`);
    const donId = await productOracle.donId();
    console.log(`DON ID: ${donId}`);
    const subscriptionId = await productOracle.subscriptionId();
    console.log(`订阅ID: ${subscriptionId.toString()}`);
    const gasLimit = await productOracle.gasLimit();
    console.log(`Gas限制: ${gasLimit.toString()}`);

    // 检查是否有权限调用
    if (owner.toLowerCase() !== deployer.address.toLowerCase()) {
      console.warn(
        "\n警告: 当前账户不是合约所有者，无法调用 onlyOwner 限制的函数"
      );
      console.warn("请使用合约所有者账户，或者将所有权转移给当前账户");
    }

    // 检查订阅ID
    if (subscriptionId.toString() === "0") {
      console.warn("\n警告: 订阅ID未设置，请先设置有效的订阅ID");
    }

    console.log("\n检查完成！");
  } catch (error) {
    console.error("检查失败:", error.message);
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
