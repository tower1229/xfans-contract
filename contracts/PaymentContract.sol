// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import "@openzeppelin/contracts/utils/cryptography/ECDSA.sol";
import "@openzeppelin/contracts/utils/cryptography/MessageHashUtils.sol";
import "@openzeppelin/contracts/security/Pausable.sol";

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

    // 可配置的订单过期时间
    uint256 public orderExpiration = 1 hours;

    // 订单金额上限
    uint256 public maxOrderAmount;

    // 签名验证公钥
    address public verifierAddress;

    // 分润比例 (基数为 100)
    // 例如: sellerShareBps = 80 表示卖家获得 80%, 平台获得 20%
    uint8 public sellerShareBps;

    // 订单结构体
    struct Order {
        bytes32 orderId;
        uint256 orderAmount;
        address orderToken;
        address sellerAddress;
        uint32 timestamp;
        uint64 chainId;
    }

    // 订单处理记录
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

    // 事件
    event PaymentProcessed(
        address indexed token, // 代币地址，address(0)表示原生币
        address indexed from, // 支付者地址
        address indexed to, // 收款人地址
        uint256 amount, // 支付金额
        bytes32 orderId, // 订单ID
        bool success // 支付是否成功
    );

    event PaymentRefunded(
        address indexed token, // 代币地址，address(0)表示原生币
        address indexed to, // 退款接收者
        uint256 amount, // 退款金额
        bytes32 orderId, // 订单ID
        string reason // 退款原因
    );

    event VerifierAddressUpdated(
        address indexed oldVerifier,
        address indexed newVerifier
    );

    event SellerShareUpdated(
        uint256 oldSellerShareBps,
        uint256 newSellerShareBps
    );

    event RevenueShared(
        address indexed token,
        address indexed seller,
        uint256 sellerAmount,
        uint256 platformAmount,
        bytes32 orderId
    );

    event PlatformRevenueWithdrawn(
        address indexed token,
        address indexed to,
        uint256 amount
    );

    event OrderExpirationUpdated(uint256 oldExpiration, uint256 newExpiration);

    event MaxOrderAmountUpdated(uint256 oldMaxAmount, uint256 newMaxAmount);

    event EmergencyWithdrawal(address indexed to, uint256 nativeAmount);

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
    function setOrderExpiration(uint256 _orderExpiration) external onlyOwner {
        uint256 oldExpiration = orderExpiration;
        orderExpiration = _orderExpiration;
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
     * @dev 紧急提款功能 - 仅在合约暂停时可用
     * @param to 接收地址
     */
    function emergencyWithdraw(address to) external onlyOwner whenPaused {
        if (to == address(0)) revert InvalidRecipient();

        uint256 balance = address(this).balance;
        if (balance > 0) {
            (bool success, ) = to.call{value: balance}("");
            if (!success) revert TransferFailed();
        }

        emit EmergencyWithdrawal(to, balance);
    }

    /**
     * @dev 紧急提取指定ERC20代币 - 仅在合约暂停时可用
     * @param token ERC20代币地址
     * @param to 接收地址
     */
    function emergencyWithdrawERC20(
        address token,
        address to
    ) external onlyOwner whenPaused {
        if (token == NATIVE_TOKEN) revert InvalidAddress();
        if (to == address(0)) revert InvalidRecipient();

        IERC20 tokenContract = IERC20(token);
        uint256 balance = tokenContract.balanceOf(address(this));
        if (balance > 0) {
            tokenContract.safeTransfer(to, balance);
        }

        emit PlatformRevenueWithdrawn(token, to, balance);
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
        bytes32 messageHash = keccak256(abi.encode(orderData)); // 使用abi.encode而不是abi.encodePacked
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
    ) internal view returns (Order memory order) {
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

        // 验证订单数据
        if (sellerAddress == address(0)) revert InvalidAddress();
        if (block.timestamp > timestamp + orderExpiration)
            revert OrderExpired();
        if (chainId != uint64(block.chainid)) revert InvalidChainId();
        if (maxOrderAmount > 0 && orderAmount > maxOrderAmount)
            revert OrderAmountTooLarge();

        order = Order({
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
     * @return sellerAmount 卖家金额
     * @return platformAmount 平台金额
     */
    function calculateShares(
        uint256 amount
    ) internal pure returns (uint256 sellerAmount, uint256 platformAmount) {
        sellerAmount = (amount * sellerShareBps) / 100;
        platformAmount = amount - sellerAmount;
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
        if (token == NATIVE_TOKEN) revert UseNativeFunction();
        if (amount == 0) revert InvalidAmount();
        if (orderData.length == 0) revert EmptyOrder();

        // 解析订单信息
        Order memory order = decodeOrder(orderData);

        // 验证订单是否已处理 (提前检查可以节省gas)
        if (processedOrders[order.orderId]) revert OrderAlreadyProcessed();

        // 验证签名
        if (!verifySignature(orderData, signature)) revert InvalidSignature();

        // 验证金额和代币是否匹配
        if (order.orderAmount != amount) revert AmountMismatch();
        if (order.orderToken != token) revert TokenMismatch();

        // 记录订单已处理
        processedOrders[order.orderId] = true;

        // 计算分润金额
        (uint256 sellerAmount, uint256 platformAmount) = calculateShares(
            amount
        );

        // 使用SafeERC20转账
        IERC20 tokenContract = IERC20(token);

        // 从用户转账到卖家
        if (sellerAmount > 0) {
            tokenContract.safeTransferFrom(
                msg.sender,
                order.sellerAddress,
                sellerAmount
            );
        }

        // 从用户转账到合约（平台收益）
        if (platformAmount > 0) {
            tokenContract.safeTransferFrom(
                msg.sender,
                address(this),
                platformAmount
            );
        }

        emit PaymentProcessed(
            token,
            msg.sender,
            order.sellerAddress,
            amount,
            order.orderId,
            true
        );

        emit RevenueShared(
            token,
            order.sellerAddress,
            sellerAmount,
            platformAmount,
            order.orderId
        );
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
        if (msg.value == 0) revert InvalidAmount();
        if (orderData.length == 0) revert EmptyOrder();

        // 解析订单信息
        Order memory order = decodeOrder(orderData);

        // 验证订单是否已处理 (提前检查可以节省gas)
        if (processedOrders[order.orderId]) revert OrderAlreadyProcessed();

        // 验证签名
        if (!verifySignature(orderData, signature)) revert InvalidSignature();

        // 验证金额和代币是否匹配
        if (order.orderAmount != msg.value) revert AmountMismatch();
        if (order.orderToken != NATIVE_TOKEN) revert TokenMismatch();

        // 记录订单已处理
        processedOrders[order.orderId] = true;

        // 计算分润金额
        (uint256 sellerAmount, uint256 platformAmount) = calculateShares(
            msg.value
        );

        // 转账给卖家
        if (sellerAmount > 0) {
            (bool sellerPaySuccess, ) = order.sellerAddress.call{
                value: sellerAmount
            }("");
            if (!sellerPaySuccess) revert TransferFailed();
        }

        // 平台收益保留在合约中，不需要额外转账

        emit PaymentProcessed(
            NATIVE_TOKEN,
            msg.sender,
            order.sellerAddress,
            msg.value,
            order.orderId,
            true
        );

        emit RevenueShared(
            NATIVE_TOKEN,
            order.sellerAddress,
            sellerAmount,
            platformAmount,
            order.orderId
        );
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
        if (to == address(0)) revert InvalidRecipient();
        if (amount == 0) revert InvalidAmount();

        // 检查订单是否已处理
        if (!processedOrders[orderId]) revert OrderNotProcessed();

        // 防止重复退款
        if (refundedOrders[orderId]) revert OrderAlreadyRefunded();

        // 构建退款消息 - 使用abi.encode而不是abi.encodePacked
        bytes memory refundMessage = abi.encode(
            token,
            to,
            amount,
            orderId,
            reason,
            block.chainid,
            block.timestamp // 添加时间戳防止重放
        );

        // 验证签名
        if (!verifySignature(refundMessage, signature))
            revert InvalidSignature();

        // 标记订单已退款
        refundedOrders[orderId] = true;

        if (token == NATIVE_TOKEN) {
            if (address(this).balance < amount) revert InsufficientBalance();
            (bool success, ) = to.call{value: amount}("");
            if (!success) revert TransferFailed();
        } else {
            IERC20 tokenContract = IERC20(token);
            tokenContract.safeTransfer(to, amount);
        }

        emit PaymentRefunded(token, to, amount, orderId, reason);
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
        if (tokens.length == 0) revert NoTokensToWithdraw();
        if (to == address(0)) revert InvalidRecipient();

        bool anyWithdrawn = false;

        for (uint256 i = 0; i < tokens.length; i++) {
            address token = tokens[i];

            if (token == NATIVE_TOKEN) {
                uint256 balance = address(this).balance;
                if (balance > 0) {
                    (bool success, ) = to.call{value: balance}("");
                    if (!success) revert TransferFailed();
                    emit PlatformRevenueWithdrawn(NATIVE_TOKEN, to, balance);
                    anyWithdrawn = true;
                }
            } else {
                IERC20 tokenContract = IERC20(token);
                uint256 balance = tokenContract.balanceOf(address(this));
                if (balance > 0) {
                    tokenContract.safeTransfer(to, balance);
                    emit PlatformRevenueWithdrawn(token, to, balance);
                    anyWithdrawn = true;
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
        if (token == NATIVE_TOKEN) {
            return address(this).balance;
        } else {
            return IERC20(token).balanceOf(address(this));
        }
    }
}
