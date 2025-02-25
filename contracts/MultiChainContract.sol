// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/security/ReentrancyGuard.sol";
import "@openzeppelin/contracts/token/ERC20/IERC20.sol";

/**
 * @title PaymentContract
 * @dev 电商平台支付合约 - 必须包含商品信息
 */
contract PaymentContract is Ownable, ReentrancyGuard {
    // 常量
    address public constant NATIVE_TOKEN = address(0);

    // 添加错误定义，替代字符串错误消息
    error InvalidAmount();
    error EmptyMessage();
    error DirectTransferNotAllowed();
    error InvalidRecipient();
    error InsufficientBalance();
    error TransferFailed();
    error UseNativeFunction();

    // 事件
    event PaymentReceived(
        address indexed token, // 代币地址，address(0)表示原生币
        address indexed from, // 支付者地址
        uint256 amount, // 支付金额
        string message // 商品信息
    );

    /**
     * @dev 构造函数
     */
    constructor() {
        // 不需要显式调用 _transferOwnership，Ownable 构造函数已经做了这个操作
    }

    /**
     * @dev 接收ERC20代币支付
     * @param token ERC20代币地址
     * @param amount 支付金额
     * @param message 商品信息（必填）
     */
    function payWithERC20(
        address token,
        uint256 amount,
        string calldata message
    ) external nonReentrant {
        if (token == NATIVE_TOKEN) revert UseNativeFunction();
        if (amount == 0) revert InvalidAmount();
        if (bytes(message).length == 0) revert EmptyMessage();

        IERC20 tokenContract = IERC20(token);
        bool success = tokenContract.transferFrom(
            msg.sender,
            address(this),
            amount
        );
        if (!success) revert TransferFailed();

        emit PaymentReceived(token, msg.sender, amount, message);
    }

    /**
     * @dev 接收原生币支付
     * @param message 商品信息（必填）
     */
    function payWithNative(
        string calldata message
    ) external payable nonReentrant {
        if (msg.value == 0) revert InvalidAmount();
        if (bytes(message).length == 0) revert EmptyMessage();

        emit PaymentReceived(NATIVE_TOKEN, msg.sender, msg.value, message);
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
