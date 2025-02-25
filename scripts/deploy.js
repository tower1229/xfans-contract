const { ethers, network } = require("hardhat");

async function main() {
  console.log("开始部署到网络:", network.name);

  // 获取合约工厂
  const PaymentContract = await ethers.getContractFactory("PaymentContract");

  // 正确部署合约 - 移除错误的参数
  const contract = await PaymentContract.deploy();

  await contract.waitForDeployment();
  console.log("合约已部署到地址:", await contract.getAddress());

  // 如果你想在部署后输出网络信息，可以这样做
  console.log("Hello from", network.name);
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
