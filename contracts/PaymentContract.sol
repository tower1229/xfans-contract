// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import "@openzeppelin/contracts/token/ERC20/IERC20.sol";

/**
 * @title ProductOracle
 * @dev 商品信息预言机接口
 */
interface IProductOracle {
    function getProductInfo(
        string calldata productId
    ) external view returns (uint256 price, address owner);
}

/**
 * @title PaymentContract
 * @dev 电商平台支付合约 - 必须包含商品信息
 */
contract PaymentContract is Ownable, ReentrancyGuard {
    // 常量
    address public constant NATIVE_TOKEN = address(0);

    // 商品预言机地址
    IProductOracle public productOracle;

    // 添加错误定义，替代字符串错误消息
    error InvalidAmount();
    error EmptyMessage();
    error DirectTransferNotAllowed();
    error InvalidRecipient();
    error InsufficientBalance();
    error TransferFailed();
    error UseNativeFunction();
    error PriceMismatch();
    error OracleNotSet();
    error InvalidAddress();
    error InvalidOwnerAddress();

    // 事件
    event PaymentProcessed(
        address indexed token, // 代币地址，address(0)表示原生币
        address indexed from, // 支付者地址
        address indexed to, // 收款人地址
        uint256 amount, // 支付金额
        string productId, // 商品信息
        bool success // 支付是否成功
    );

    event PaymentRefunded(
        address indexed token, // 代币地址，address(0)表示原生币
        address indexed to, // 退款接收者
        uint256 amount, // 退款金额
        string productId, // 商品信息
        string reason // 退款原因
    );

    event ProductOracleUpdated(
        address indexed oldOracle,
        address indexed newOracle
    );

    /**
     * @dev 构造函数
     */
    constructor() Ownable(msg.sender) {
        // 初始化所有者为部署者
    }

    /**
     * @dev 设置商品预言机地址
     * @param _oracle 预言机合约地址
     */
    function setProductOracle(address _oracle) external onlyOwner {
        if (_oracle == address(0)) revert InvalidAddress();
        address oldOracle = address(productOracle);
        productOracle = IProductOracle(_oracle);
        emit ProductOracleUpdated(oldOracle, _oracle);
    }

    /**
     * @dev 接收ERC20代币支付
     * @param token ERC20代币地址
     * @param amount 支付金额
     * @param productId 商品ID（必填）
     */
    function payWithERC20(
        address token,
        uint256 amount,
        string calldata productId
    ) external nonReentrant {
        if (token == NATIVE_TOKEN) revert UseNativeFunction();
        if (amount == 0) revert InvalidAmount();
        if (bytes(productId).length == 0) revert EmptyMessage();
        if (address(productOracle) == address(0)) revert OracleNotSet();

        // 先将代币转入合约
        IERC20 tokenContract = IERC20(token);
        bool transferSuccess = tokenContract.transferFrom(
            msg.sender,
            address(this),
            amount
        );
        if (!transferSuccess) revert TransferFailed();

        // 获取商品信息
        (uint256 price, address owner) = productOracle.getProductInfo(
            productId
        );
        if (owner == address(0)) revert InvalidOwnerAddress();

        // 验证价格
        if (price != amount) {
            // 价格不匹配，退款
            bool refundSuccess = tokenContract.transfer(msg.sender, amount);
            if (!refundSuccess) revert TransferFailed();

            emit PaymentRefunded(
                token,
                msg.sender,
                amount,
                productId,
                "Price mismatch"
            );
        } else {
            // 价格匹配，转账给商品拥有者
            bool paySuccess = tokenContract.transfer(owner, amount);
            if (!paySuccess) revert TransferFailed();

            emit PaymentProcessed(
                token,
                msg.sender,
                owner,
                amount,
                productId,
                true
            );
        }
    }

    /**
     * @dev 接收原生币支付
     * @param productId 商品ID（必填）
     */
    function payWithNative(
        string calldata productId
    ) external payable nonReentrant {
        if (msg.value == 0) revert InvalidAmount();
        if (bytes(productId).length == 0) revert EmptyMessage();
        if (address(productOracle) == address(0)) revert OracleNotSet();

        // 获取商品信息
        (uint256 price, address owner) = productOracle.getProductInfo(
            productId
        );
        if (owner == address(0)) revert InvalidOwnerAddress();

        // 验证价格
        if (price != msg.value) {
            // 价格不匹配，退款
            (bool refundSuccess, ) = msg.sender.call{value: msg.value}("");
            if (!refundSuccess) revert TransferFailed();

            emit PaymentRefunded(
                NATIVE_TOKEN,
                msg.sender,
                msg.value,
                productId,
                "Price mismatch"
            );
        } else {
            // 价格匹配，转账给商品拥有者
            (bool paySuccess, ) = owner.call{value: msg.value}("");
            if (!paySuccess) revert TransferFailed();

            emit PaymentProcessed(
                NATIVE_TOKEN,
                msg.sender,
                owner,
                msg.value,
                productId,
                true
            );
        }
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
     * @dev 允许合约所有者提取合约中的代币
     * @param token 代币地址（address(0)表示原生币）
     * @param to 接收地址
     * @param amount 提取金额
     */
    function withdraw(
        address token,
        address to,
        uint256 amount
    ) external onlyOwner nonReentrant {
        if (to == address(0)) revert InvalidRecipient();

        if (token == NATIVE_TOKEN) {
            if (address(this).balance < amount) revert InsufficientBalance();
            (bool success, ) = to.call{value: amount}("");
            if (!success) revert TransferFailed();
        } else {
            IERC20 tokenContract = IERC20(token);
            bool success = tokenContract.transfer(to, amount);
            if (!success) revert TransferFailed();
        }
    }
}
