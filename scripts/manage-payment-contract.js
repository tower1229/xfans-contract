const hre = require("hardhat");
require("dotenv").config();

async function main() {
  // 获取命令行参数
  const args = process.argv.slice(2);
  if (args.length === 0) {
    console.log("使用方法:");
    console.log("  npx hardhat run scripts/manage-payment-contract.js pause");
    console.log("  npx hardhat run scripts/manage-payment-contract.js unpause");
    console.log(
      "  npx hardhat run scripts/manage-payment-contract.js emergency-withdraw <接收地址>"
    );
    console.log(
      "  npx hardhat run scripts/manage-payment-contract.js emergency-withdraw-erc20 <代币地址> <接收地址>"
    );
    console.log(
      "  npx hardhat run scripts/manage-payment-contract.js withdraw-all-tokens <接收地址> <代币地址1> <代币地址2> ..."
    );
    process.exit(1);
  }

  const action = args[0];

  // 检查是否有合约地址
  const paymentContractAddress = process.env.PAYMENT_CONTRACT_ADDRESS;
  if (!paymentContractAddress) {
    console.error("错误: 未在.env文件中找到PAYMENT_CONTRACT_ADDRESS");
    console.error("请在.env文件中设置PAYMENT_CONTRACT_ADDRESS后重试");
    process.exit(1);
  }

  console.log(`管理合约: ${paymentContractAddress}`);

  // 获取部署账户
  const [deployer] = await hre.ethers.getSigners();
  console.log(`使用账户: ${deployer.address} 进行操作`);

  // 获取合约实例
  const PaymentContract = await hre.ethers.getContractFactory(
    "PaymentContract"
  );
  const paymentContract = PaymentContract.attach(paymentContractAddress);

  // 检查当前合约状态
  const isPaused = await paymentContract.paused();
  const owner = await paymentContract.owner();

  console.log(`合约当前状态: ${isPaused ? "已暂停" : "运行中"}`);
  console.log(`合约所有者: ${owner}`);

  if (owner.toLowerCase() !== deployer.address.toLowerCase()) {
    console.warn("警告: 当前账户不是合约所有者，可能无法执行某些操作");
  }

  // 执行相应的操作
  switch (action) {
    case "pause":
      if (isPaused) {
        console.log("合约已经处于暂停状态");
      } else {
        console.log("暂停合约...");
        try {
          const tx = await paymentContract.pause();
          await tx.wait();
          console.log("合约已成功暂停");
        } catch (error) {
          console.error("暂停合约失败:", error.message);
        }
      }
      break;

    case "unpause":
      if (!isPaused) {
        console.log("合约已经处于运行状态");
      } else {
        console.log("恢复合约...");
        try {
          const tx = await paymentContract.unpause();
          await tx.wait();
          console.log("合约已成功恢复运行");
        } catch (error) {
          console.error("恢复合约失败:", error.message);
        }
      }
      break;

    case "emergency-withdraw":
      if (!isPaused) {
        console.error("错误: 紧急提款功能仅在合约暂停时可用");
        console.log(
          "请先暂停合约: npx hardhat run scripts/manage-payment-contract.js pause"
        );
        break;
      }

      if (args.length < 2) {
        console.error("错误: 缺少接收地址参数");
        console.log(
          "使用方法: npx hardhat run scripts/manage-payment-contract.js emergency-withdraw <接收地址>"
        );
        break;
      }

      const recipient = args[1];
      console.log(`执行紧急提款到地址: ${recipient}...`);

      try {
        const balance = await hre.ethers.provider.getBalance(
          paymentContractAddress
        );
        console.log(`合约当前余额: ${hre.ethers.formatEther(balance)} ETH`);

        if (balance === 0n) {
          console.log("合约余额为0，无需提款");
          break;
        }

        const tx = await paymentContract.emergencyWithdraw(recipient);
        await tx.wait();
        console.log(
          `紧急提款成功，${hre.ethers.formatEther(
            balance
          )} ETH已转入地址: ${recipient}`
        );
      } catch (error) {
        console.error("紧急提款失败:", error.message);
      }
      break;

    case "emergency-withdraw-erc20":
      if (!isPaused) {
        console.error("错误: 紧急提款功能仅在合约暂停时可用");
        console.log(
          "请先暂停合约: npx hardhat run scripts/manage-payment-contract.js pause"
        );
        break;
      }

      if (args.length < 3) {
        console.error("错误: 缺少参数");
        console.log(
          "使用方法: npx hardhat run scripts/manage-payment-contract.js emergency-withdraw-erc20 <代币地址> <接收地址>"
        );
        break;
      }

      const tokenAddress = args[1];
      const erc20Recipient = args[2];
      console.log(
        `执行ERC20代币紧急提款，代币: ${tokenAddress}，接收地址: ${erc20Recipient}...`
      );

      try {
        // 获取ERC20代币合约实例
        const ERC20 = await hre.ethers.getContractFactory(
          "@openzeppelin/contracts/token/ERC20/IERC20.sol:IERC20"
        );
        const tokenContract = ERC20.attach(tokenAddress);

        // 获取代币余额
        const tokenBalance = await tokenContract.balanceOf(
          paymentContractAddress
        );
        console.log(`合约当前代币余额: ${tokenBalance.toString()}`);

        if (tokenBalance === 0n) {
          console.log("合约代币余额为0，无需提款");
          break;
        }

        const tx = await paymentContract.emergencyWithdrawERC20(
          tokenAddress,
          erc20Recipient
        );
        await tx.wait();
        console.log(
          `紧急提款成功，${tokenBalance.toString()} 代币已转入地址: ${erc20Recipient}`
        );
      } catch (error) {
        console.error("紧急提款失败:", error.message);
      }
      break;

    case "withdraw-all-tokens":
      if (args.length < 3) {
        console.error("错误: 缺少参数");
        console.log(
          "使用方法: npx hardhat run scripts/manage-payment-contract.js withdraw-all-tokens <接收地址> <代币地址1> <代币地址2> ..."
        );
        break;
      }

      const withdrawRecipient = args[1];
      const tokenAddresses = args.slice(2);

      console.log(`提取所有代币到地址: ${withdrawRecipient}`);
      console.log("代币地址列表:");
      tokenAddresses.forEach((addr, index) => {
        console.log(`  ${index + 1}. ${addr}`);
      });

      try {
        const tx = await paymentContract.withdrawAllTokens(
          tokenAddresses,
          withdrawRecipient
        );
        await tx.wait();
        console.log("所有代币提取成功");
      } catch (error) {
        console.error("提取代币失败:", error.message);
      }
      break;

    default:
      console.error(`错误: 未知操作 "${action}"`);
      console.log("使用方法:");
      console.log("  npx hardhat run scripts/manage-payment-contract.js pause");
      console.log(
        "  npx hardhat run scripts/manage-payment-contract.js unpause"
      );
      console.log(
        "  npx hardhat run scripts/manage-payment-contract.js emergency-withdraw <接收地址>"
      );
      console.log(
        "  npx hardhat run scripts/manage-payment-contract.js emergency-withdraw-erc20 <代币地址> <接收地址>"
      );
      console.log(
        "  npx hardhat run scripts/manage-payment-contract.js withdraw-all-tokens <接收地址> <代币地址1> <代币地址2> ..."
      );
  }
}

// 执行管理操作
main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
