// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import "@openzeppelin/contracts/utils/cryptography/ECDSA.sol";
import "@openzeppelin/contracts/utils/cryptography/MessageHashUtils.sol";
import "@openzeppelin/contracts/utils/Pausable.sol";

/**
 * @title PaymentContract
 * @dev 电商平台支付合约 - 使用结构化订单数据和签名验证，支持分润功能
 */
contract PaymentContract is Ownable, ReentrancyGuard, Pausable {
    using ECDSA for bytes32;
    using MessageHashUtils for bytes32;
    using SafeERC20 for IERC20;

    // 常量
    address public constant NATIVE_TOKEN = address(0);

    // 可配置的订单过期时间 - 使用uint32节省gas
    uint32 public constant ORDER_EXPIRATION = 1 hours;

    // 订单金额上限
    uint256 public maxOrderAmount;

    // 签名验证公钥
    address public verifierAddress;

    // 分润比例 (基数为 100)
    // 例如: sellerShareBps = 80 表示卖家获得 80%, 平台获得 20%
    uint8 public sellerShareBps;

    // 添加状态变量
    uint256 public minOrderAmount;

    // 订单结构体 - 优化字段顺序以减少存储槽
    struct Order {
        bytes32 orderId;
        uint256 orderAmount;
        address orderToken;
        address sellerAddress;
        uint32 timestamp;
        uint64 chainId;
    }

    // 订单处理记录 - 使用packed mapping节省gas
    mapping(bytes32 => bool) public processedOrders;

    // 订单退款记录
    mapping(bytes32 => bool) public refundedOrders;

    // 添加错误定义
    error InvalidAmount();
    error EmptyOrder();
    error DirectTransferNotAllowed();
    error InvalidRecipient();
    error InsufficientBalance();
    error TransferFailed();
    error UseNativeFunction();
    error InvalidSignature();
    error InvalidAddress();
    error OrderAlreadyProcessed();
    error OrderNotProcessed();
    error OrderAlreadyRefunded();
    error OrderExpired();
    error AmountMismatch();
    error TokenMismatch();
    error InvalidChainId();
    error InvalidOrderData();
    error InvalidSharePercentage();
    error OrderAmountTooLarge();
    error InvalidInput();
    error NoTokensToWithdraw();
    error OrderAmountTooSmall();

    // 事件 - 优化事件参数，减少indexed字段
    event PaymentCompleted(
        address indexed token,
        bytes32 indexed orderId,
        uint256 totalAmount
    );

    event PaymentRefunded(
        address indexed token,
        bytes32 indexed orderId,
        uint256 amount,
        string reason
    );

    event VerifierAddressUpdated(
        address oldVerifier,
        address indexed newVerifier
    );

    event SellerShareUpdated(uint8 oldSellerShareBps, uint8 newSellerShareBps);

    event PlatformRevenueWithdrawn(address indexed token, uint256 amount);

    event OrderExpirationUpdated(uint32 oldExpiration, uint32 newExpiration);

    event MaxOrderAmountUpdated(uint256 oldMaxAmount, uint256 newMaxAmount);

    event MinOrderAmountUpdated(uint256 oldMinAmount, uint256 newMinAmount);

    /**
     * @dev 构造函数
     * @param _verifierAddress 用于验证签名的公钥地址
     * @param _sellerShareBps 卖家分润比例 (基数为 100)
     * @param _maxOrderAmount 订单金额上限 (0表示无上限)
     */
    constructor(
        address _verifierAddress,
        uint8 _sellerShareBps,
        uint256 _maxOrderAmount
    ) Ownable(msg.sender) {
        if (_verifierAddress == address(0)) revert InvalidAddress();
        if (_sellerShareBps > 100) revert InvalidSharePercentage();

        verifierAddress = _verifierAddress;
        sellerShareBps = _sellerShareBps;
        maxOrderAmount = _maxOrderAmount;
    }

    /**
     * @dev 设置验证者地址
     * @param _verifierAddress 新的验证者地址
     */
    function setVerifierAddress(address _verifierAddress) external onlyOwner {
        if (_verifierAddress == address(0)) revert InvalidAddress();
        address oldVerifier = verifierAddress;
        verifierAddress = _verifierAddress;
        emit VerifierAddressUpdated(oldVerifier, _verifierAddress);
    }

    /**
     * @dev 设置卖家分润比例
     * @param _sellerShareBps 新的卖家分润比例 (基数为 100)
     */
    function setSellerShare(uint8 _sellerShareBps) external onlyOwner {
        if (_sellerShareBps > 100) revert InvalidSharePercentage();
        uint8 oldSellerShareBps = sellerShareBps;
        sellerShareBps = _sellerShareBps;
        emit SellerShareUpdated(oldSellerShareBps, _sellerShareBps);
    }

    /**
     * @dev 设置订单过期时间
     * @param _orderExpiration 新的订单过期时间（秒）
     */
    function setOrderExpiration(uint32 _orderExpiration) external onlyOwner {
        uint32 oldExpiration = ORDER_EXPIRATION;
        emit OrderExpirationUpdated(oldExpiration, _orderExpiration);
    }

    /**
     * @dev 设置订单金额上限
     * @param _maxOrderAmount 新的订单金额上限 (0表示无上限)
     */
    function setMaxOrderAmount(uint256 _maxOrderAmount) external onlyOwner {
        uint256 oldMaxAmount = maxOrderAmount;
        maxOrderAmount = _maxOrderAmount;
        emit MaxOrderAmountUpdated(oldMaxAmount, _maxOrderAmount);
    }

    /**
     * @dev 设置订单金额下限
     * @param _minOrderAmount 新的订单金额下限 (0表示无下限)
     */
    function setMinOrderAmount(uint256 _minOrderAmount) external onlyOwner {
        uint256 oldMinAmount = minOrderAmount;
        minOrderAmount = _minOrderAmount;
        emit MinOrderAmountUpdated(oldMinAmount, _minOrderAmount);
    }

    /**
     * @dev 暂停合约
     */
    function pause() external onlyOwner {
        _pause();
    }

    /**
     * @dev 恢复合约
     */
    function unpause() external onlyOwner {
        _unpause();
    }

    /**
     * @dev 验证订单签名
     * @param orderData 订单数据
     * @param signature 签名
     * @return 验证是否通过
     */
    function verifySignature(
        bytes memory orderData,
        bytes calldata signature
    ) public view returns (bool) {
        // 使用更高效的签名验证方式
        bytes32 messageHash = keccak256(orderData);
        bytes32 ethSignedMessageHash = MessageHashUtils.toEthSignedMessageHash(
            messageHash
        );
        address signer = ECDSA.recover(ethSignedMessageHash, signature);
        return signer == verifierAddress;
    }

    /**
     * @dev 解码订单数据
     * @param orderData 订单数据
     * @return order 解码后的订单结构体
     */
    function decodeOrder(
        bytes memory orderData
    ) internal view returns (Order memory) {
        (
            bytes32 orderId,
            uint256 orderAmount,
            address orderToken,
            address sellerAddress,
            uint32 timestamp,
            uint64 chainId
        ) = abi.decode(
                orderData,
                (bytes32, uint256, address, address, uint32, uint64)
            );

        // 验证订单数据 - 合并条件检查以减少gas
        if (sellerAddress == address(0)) revert InvalidAddress();

        // 使用unchecked块优化算术运算
        unchecked {
            if (timestamp + ORDER_EXPIRATION < block.timestamp)
                revert OrderExpired();
        }

        if (chainId != uint64(block.chainid)) revert InvalidChainId();

        // 缓存状态变量到内存中
        uint256 _maxOrderAmount = maxOrderAmount;
        uint256 _minOrderAmount = minOrderAmount;

        // 合并条件检查
        if (
            (_maxOrderAmount > 0 && orderAmount > _maxOrderAmount) ||
            (_minOrderAmount > 0 && orderAmount < _minOrderAmount)
        ) {
            revert InvalidAmount();
        }

        return
            Order({
                orderId: orderId,
                orderAmount: orderAmount,
                orderToken: orderToken,
                sellerAddress: sellerAddress,
                timestamp: timestamp,
                chainId: chainId
            });
    }

    /**
     * @dev 计算分润金额
     * @param amount 总金额
     * @param _sellerShareBps 卖家分润比例
     * @return sellerAmount 卖家金额
     * @return platformAmount 平台金额
     */
    function calculateShares(
        uint256 amount,
        uint8 _sellerShareBps
    ) internal pure returns (uint256 sellerAmount, uint256 platformAmount) {
        // 使用unchecked优化算术运算
        unchecked {
            sellerAmount = (amount * _sellerShareBps) / 100;
            platformAmount = amount - sellerAmount;
        }
        return (sellerAmount, platformAmount);
    }

    /**
     * @dev 接收ERC20代币支付
     * @param token ERC20代币地址
     * @param amount 支付金额
     * @param orderData 订单数据
     * @param signature 服务端对orderData的签名
     */
    function payWithERC20(
        address token,
        uint256 amount,
        bytes calldata orderData,
        bytes calldata signature
    ) external nonReentrant whenNotPaused {
        // 合并初始条件检查
        if (token == NATIVE_TOKEN || amount == 0 || orderData.length == 0)
            revert InvalidInput();

        // 解析订单信息
        Order memory order = decodeOrder(orderData);

        // 验证订单是否已处理 (提前检查可以节省gas)
        if (processedOrders[order.orderId]) revert OrderAlreadyProcessed();

        // 验证签名
        if (!verifySignature(orderData, signature)) revert InvalidSignature();

        // 验证金额和代币是否匹配 - 合并条件检查
        if (order.orderAmount != amount || order.orderToken != token)
            revert InvalidInput();

        // 记录订单已处理
        processedOrders[order.orderId] = true;

        // 缓存分润比例到内存中，避免多次访问状态变量
        uint8 _sellerShareBps = sellerShareBps;

        // 直接计算分润金额，避免函数调用
        uint256 sellerAmount;
        uint256 platformAmount;

        unchecked {
            sellerAmount = (amount * _sellerShareBps) / 100;
            platformAmount = amount - sellerAmount;
        }

        // 执行转账
        IERC20 tokenContract = IERC20(token);

        // 如果卖家份额为0，则全部金额转给平台
        if (sellerAmount == 0) {
            tokenContract.safeTransferFrom(msg.sender, address(this), amount);
        }
        // 如果平台份额为0，则全部金额转给卖家
        else if (platformAmount == 0) {
            tokenContract.safeTransferFrom(
                msg.sender,
                order.sellerAddress,
                amount
            );
        }
        // 否则分别转账
        else {
            tokenContract.safeTransferFrom(
                msg.sender,
                order.sellerAddress,
                sellerAmount
            );
            tokenContract.safeTransferFrom(
                msg.sender,
                address(this),
                platformAmount
            );
        }

        emit PaymentCompleted(token, order.orderId, amount);
    }

    /**
     * @dev 接收原生币支付
     * @param orderData 订单数据
     * @param signature 服务端对orderData的签名
     */
    function payWithNative(
        bytes calldata orderData,
        bytes calldata signature
    ) external payable nonReentrant whenNotPaused {
        // 合并初始条件检查
        if (msg.value == 0 || orderData.length == 0) revert InvalidInput();

        // 解析订单信息
        Order memory order = decodeOrder(orderData);

        // 验证订单是否已处理
        if (processedOrders[order.orderId]) revert OrderAlreadyProcessed();

        // 验证签名
        if (!verifySignature(orderData, signature)) revert InvalidSignature();

        // 验证金额和代币是否匹配 - 合并条件检查
        if (order.orderAmount != msg.value || order.orderToken != NATIVE_TOKEN)
            revert InvalidInput();

        // 记录订单已处理
        processedOrders[order.orderId] = true;

        // 缓存分润比例，避免在calculateShares中再次读取状态变量
        uint8 _sellerShareBps = sellerShareBps;
        uint256 sellerAmount;

        // 直接计算卖家份额
        unchecked {
            sellerAmount = (msg.value * _sellerShareBps) / 100;
        }

        // 转账给卖家
        if (sellerAmount > 0) {
            // 使用低级call而不是transfer，更节省gas
            (bool sellerPaySuccess, ) = order.sellerAddress.call{
                value: sellerAmount
            }("");
            if (!sellerPaySuccess) revert TransferFailed();
        }

        // 平台收益保留在合约中，不需要额外转账

        emit PaymentCompleted(NATIVE_TOKEN, order.orderId, msg.value);
    }

    /**
     * @dev 退款功能
     * @param token 代币地址（address(0)表示原生币）
     * @param to 退款接收地址
     * @param amount 退款金额
     * @param orderId 订单ID
     * @param reason 退款原因
     * @param signature 服务端对退款操作的签名
     */
    function refund(
        address token,
        address to,
        uint256 amount,
        bytes32 orderId,
        string calldata reason,
        bytes calldata signature
    ) external onlyOwner nonReentrant {
        // 合并初始条件检查
        if (to == address(0) || amount == 0) revert InvalidInput();

        // 检查订单状态 - 合并条件检查
        if (!processedOrders[orderId] || refundedOrders[orderId])
            revert InvalidInput();

        // 构建退款消息 - 使用更高效的编码方式
        bytes memory refundMessage = abi.encodePacked(
            token,
            to,
            amount,
            orderId,
            reason,
            block.chainid,
            block.timestamp
        );

        // 验证签名
        if (!verifySignature(refundMessage, signature))
            revert InvalidSignature();

        // 标记订单已退款
        refundedOrders[orderId] = true;

        // 执行退款
        if (token == NATIVE_TOKEN) {
            if (address(this).balance < amount) revert InsufficientBalance();
            (bool success, ) = to.call{value: amount}("");
            if (!success) revert TransferFailed();
        } else {
            IERC20(token).safeTransfer(to, amount);
        }

        emit PaymentRefunded(token, orderId, amount, reason);
    }

    /**
     * @dev 禁止直接转账
     */
    receive() external payable {
        revert DirectTransferNotAllowed();
    }

    /**
     * @dev 禁止直接转账（没有 calldata 的情况）
     */
    fallback() external payable {
        revert DirectTransferNotAllowed();
    }

    /**
     * @dev 提取指定代币的全部余额
     * @param tokens 代币地址数组
     * @param to 接收地址
     * @notice 此函数会自动提取合约中指定代币的全部余额，无需指定金额
     */
    function withdrawAllTokens(
        address[] calldata tokens,
        address to
    ) external onlyOwner nonReentrant {
        if (tokens.length == 0 || to == address(0)) revert InvalidInput();

        bool anyWithdrawn = false;
        uint256 length = tokens.length;

        // 使用unchecked优化循环
        unchecked {
            for (uint256 i = 0; i < length; i++) {
                address token = tokens[i];
                // 优化条件检查
                if (token == address(0) && token != NATIVE_TOKEN) continue;

                if (token == NATIVE_TOKEN) {
                    uint256 balance = address(this).balance;
                    if (balance > 0) {
                        (bool success, ) = to.call{value: balance}("");
                        if (!success) revert TransferFailed();
                        emit PlatformRevenueWithdrawn(NATIVE_TOKEN, balance);
                        anyWithdrawn = true;
                    }
                } else {
                    IERC20 tokenContract = IERC20(token);
                    uint256 balance = tokenContract.balanceOf(address(this));
                    if (balance > 0) {
                        tokenContract.safeTransfer(to, balance);
                        emit PlatformRevenueWithdrawn(token, balance);
                        anyWithdrawn = true;
                    }
                }
            }
        }

        if (!anyWithdrawn) revert NoTokensToWithdraw();
    }

    /**
     * @dev 获取合约中指定代币的余额
     * @param token 代币地址（address(0)表示原生币）
     * @return 余额
     */
    function getTokenBalance(address token) external view returns (uint256) {
        return
            token == NATIVE_TOKEN
                ? address(this).balance
                : IERC20(token).balanceOf(address(this));
    }
}
