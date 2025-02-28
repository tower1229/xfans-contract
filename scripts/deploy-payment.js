const hre = require("hardhat");
require("dotenv").config();

async function main() {
  console.log("开始部署支付合约...");

  // 获取部署账户
  const [deployer] = await hre.ethers.getSigners();
  console.log(`使用账户: ${deployer.address} 进行部署`);

  // 检查是否有验证者地址
  let verifierAddress = process.env.VERIFIER_ADDRESS;

  if (!verifierAddress) {
    console.log("警告: 未在.env文件中找到VERIFIER_ADDRESS");
    console.log("将使用默认地址作为验证者地址");
    verifierAddress = "0x0000000000000000000000000000000000000000";
  } else {
    console.log(`将使用验证者地址: ${verifierAddress}`);
  }

  // 获取分润比例
  let sellerShareBps = process.env.SELLER_SHARE_BPS;

  if (!sellerShareBps) {
    console.log("警告: 未在.env文件中找到SELLER_SHARE_BPS");
    console.log("将使用默认值80作为卖家分润比例");
    sellerShareBps = 80;
  } else {
    sellerShareBps = parseInt(sellerShareBps);
    if (isNaN(sellerShareBps) || sellerShareBps < 0 || sellerShareBps > 100) {
      console.log("警告: SELLER_SHARE_BPS必须是0-100之间的整数");
      console.log("将使用默认值80作为卖家分润比例");
      sellerShareBps = 80;
    }
    console.log(
      `将使用卖家分润比例: ${sellerShareBps}%，平台分润比例: ${
        100 - sellerShareBps
      }%`
    );
  }

  // 获取订单过期时间
  let orderExpirationTime = process.env.ORDER_EXPIRATION_TIME;

  if (!orderExpirationTime) {
    console.log("警告: 未在.env文件中找到ORDER_EXPIRATION_TIME");
    console.log("将使用默认值3600秒(1小时)作为订单过期时间");
    orderExpirationTime = 3600;
  } else {
    orderExpirationTime = parseInt(orderExpirationTime);
    if (isNaN(orderExpirationTime) || orderExpirationTime <= 0) {
      console.log("警告: ORDER_EXPIRATION_TIME必须是正整数");
      console.log("将使用默认值3600秒(1小时)作为订单过期时间");
      orderExpirationTime = 3600;
    }
    console.log(`将使用订单过期时间: ${orderExpirationTime}秒`);
  }

  // 获取最大订单金额
  let maxOrderAmount = process.env.MAX_ORDER_AMOUNT;

  if (!maxOrderAmount) {
    console.log("警告: 未在.env文件中找到MAX_ORDER_AMOUNT");
    console.log(
      "将使用默认值1000000000000000000000000(1百万代币)作为最大订单金额"
    );
    maxOrderAmount = "1000000000000000000000000"; // 1 million tokens with 18 decimals
  } else {
    // 检查是否为有效的数字字符串
    if (!/^\d+$/.test(maxOrderAmount)) {
      console.log("警告: MAX_ORDER_AMOUNT必须是有效的数字字符串");
      console.log(
        "将使用默认值1000000000000000000000000(1百万代币)作为最大订单金额"
      );
      maxOrderAmount = "1000000000000000000000000";
    }
    console.log(`将使用最大订单金额: ${maxOrderAmount}`);
  }

  // 部署PaymentContract
  console.log("部署PaymentContract...");
  const PaymentContract = await hre.ethers.getContractFactory(
    "PaymentContract"
  );
  const paymentContract = await PaymentContract.deploy(
    verifierAddress,
    sellerShareBps,
    orderExpirationTime,
    maxOrderAmount
  );
  await paymentContract.waitForDeployment();
  const paymentContractAddress = await paymentContract.getAddress();
  console.log(`PaymentContract已部署到: ${paymentContractAddress}`);

  console.log("\n支付合约部署完成！");
  console.log({
    paymentContract: paymentContractAddress,
    verifierAddress: verifierAddress,
    sellerShareBps: sellerShareBps,
    orderExpirationTime: orderExpirationTime,
    maxOrderAmount: maxOrderAmount,
  });

  console.log("\n验证者地址设置:");
  console.log(`当前验证者地址: ${verifierAddress}`);
  console.log("如需更改验证者地址，请:");
  console.log("1. 更新.env文件中的VERIFIER_ADDRESS值");
  console.log(`2. 调用合约 ${paymentContractAddress} 的setVerifierAddress方法`);

  console.log("\n分润比例设置:");
  console.log(
    `当前卖家分润比例: ${sellerShareBps}%，平台分润比例: ${
      100 - sellerShareBps
    }%`
  );
  console.log("如需更改分润比例，请:");
  console.log("1. 更新.env文件中的SELLER_SHARE_BPS值");
  console.log(`2. 调用合约 ${paymentContractAddress} 的setSellerShare方法`);

  console.log("\n订单过期时间设置:");
  console.log(`当前订单过期时间: ${orderExpirationTime}秒`);
  console.log("如需更改订单过期时间，请:");
  console.log("1. 更新.env文件中的ORDER_EXPIRATION_TIME值");
  console.log(
    `2. 调用合约 ${paymentContractAddress} 的setOrderExpirationTime方法`
  );

  console.log("\n最大订单金额设置:");
  console.log(`当前最大订单金额: ${maxOrderAmount}`);
  console.log("如需更改最大订单金额，请:");
  console.log("1. 更新.env文件中的MAX_ORDER_AMOUNT值");
  console.log(`2. 调用合约 ${paymentContractAddress} 的setMaxOrderAmount方法`);
}

// 执行部署
main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
