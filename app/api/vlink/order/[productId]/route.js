import {
  parseEther,
  createWalletClient,
  encodeFunctionData,
  parseAbi,
  keccak256,
  toBytes,
  concat,
  encodeAbiParameters,
  parseAbiParameters,
  zeroAddress,
  isAddress,
  toHex,
  stringToHex,
  numberToHex,
  encodePacked,
} from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { mainnet } from "viem/chains";
import { NextResponse } from "next/server";

// 模拟产品数据库
const MOCK_PRODUCTS = {
  prod001: {
    id: "prod001",
    title: "高级会员订阅",
    image: "https://example.com/images/premium.jpg",
    price: parseEther("0.01"), // 0.01 ETH
    tokenAddress: zeroAddress, // 原生代币
  },
  prod002: {
    id: "prod002",
    title: "数字艺术品#1",
    image: "https://example.com/images/art1.jpg",
    price: parseEther("50"), // 50 USDT
    tokenAddress: "0xdAC17F958D2ee523a2206206994597C13D831ec7", // USDT合约地址
  },
  prod003: {
    id: "prod003",
    title: "在线课程",
    image: "https://example.com/images/course.jpg",
    price: parseEther("100"), // 100 USDC
    tokenAddress: "0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48", // USDC合约地址
  },
};

// 支付合约地址
const PAYMENT_CONTRACT_ADDRESS = "0xE2b4170a96640d97C117628C2bAaFC68e7c0543f";

// 签名者私钥（在生产环境中应该从环境变量获取，且需要安全存储）
const SIGNER_PRIVATE_KEY =
  process.env.VERIFIER_PRIVATE_KEY ||
  "0x1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef"; // 示例私钥，请替换为实际私钥

// 卖家地址
const SELLER_ADDRESS = "0x123456789012345678901234567890123456789A"; // 示例卖家地址，请替换为实际地址

export async function POST(request, { params }) {
  try {
    const { productId } = params;

    // 获取产品信息
    const product = MOCK_PRODUCTS[productId];
    if (!product) {
      return NextResponse.json({ error: "产品不存在" }, { status: 404 });
    }

    // 从请求体中获取用户地址
    const requestData = await request.json();
    const userAddress = requestData.userAddress;

    if (!isAddress(userAddress)) {
      return NextResponse.json({ error: "无效的用户地址" }, { status: 400 });
    }

    // 创建签名者账户
    const account = privateKeyToAccount(SIGNER_PRIVATE_KEY);

    // 创建唯一的订单ID (使用时间戳和随机数)
    const timestamp = Date.now();
    const randomNum = Math.floor(Math.random() * 1000000);

    const orderIdInput = encodePacked(
      ["string", "uint256", "address", "uint256"],
      [productId, BigInt(timestamp), userAddress, BigInt(randomNum)]
    );

    const orderId = keccak256(orderIdInput);

    // 获取当前链ID (以太坊主网为1，测试网络可能不同)
    const chainId = 1; // 主网
    // const chainId = 11155111; // Sepolia测试网

    // 创建订单数据
    const orderData = encodeAbiParameters(
      parseAbiParameters("bytes32, uint256, address, address, uint32, uint64"),
      [
        orderId,
        product.price,
        product.tokenAddress,
        SELLER_ADDRESS,
        Math.floor(timestamp / 1000), // 当前时间戳
        BigInt(chainId),
      ]
    );

    // 创建消息哈希
    const messageHash = keccak256(orderData);

    // 签名消息
    const walletClient = createWalletClient({
      account,
      chain: mainnet,
    });

    const signature = await walletClient.signMessage({
      message: { raw: toBytes(messageHash) },
    });

    // 构建支付交易数据
    let transactionData;

    if (product.tokenAddress === zeroAddress) {
      // 原生代币支付
      const payWithNativeAbi = parseAbi([
        "function payWithNative(bytes calldata orderData, bytes calldata signature) external payable",
      ]);

      transactionData = {
        to: PAYMENT_CONTRACT_ADDRESS,
        value: product.price.toString(),
        data: encodeFunctionData({
          abi: payWithNativeAbi,
          functionName: "payWithNative",
          args: [orderData, signature],
        }),
      };
    } else {
      // ERC20代币支付
      const payWithERC20Abi = parseAbi([
        "function payWithERC20(address token, uint256 amount, bytes calldata orderData, bytes calldata signature) external",
      ]);

      transactionData = {
        to: PAYMENT_CONTRACT_ADDRESS,
        value: "0",
        data: encodeFunctionData({
          abi: payWithERC20Abi,
          functionName: "payWithERC20",
          args: [product.tokenAddress, product.price, orderData, signature],
        }),
      };
    }

    // 返回响应
    return NextResponse.json({
      success: true,
      product: {
        id: product.id,
        title: product.title,
        image: product.image,
        price: product.price.toString(),
        tokenAddress: product.tokenAddress,
      },
      order: {
        orderId: orderId,
        orderData: orderData,
        signature: signature,
        timestamp: Math.floor(timestamp / 1000),
        chainId: chainId,
      },
      transaction: transactionData,
      paymentContractAddress: PAYMENT_CONTRACT_ADDRESS,
    });
  } catch (error) {
    console.error("订单生成错误:", error);
    return NextResponse.json(
      { error: "订单生成失败", message: error.message },
      { status: 500 }
    );
  }
}
