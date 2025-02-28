const hre = require("hardhat");
require("dotenv").config();

async function main() {
  console.log("查询支付合约配置...");

  // 检查是否有合约地址
  const paymentContractAddress = process.env.PAYMENT_CONTRACT_ADDRESS;
  if (!paymentContractAddress) {
    console.error("错误: 未在.env文件中找到PAYMENT_CONTRACT_ADDRESS");
    console.error("请在.env文件中设置PAYMENT_CONTRACT_ADDRESS后重试");
    process.exit(1);
  }

  console.log(`查询合约: ${paymentContractAddress}`);

  // 获取合约实例
  const PaymentContract = await hre.ethers.getContractFactory(
    "PaymentContract"
  );
  const paymentContract = PaymentContract.attach(paymentContractAddress);

  // 获取当前合约配置
  try {
    const currentVerifier = await paymentContract.verifierAddress();
    const currentSellerShare = await paymentContract.sellerShareBps();
    const currentOrderExpiration = await paymentContract.orderExpiration();
    const currentMaxOrderAmount = await paymentContract.maxOrderAmount();
    const isPaused = await paymentContract.paused();
    const owner = await paymentContract.owner();

    console.log("\n当前合约配置:");
    console.log({
      paymentContract: paymentContractAddress,
      owner: owner,
      verifierAddress: currentVerifier,
      sellerShareBps: Number(currentSellerShare),
      platformShareBps: 100 - Number(currentSellerShare),
      orderExpirationTime: `${currentOrderExpiration.toString()}秒 (${
        Number(currentOrderExpiration) / 3600
      }小时)`,
      maxOrderAmount: currentMaxOrderAmount.toString(),
      isPaused: isPaused,
    });

    // 检查配置与.env文件是否一致
    console.log("\n配置检查:");

    const envVerifier = process.env.VERIFIER_ADDRESS;
    if (
      envVerifier &&
      envVerifier.toLowerCase() !== currentVerifier.toLowerCase()
    ) {
      console.log(
        `警告: .env中的验证者地址(${envVerifier})与合约中的(${currentVerifier})不一致`
      );
    } else {
      console.log(`验证者地址: 一致 (${currentVerifier})`);
    }

    const envSellerShare = process.env.SELLER_SHARE_BPS;
    if (
      envSellerShare &&
      Number(envSellerShare) !== Number(currentSellerShare)
    ) {
      console.log(
        `警告: .env中的卖家分润比例(${envSellerShare}%)与合约中的(${currentSellerShare}%)不一致`
      );
    } else {
      console.log(`卖家分润比例: 一致 (${currentSellerShare}%)`);
    }

    const envOrderExpiration = process.env.ORDER_EXPIRATION_TIME;
    if (
      envOrderExpiration &&
      Number(envOrderExpiration) !== Number(currentOrderExpiration)
    ) {
      console.log(
        `警告: .env中的订单过期时间(${envOrderExpiration}秒)与合约中的(${currentOrderExpiration}秒)不一致`
      );
    } else {
      console.log(`订单过期时间: 一致 (${currentOrderExpiration}秒)`);
    }

    const envMaxOrderAmount = process.env.MAX_ORDER_AMOUNT;
    if (
      envMaxOrderAmount &&
      envMaxOrderAmount !== currentMaxOrderAmount.toString()
    ) {
      console.log(
        `警告: .env中的最大订单金额(${envMaxOrderAmount})与合约中的(${currentMaxOrderAmount})不一致`
      );
    } else {
      console.log(`最大订单金额: 一致 (${currentMaxOrderAmount})`);
    }
  } catch (error) {
    console.error("获取当前合约配置失败:", error.message);
  }
}

// 执行查询
main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
