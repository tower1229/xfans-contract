// 添加授权更新者脚本
const hre = require("hardhat");
require("dotenv").config();

async function main() {
  console.log("开始添加授权更新者...");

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

  // 从环境变量获取要添加的更新者地址
  const updaterAddress = process.env.UPDATER_ADDRESS;
  if (!updaterAddress) {
    console.error("请提供要添加的更新者地址，可以通过以下方式之一：");
    console.error(
      "1. 设置环境变量: UPDATER_ADDRESS=0x... npx hardhat run scripts/add-updater.js --network sepolia"
    );
    console.error("2. 在 .env 文件中添加 UPDATER_ADDRESS=0x...");
    process.exit(1);
  }

  console.log(`添加地址: ${updaterAddress} 为授权更新者...`);

  try {
    // 检查调用者是否为合约所有者
    const owner = await customOracle.owner();
    console.log(`合约所有者: ${owner}`);
    console.log(`当前调用者: ${deployer.address}`);

    if (owner.toLowerCase() !== deployer.address.toLowerCase()) {
      console.error("错误: 当前账户不是合约所有者，无法添加授权更新者");
      process.exit(1);
    }

    // 检查地址是否已经是授权更新者
    const isAlreadyAuthorized = await customOracle.isAuthorizedUpdater(
      updaterAddress
    );
    if (isAlreadyAuthorized) {
      console.log(`地址: ${updaterAddress} 已经是授权更新者`);
      process.exit(0);
    }

    // 发送交易
    const tx = await customOracle.setUpdaterAuthorization(updaterAddress, true);
    console.log("交易已发送，等待确认...");
    console.log(`交易哈希: ${tx.hash}`);
    await tx.wait();

    console.log("授权更新者添加成功！");

    // 验证是否添加成功
    const isAuthorized = await customOracle.isAuthorizedUpdater(updaterAddress);
    console.log(
      `验证地址: ${updaterAddress} 是否为授权更新者: ${isAuthorized}`
    );
  } catch (error) {
    console.error("添加授权更新者失败:", error.message);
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
