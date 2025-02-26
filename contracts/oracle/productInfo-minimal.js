// Chainlink Functions源代码 - 获取商品信息 (最小化版本)
// 此代码遵循Chainlink官方示例的最佳实践

// 参数: args[0] = 商品ID, args[1] = API URL

// 主函数
async function executeRequest() {
  // 获取参数
  const productId = args[0];
  const apiUrl = args[1];

  if (!productId || !apiUrl) {
    throw Error("Missing required parameters");
  }

  // 构建API URL
  const url = `${apiUrl}/products/${productId}`;

  // 发送HTTP请求
  const response = await Functions.makeHttpRequest({
    url: url,
    method: "GET",
  });

  if (response.error) {
    throw Error(`Error making HTTP request: ${response.error}`);
  }

  const data = response.data;
  if (!data || !data.price || !data.owner) {
    throw Error(`Invalid API response: ${JSON.stringify(data)}`);
  }

  // 将价格转换为wei (假设API返回的价格单位是ETH)
  const priceInWei = Math.floor(data.price * 1e18).toString();

  // 使用Chainlink Functions的encode方法
  const encodedPrice = Functions.encodeUint256(priceInWei);
  const encodedOwner = Functions.encodeAddress(data.owner);

  // 返回编码后的结果
  return encodedPrice + encodedOwner.slice(2);
}

// 执行请求并返回结果
return executeRequest();
