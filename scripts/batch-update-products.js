// 批量更新自定义预言机商品信息脚本
const hre = require("hardhat");
const fs = require("fs");
const path = require("path");
require("dotenv").config();

async function main() {
  console.log("开始批量更新自定义预言机商品信息...");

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

  // 从JSON文件获取商品信息
  const productsFilePath = process.env.PRODUCTS_FILE;
  if (!productsFilePath) {
    console.error(
      "请在.env文件中设置PRODUCTS_FILE，指向包含商品信息的JSON文件"
    );
    console.error("例如: PRODUCTS_FILE=./products.json");
    process.exit(1);
  }

  let productsData;
  try {
    const filePath = path.resolve(productsFilePath);
    console.log(`读取商品信息文件: ${filePath}`);
    const fileContent = fs.readFileSync(filePath, "utf8");
    productsData = JSON.parse(fileContent);
  } catch (error) {
    console.error("读取商品信息文件失败:", error.message);
    process.exit(1);
  }

  if (!Array.isArray(productsData) || productsData.length === 0) {
    console.error("商品信息文件格式不正确或为空");
    console.error("文件应包含商品信息数组，例如:");
    console.error(`[
  {"id": "product1", "price": "0.1", "owner": "0x1234..."},
  {"id": "product2", "price": "0.2", "owner": "0x5678..."}
]`);
    process.exit(1);
  }

  console.log(`找到 ${productsData.length} 个商品信息`);

  // 检查调用者是否为授权更新者
  const isAuthorized = await customOracle.isAuthorizedUpdater(deployer.address);
  console.log(`当前账户是否为授权更新者: ${isAuthorized}`);

  if (!isAuthorized) {
    console.error("错误: 当前账户不是授权更新者，无法更新商品信息");
    process.exit(1);
  }

  // 准备批量更新数据
  const productIds = [];
  const prices = [];
  const owners = [];

  for (const product of productsData) {
    if (!product.id || !product.price || !product.owner) {
      console.error("商品信息不完整:", product);
      continue;
    }

    productIds.push(product.id);
    prices.push(hre.ethers.parseEther(product.price));
    owners.push(product.owner);

    console.log(
      `准备更新商品: ID=${product.id}, 价格=${product.price} ETH, 所有者=${product.owner}`
    );
  }

  if (productIds.length === 0) {
    console.error("没有有效的商品信息可以更新");
    process.exit(1);
  }

  try {
    // 发送批量更新交易
    console.log(`批量更新 ${productIds.length} 个商品信息...`);
    const tx = await customOracle.batchUpdateProductInfo(
      productIds,
      prices,
      owners
    );
    console.log("交易已发送，等待确认...");
    console.log(`交易哈希: ${tx.hash}`);
    await tx.wait();

    console.log("商品信息批量更新成功！");

    // 验证更新是否成功（随机抽查一个商品）
    const randomIndex = Math.floor(Math.random() * productIds.length);
    const randomProductId = productIds[randomIndex];
    console.log(`\n验证商品ID: ${randomProductId} 的信息...`);

    const productInfo = await customOracle.getProductInfo(randomProductId);
    console.log("商品信息:");
    console.log(`价格: ${hre.ethers.formatEther(productInfo[0])} ETH`);
    console.log(`所有者: ${productInfo[1]}`);
  } catch (error) {
    console.error("批量更新商品信息失败:", error.message);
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
