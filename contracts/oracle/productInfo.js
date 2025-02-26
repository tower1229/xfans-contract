// Chainlink Functions源代码 - 获取商品信息
// 此代码将在Chainlink节点上执行

// 参数: args[0] = 商品ID, args[1] = API URL
// 返回: 编码后的商品价格和所有者地址

// 请求商品信息的函数
async function fetchProductInfo(productId, apiUrl) {
  // 构建API URL
  const url = `${apiUrl}/products/${productId}`;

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
    throw Error("商品API请求失败");
  }

  const data = productResponse.data;
  if (!data || !data.price || !data.owner) {
    throw Error("商品数据格式无效");
  }

  // 返回商品价格和所有者地址
  return {
    price: data.price,
    owner: data.owner,
  };
}

// 主函数
async function executeRequest() {
  // 获取参数
  const productId = args[0];
  const apiUrl = args[1];

  if (!productId || !apiUrl) {
    throw Error("缺少必要参数");
  }

  // 获取商品信息
  const productInfo = await fetchProductInfo(productId, apiUrl);

  // 将价格转换为wei (假设API返回的价格单位是ETH)
  const priceInWei = BigInt(Math.floor(productInfo.price * 1e18));

  // 返回二进制编码的数据
  return (
    Functions.encodeUint256(priceInWei) +
    Functions.encodeAddress(productInfo.owner)
  );
}

// 执行请求并返回结果
return executeRequest();
