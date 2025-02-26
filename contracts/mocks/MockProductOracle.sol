// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/access/Ownable.sol";
import "../PaymentContract.sol";

/**
 * @title MockProductOracle
 * @dev 用于测试的模拟商品预言机
 */
contract MockProductOracle is IProductOracle, Ownable {
    // 商品信息结构
    struct ProductInfo {
        uint256 price;
        address owner;
        bool exists;
    }

    // 商品ID到商品信息的映射
    mapping(string => ProductInfo) private products;

    // 事件
    event ProductInfoUpdated(string productId, uint256 price, address owner);

    /**
     * @dev 构造函数
     */
    constructor() Ownable(msg.sender) {}

    /**
     * @dev 设置商品信息
     * @param productId 商品ID
     * @param price 商品价格
     * @param productOwner 商品所有者地址
     */
    function setProductInfo(
        string calldata productId,
        uint256 price,
        address productOwner
    ) external onlyOwner {
        require(productOwner != address(0), "Invalid owner address");

        products[productId] = ProductInfo({
            price: price,
            owner: productOwner,
            exists: true
        });

        emit ProductInfoUpdated(productId, price, productOwner);
    }

    /**
     * @dev 实现IProductOracle接口
     * @param productId 商品ID
     * @return price 商品价格
     * @return owner 商品所有者地址
     */
    function getProductInfo(
        string calldata productId
    ) external view override returns (uint256 price, address owner) {
        ProductInfo memory product = products[productId];
        require(product.exists, "Product not found");

        return (product.price, product.owner);
    }
}
