const hre = require("hardhat");
require("dotenv").config();

async function main() {
  console.log("开始更新支付合约配置...");

  // 获取部署账户
  const [deployer] = await hre.ethers.getSigners();
  console.log(`使用账户: ${deployer.address} 进行更新`);

  // 检查是否有合约地址
  const paymentContractAddress = process.env.PAYMENT_CONTRACT_ADDRESS;
  if (!paymentContractAddress) {
    console.error("错误: 未在.env文件中找到PAYMENT_CONTRACT_ADDRESS");
    console.error("请在.env文件中设置PAYMENT_CONTRACT_ADDRESS后重试");
    process.exit(1);
  }

  console.log(`将更新合约: ${paymentContractAddress}`);

  // 获取合约实例
  const PaymentContract = await hre.ethers.getContractFactory(
    "PaymentContract"
  );
  const paymentContract = PaymentContract.attach(paymentContractAddress);

  // 检查是否有验证者地址
  let verifierAddress = process.env.VERIFIER_ADDRESS;
  if (verifierAddress) {
    console.log(`更新验证者地址为: ${verifierAddress}...`);
    try {
      const tx = await paymentContract.setVerifierAddress(verifierAddress);
      await tx.wait();
      console.log("验证者地址更新成功");
    } catch (error) {
      console.error("更新验证者地址失败:", error.message);
    }
  }

  // 获取分润比例
  let sellerShareBps = process.env.SELLER_SHARE_BPS;
  if (sellerShareBps) {
    sellerShareBps = parseInt(sellerShareBps);
    if (
      !isNaN(sellerShareBps) &&
      sellerShareBps >= 0 &&
      sellerShareBps <= 100
    ) {
      console.log(`更新卖家分润比例为: ${sellerShareBps}%...`);
      try {
        const tx = await paymentContract.setSellerShare(sellerShareBps);
        await tx.wait();
        console.log("卖家分润比例更新成功");
      } catch (error) {
        console.error("更新卖家分润比例失败:", error.message);
      }
    } else {
      console.log("警告: SELLER_SHARE_BPS必须是0-100之间的整数，跳过更新");
    }
  }

  // 获取订单过期时间
  let orderExpirationTime = process.env.ORDER_EXPIRATION_TIME;
  if (orderExpirationTime) {
    orderExpirationTime = parseInt(orderExpirationTime);
    if (!isNaN(orderExpirationTime) && orderExpirationTime > 0) {
      console.log(`更新订单过期时间为: ${orderExpirationTime}秒...`);
      try {
        const tx = await paymentContract.setOrderExpiration(
          orderExpirationTime
        );
        await tx.wait();
        console.log("订单过期时间更新成功");
      } catch (error) {
        console.error("更新订单过期时间失败:", error.message);
      }
    } else {
      console.log("警告: ORDER_EXPIRATION_TIME必须是大于0的整数，跳过更新");
    }
  }

  // 获取最大订单金额
  let maxOrderAmount = process.env.MAX_ORDER_AMOUNT;
  if (maxOrderAmount) {
    if (/^\d+$/.test(maxOrderAmount)) {
      console.log(`更新最大订单金额为: ${maxOrderAmount}...`);
      try {
        const tx = await paymentContract.setMaxOrderAmount(maxOrderAmount);
        await tx.wait();
        console.log("最大订单金额更新成功");
      } catch (error) {
        console.error("更新最大订单金额失败:", error.message);
      }
    } else {
      console.log("警告: MAX_ORDER_AMOUNT必须是有效的数字字符串，跳过更新");
    }
  }

  // 获取当前合约配置
  try {
    const currentVerifier = await paymentContract.verifierAddress();
    const currentSellerShare = await paymentContract.sellerShareBps();
    const currentOrderExpiration = await paymentContract.orderExpiration();
    const currentMaxOrderAmount = await paymentContract.maxOrderAmount();

    console.log("\n当前合约配置:");
    console.log({
      paymentContract: paymentContractAddress,
      verifierAddress: currentVerifier,
      sellerShareBps: currentSellerShare,
      orderExpirationTime: currentOrderExpiration.toString(),
      maxOrderAmount: currentMaxOrderAmount.toString(),
    });
  } catch (error) {
    console.error("获取当前合约配置失败:", error.message);
  }

  console.log("\n配置更新完成！");
}

// 执行更新
main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
