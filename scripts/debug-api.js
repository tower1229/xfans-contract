// 调试API响应脚本
const axios = require("axios");
require("dotenv").config();

async function main() {
  console.log("开始调试API响应...");

  // 从环境变量获取API URL和商品ID
  const apiUrl = process.env.PRODUCT_API_URL;
  const productId = process.env.PRODUCT_ID || "123"; // 默认使用123作为商品ID

  if (!apiUrl) {
    console.error("请在.env文件中设置PRODUCT_API_URL");
    process.exit(1);
  }

  console.log(`API URL: ${apiUrl}`);
  console.log(`商品ID: ${productId}`);

  // 构建完整URL
  const url = `${apiUrl}/products/${productId}`;
  console.log(`完整URL: ${url}`);

  try {
    // 发送HTTP请求
    console.log("发送API请求...");
    const response = await axios.get(url);

    // 打印完整响应
    console.log("API响应状态码:", response.status);
    console.log("API响应头:", JSON.stringify(response.headers, null, 2));
    console.log("API响应数据:", JSON.stringify(response.data, null, 2));

    // 检查响应格式是否符合预期
    const data = response.data;
    if (!data) {
      console.error("错误: API响应没有数据");
    } else {
      console.log("\n检查响应格式:");

      // 检查price字段
      if (data.price !== undefined) {
        console.log(`✅ price字段存在: ${data.price}`);
        if (typeof data.price === "number") {
          console.log(`✅ price是数字类型`);
        } else {
          console.error(`❌ price不是数字类型，而是 ${typeof data.price}`);
        }
      } else {
        console.error("❌ price字段不存在");
      }

      // 检查owner字段
      if (data.owner !== undefined) {
        console.log(`✅ owner字段存在: ${data.owner}`);
        if (
          typeof data.owner === "string" &&
          data.owner.startsWith("0x") &&
          data.owner.length === 42
        ) {
          console.log(`✅ owner看起来是有效的以太坊地址`);
        } else {
          console.error(`❌ owner不是有效的以太坊地址格式`);
        }
      } else {
        console.error("❌ owner字段不存在");
      }

      // 模拟JavaScript源代码中的处理
      console.log("\n模拟JavaScript源代码处理:");
      try {
        // 将价格转换为wei (假设API返回的价格单位是ETH)
        const priceInWei = BigInt(
          Math.floor((typeof data.price === "number" ? data.price : 0) * 1e18)
        );
        console.log(`价格转换为wei: ${priceInWei}`);

        // 检查owner是否为有效地址
        if (typeof data.owner === "string" && data.owner.startsWith("0x")) {
          console.log(`所有者地址有效: ${data.owner}`);
        } else {
          console.error(`所有者地址无效: ${data.owner}`);
        }
      } catch (error) {
        console.error("处理数据时出错:", error.message);
      }
    }
  } catch (error) {
    console.error("API请求失败:", error.message);

    if (error.response) {
      // 服务器返回了错误状态码
      console.error("状态码:", error.response.status);
      console.error("响应头:", JSON.stringify(error.response.headers, null, 2));
      console.error("响应数据:", JSON.stringify(error.response.data, null, 2));
    } else if (error.request) {
      // 请求已发送但没有收到响应
      console.error("没有收到响应，请求详情:", error.request);
    } else {
      // 设置请求时发生错误
      console.error("请求设置错误:", error.message);
    }
  }
}

// 执行脚本
main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error("未捕获的错误:", error);
    process.exit(1);
  });
