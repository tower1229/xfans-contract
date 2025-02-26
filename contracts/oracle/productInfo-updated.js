// Chainlink Functions源代码 - 获取商品信息 (简化版)
// 此代码将在Chainlink节点上执行

// 参数: args[0] = 商品ID, args[1] = API URL
// 返回: 编码后的商品价格和所有者地址

// 主函数
async function executeRequest() {
  // 获取参数
  const productId = args[0];
  const apiUrl = args[1];

  if (!productId || !apiUrl) {
    throw Error("Missing required parameters");
  }

  console.log(`Product ID: ${productId}, API URL: ${apiUrl}`);

  // 构建API URL
  const url = `${apiUrl}/products/${productId}`;
  console.log(`Requesting product info from: ${url}`);

  // 发送HTTP请求
  const productResponse = await Functions.makeHttpRequest({
    url: url,
    method: "GET",
    headers: {
      "Content-Type": "application/json",
    },
  });

  // 检查响应
  if (productResponse.error) {
    throw Error(`API request failed: ${productResponse.error}`);
  }

  const data = productResponse.data;
  if (!data || data.price === undefined || data.owner === undefined) {
    throw Error("Invalid API response");
  }

  console.log(`API response: ${JSON.stringify(data)}`);

  // 将价格转换为wei (假设API返回的价格单位是ETH)
  const priceInWei = Math.floor(data.price * 1e18).toString();

  // 使用Chainlink Functions的encode方法
  // 返回格式: uint256(price) + address(owner)
  return (
    Functions.encodeUint256(priceInWei) +
    Functions.encodeAddress(data.owner).slice(2)
  );
}

// 执行请求并返回结果
return executeRequest();
