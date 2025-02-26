// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import "@openzeppelin/contracts/access/Ownable.sol";

/**
 * @title MockERC20
 * @dev 用于测试的模拟ERC20代币
 */
contract MockERC20 is ERC20, Ownable {
    /**
     * @dev 构造函数
     * @param name 代币名称
     * @param symbol 代币符号
     */
    constructor(
        string memory name,
        string memory symbol
    ) ERC20(name, symbol) Ownable(msg.sender) {}

    /**
     * @dev 铸造代币
     * @param to 接收地址
     * @param amount 铸造金额
     */
    function mint(address to, uint256 amount) external onlyOwner {
        _mint(to, amount);
    }
}
