// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/access/Ownable.sol";
import "../PaymentContract.sol";

/**
 * @title CustomProductOracle
 * @dev 自定义实现的商品预言机
 */
contract CustomProductOracle is Ownable, IProductOracle {
    // 商品信息结构
    struct ProductInfo {
        uint256 price;
        address owner;
        bool exists;
    }

    // 商品ID到商品信息的映射
    mapping(string => ProductInfo) private products;

    // 授权更新者地址列表
    mapping(address => bool) public authorizedUpdaters;

    // 事件
    event ProductInfoUpdated(string productId, uint256 price, address owner);
    event UpdaterAuthorized(address updater, bool authorized);

    /**
     * @dev 构造函数
     */
    constructor() Ownable(msg.sender) {
        // 默认将合约部署者设为授权更新者
        authorizedUpdaters[msg.sender] = true;
        emit UpdaterAuthorized(msg.sender, true);
    }

    /**
     * @dev 添加或移除授权更新者
     * @param updater 更新者地址
     * @param authorized 是否授权
     */
    function setUpdaterAuthorization(
        address updater,
        bool authorized
    ) external onlyOwner {
        require(updater != address(0), "Invalid updater address");
        authorizedUpdaters[updater] = authorized;
        emit UpdaterAuthorized(updater, authorized);
    }

    /**
     * @dev 检查地址是否为授权更新者
     * @param updater 更新者地址
     * @return 是否授权
     */
    function isAuthorizedUpdater(address updater) public view returns (bool) {
        return authorizedUpdaters[updater];
    }

    /**
     * @dev 更新商品信息
     * @param productId 商品ID
     * @param price 商品价格
     * @param productOwner 商品所有者地址
     */
    function updateProductInfo(
        string calldata productId,
        uint256 price,
        address productOwner
    ) external {
        // 只有授权更新者可以调用此函数
        require(authorizedUpdaters[msg.sender], "Not authorized to update");
        require(productOwner != address(0), "Invalid owner address");
        require(bytes(productId).length > 0, "Product ID cannot be empty");

        products[productId] = ProductInfo({
            price: price,
            owner: productOwner,
            exists: true
        });

        emit ProductInfoUpdated(productId, price, productOwner);
    }

    /**
     * @dev 批量更新商品信息
     * @param productIds 商品ID数组
     * @param prices 价格数组
     * @param productOwners 所有者地址数组
     */
    function batchUpdateProductInfo(
        string[] calldata productIds,
        uint256[] calldata prices,
        address[] calldata productOwners
    ) external {
        // 只有授权更新者可以调用此函数
        require(authorizedUpdaters[msg.sender], "Not authorized to update");
        require(
            productIds.length == prices.length &&
                prices.length == productOwners.length,
            "Array lengths must match"
        );

        for (uint i = 0; i < productIds.length; i++) {
            require(productOwners[i] != address(0), "Invalid owner address");
            require(
                bytes(productIds[i]).length > 0,
                "Product ID cannot be empty"
            );

            products[productIds[i]] = ProductInfo({
                price: prices[i],
                owner: productOwners[i],
                exists: true
            });

            emit ProductInfoUpdated(productIds[i], prices[i], productOwners[i]);
        }
    }

    /**
     * @dev 删除商品信息
     * @param productId 商品ID
     */
    function removeProductInfo(string calldata productId) external {
        // 只有授权更新者可以调用此函数
        require(authorizedUpdaters[msg.sender], "Not authorized to update");
        require(products[productId].exists, "Product not found");

        delete products[productId];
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

    /**
     * @dev 检查商品是否存在
     * @param productId 商品ID
     * @return 是否存在
     */
    function productExists(
        string calldata productId
    ) external view returns (bool) {
        return products[productId].exists;
    }
}
