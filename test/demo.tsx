import React, { useState, useEffect } from 'react';
import {
    createPublicClient,
    http,
    parseEther,
    parseUnits,
    encodeFunctionData,
    parseAbi,
    hexToBigInt
} from 'viem';
import { mainnet } from 'viem/chains';
import axios from 'axios';

function App() {
    const [client, setClient] = useState(null);
    const [message, setMessage] = useState("");
    const [amount, setAmount] = useState("");
    const [txStatus, setTxStatus] = useState("");

    // 合约 ABI
    const CONTRACT_ABI = parseAbi([
        "function payWithNative(string calldata message) external payable nonReentrant",
        "function payWithERC20(address token, uint256 amount, string calldata message) external nonReentrant"
    ]);

    // 合约地址
    const CONTRACT_ADDRESS = "0x123..."; // 替换为您的合约地址
    // 签名服务 API 端点
    const SIGNING_SERVICE_URL = "https://your-signing-service.com/sign";
    // 用户地址 (将由签名服务使用的地址)
    const USER_ADDRESS = "0xYourAddress"; // 替换为您的地址

    useEffect(() => {
        // 初始化公共客户端
        const initClient = () => {
            const publicClient = createPublicClient({
                chain: mainnet, // 或其他链，如 sepolia, goerli 等
                transport: http()
            });

            setClient(publicClient);
        };

        initClient();
    }, []);

    // 构建原生代币支付交易
    const buildNativePaymentTx = async () => {
        if (!client || !amount || !message) {
            setTxStatus("请填写完整信息");
            return;
        }

        try {
            setTxStatus("构建交易...");

            // 构建交易数据
            const data = encodeFunctionData({
                abi: CONTRACT_ABI,
                functionName: 'payWithNative',
                args: [message]
            });

            // 获取当前 gas 价格和 nonce
            const [gasPrice, nonce] = await Promise.all([
                client.getGasPrice(),
                client.getTransactionCount({ address: USER_ADDRESS })
            ]);

            // 估算 gas 限制
            const gasEstimate = await client.estimateGas({
                account: USER_ADDRESS,
                to: CONTRACT_ADDRESS,
                data,
                value: parseEther(amount)
            });

            // 构建未签名的交易对象
            const unsignedTx = {
                to: CONTRACT_ADDRESS,
                data,
                value: parseEther(amount),
                gasPrice,
                gas: gasEstimate,
                nonce,
                chainId: client.chain.id
            };

            // 发送到签名服务
            await signAndSendTransaction(unsignedTx);

        } catch (error) {
            console.error("交易构建失败:", error);
            setTxStatus("错误: " + error.message);
        }
    };

    // 构建 ERC20 代币支付交易
    const buildERC20PaymentTx = async (tokenAddress) => {
        if (!client || !amount || !message) {
            setTxStatus("请填写完整信息");
            return;
        }

        try {
            setTxStatus("构建 ERC20 交易...");

            // 获取代币小数位数
            const decimals = await client.readContract({
                address: tokenAddress,
                abi: parseAbi(["function decimals() view returns (uint8)"]),
                functionName: 'decimals'
            });

            // 计算代币金额
            const tokenAmount = parseUnits(amount, decimals);

            // 构建交易数据
            const data = encodeFunctionData({
                abi: CONTRACT_ABI,
                functionName: 'payWithERC20',
                args: [tokenAddress, tokenAmount, message]
            });

            // 获取当前 gas 价格和 nonce
            const [gasPrice, nonce] = await Promise.all([
                client.getGasPrice(),
                client.getTransactionCount({ address: USER_ADDRESS })
            ]);

            // 估算 gas 限制
            const gasEstimate = await client.estimateGas({
                account: USER_ADDRESS,
                to: CONTRACT_ADDRESS,
                data,
                value: BigInt(0)
            });

            // 构建未签名的交易对象
            const unsignedTx = {
                to: CONTRACT_ADDRESS,
                data,
                value: BigInt(0),
                gasPrice,
                gas: gasEstimate,
                nonce,
                chainId: client.chain.id
            };

            // 发送到签名服务
            await signAndSendTransaction(unsignedTx);

        } catch (error) {
            console.error("ERC20 交易构建失败:", error);
            setTxStatus("错误: " + error.message);
        }
    };

    // 发送交易到签名服务并广播已签名的交易
    const signAndSendTransaction = async (unsignedTx) => {
        if (!client) return;

        try {
            setTxStatus("请求签名...");

            // 将 BigInt 转换为字符串，以便 JSON 序列化
            const txForSigning = {
                ...unsignedTx,
                value: unsignedTx.value.toString(),
                gasPrice: unsignedTx.gasPrice.toString(),
                gas: unsignedTx.gas.toString(),
                chainId: unsignedTx.chainId.toString()
            };

            // 发送未签名的交易到签名服务
            const response = await axios.post(SIGNING_SERVICE_URL, {
                transaction: txForSigning,
                // 可能需要添加认证信息
                auth: "your-auth-token"
            });

            // 获取签名后的交易
            const signedTx = response.data.signedTransaction;

            setTxStatus("广播交易...");

            // 发送已签名的交易
            const txHash = await client.sendRawTransaction({
                serializedTransaction: signedTx
            });

            setTxStatus("交易已提交: " + txHash);

            // 等待交易确认
            const receipt = await client.waitForTransactionReceipt({ hash: txHash });
            setTxStatus("交易已确认，区块: " + receipt.blockNumber);

        } catch (error) {
            console.error("签名或发送失败:", error);
            setTxStatus("错误: " + error.message);
        }
    };

    // 批准 ERC20 代币支付
    const approveERC20 = async (tokenAddress) => {
        if (!client || !amount) {
            setTxStatus("请填写金额");
            return;
        }

        try {
            setTxStatus("检查授权额度...");

            // ERC20 授权和查询授权额度的 ABI
            const erc20Abi = parseAbi([
                "function approve(address spender, uint256 amount) external returns (bool)",
                "function allowance(address owner, address spender) view returns (uint256)"
            ]);

            // 获取代币小数位数
            const decimals = await client.readContract({
                address: tokenAddress,
                abi: parseAbi(["function decimals() view returns (uint8)"]),
                functionName: 'decimals'
            });

            // 计算代币金额
            const tokenAmount = parseUnits(amount, decimals);

            // 检查当前授权额度
            const currentAllowance = await client.readContract({
                address: tokenAddress,
                abi: erc20Abi,
                functionName: 'allowance',
                args: [USER_ADDRESS, CONTRACT_ADDRESS]
            });

            // 如果当前授权额度足够，则无需再次授权
            if (currentAllowance >= tokenAmount) {
                setTxStatus("授权额度充足，无需再次授权");
                return;
            }

            setTxStatus("构建授权交易...");

            // 构建授权交易数据
            const data = encodeFunctionData({
                abi: erc20Abi,
                functionName: 'approve',
                args: [CONTRACT_ADDRESS, tokenAmount]
            });

            // 获取当前 gas 价格和 nonce
            const [gasPrice, nonce] = await Promise.all([
                client.getGasPrice(),
                client.getTransactionCount({ address: USER_ADDRESS })
            ]);

            // 估算 gas 限制
            const gasEstimate = await client.estimateGas({
                account: USER_ADDRESS,
                to: tokenAddress,
                data,
                value: BigInt(0)
            });

            // 构建未签名的交易对象
            const unsignedTx = {
                to: tokenAddress,
                data,
                value: BigInt(0),
                gasPrice,
                gas: gasEstimate,
                nonce,
                chainId: client.chain.id
            };

            // 发送到签名服务
            await signAndSendTransaction(unsignedTx);

        } catch (error) {
            console.error("ERC20 授权失败:", error);
            setTxStatus("错误: " + error.message);
        }
    };

    return (
        <div className="App">
            <h1>支付 DApp 示例</h1>

            <div>
                <h2>支付信息</h2>
                <div>
                    <label>商品信息: </label>
                    <input
                        type="text"
                        value={message}
                        onChange={(e) => setMessage(e.target.value)}
                        placeholder="输入商品信息"
                    />
                </div>
                <div>
                    <label>金额: </label>
                    <input
                        type="text"
                        value={amount}
                        onChange={(e) => {
                            // 只允许输入数字和小数点
                            const re = /^[0-9]*[.]?[0-9]*$/;
                            if (e.target.value === '' || re.test(e.target.value)) {
                                setAmount(e.target.value);
                            }
                        }}
                        placeholder="输入金额"
                    />
                </div>

                <button
                    onClick={buildNativePaymentTx}
                    disabled={!client || !amount || !message}
                >
                    使用 ETH 支付
                </button>

                <div>
                    <h3>ERC20 支付</h3>
                    <button
                        onClick={() => approveERC20("0xUSDT_Address")}
                        disabled={!client || !amount}
                    >
                        授权 USDT
                    </button>
                    <button
                        onClick={() => buildERC20PaymentTx("0xUSDT_Address")}
                        disabled={!client || !amount || !message}
                    >
                        使用 USDT 支付
                    </button>
                </div>

                <div>
                    <h3>交易状态:</h3>
                    <p>{txStatus}</p>
                </div>
            </div>
        </div>
    );
}

export default App;
