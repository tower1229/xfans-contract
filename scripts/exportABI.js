const fs = require("fs");
const path = require("path");

async function main() {
  // 确保 abi 目录存在
  const abiDir = path.join(__dirname, "../abi");
  if (!fs.existsSync(abiDir)) {
    fs.mkdirSync(abiDir, { recursive: true });
  }

  // 获取编译后的合约 artifact
  const PaymentContract = await hre.artifacts.readArtifact("PaymentContract");

  // 将 ABI 写入文件
  fs.writeFileSync(
    path.join(abiDir, "PaymentContract.json"),
    JSON.stringify(PaymentContract.abi, null, 2)
  );

  console.log("ABI has been exported to abi/PaymentContract.json");
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
