// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@chainlink/contracts/src/v0.8/functions/v1_0_0/interfaces/IFunctionsClient.sol";
import "@chainlink/contracts/src/v0.8/functions/v1_0_0/interfaces/IFunctionsRouter.sol";
import "@chainlink/contracts/src/v0.8/functions/v1_0_0/libraries/FunctionsRequest.sol";
import "@chainlink/contracts/src/v0.8/shared/access/ConfirmedOwner.sol";
import "../PaymentContract.sol";

/**
 * @title ProductOracleChainlink
 * @dev 使用Chainlink Functions实现的商品预言机
 */
contract ProductOracleChainlink is
    IFunctionsClient,
    ConfirmedOwner,
    IProductOracle
{
    using FunctionsRequest for FunctionsRequest.Request;

    // Chainlink Functions 配置
    bytes32 public donId;
    uint64 public subscriptionId;
    uint32 public gasLimit;
    IFunctionsRouter public router;

    // 商品信息结构
    struct ProductInfo {
        uint256 price;
        address owner;
        bool exists;
    }

    // 商品ID到商品信息的映射
    mapping(string => ProductInfo) private products;

    // 回调函数的请求ID到商品ID的映射
    mapping(bytes32 => string) private requestIdToProductId;

    // 事件
    event RequestSent(bytes32 indexed requestId);
    event RequestFulfilled(bytes32 indexed requestId);
    event ProductInfoRequested(bytes32 indexed requestId, string productId);
    event ProductInfoUpdated(string productId, uint256 price, address owner);

    /**
     * @dev 构造函数
     * @param _router Chainlink Functions Router地址
     * @param _donId Chainlink DON ID
     */
    constructor(address _router, bytes32 _donId) ConfirmedOwner(msg.sender) {
        router = IFunctionsRouter(_router);
        donId = _donId;
        gasLimit = 1000000; // 增加默认gas限制
    }

    /**
     * @dev 设置Chainlink Functions订阅ID
     * @param _subscriptionId Chainlink订阅ID
     */
    function setSubscriptionId(uint64 _subscriptionId) external onlyOwner {
        subscriptionId = _subscriptionId;
    }

    /**
     * @dev 设置gas限制
     * @param _gasLimit 新的gas限制
     */
    function setGasLimit(uint32 _gasLimit) external onlyOwner {
        gasLimit = _gasLimit;
    }

    /**
     * @dev 手动设置商品信息（用于测试或紧急情况）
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
     * @dev 请求更新商品信息
     * @param productId 商品ID
     * @param source JavaScript源代码
     * @param args 传递给源代码的参数
     * @param secrets 加密的秘密信息（可选）
     */
    function requestProductInfo(
        string calldata productId,
        string calldata source,
        string[] calldata args,
        bytes calldata secrets
    ) external onlyOwner returns (bytes32 requestId) {
        // 验证参数
        require(bytes(productId).length > 0, "Product ID cannot be empty");
        require(bytes(source).length > 0, "Source code cannot be empty");
        require(subscriptionId > 0, "Subscription ID not set");

        FunctionsRequest.Request memory req;
        req.initializeRequestForInlineJavaScript(source);

        if (args.length > 0) {
            req.setArgs(args);
        }

        if (secrets.length > 0) {
            req.addSecretsReference(secrets);
        }

        bytes memory encodedRequest = req.encodeCBOR();

        try
            router.sendRequest(
                subscriptionId,
                encodedRequest,
                FunctionsRequest.REQUEST_DATA_VERSION,
                gasLimit,
                donId
            )
        returns (bytes32 id) {
            requestId = id;
            requestIdToProductId[requestId] = productId;

            emit RequestSent(requestId);
            emit ProductInfoRequested(requestId, productId);
            return requestId;
        } catch Error(string memory reason) {
            revert(string(abi.encodePacked("Router error: ", reason)));
        } catch {
            revert("Unknown router error");
        }
    }

    /**
     * @dev Chainlink Functions回调函数
     * @param requestId 请求ID
     * @param response 响应数据
     * @param err 错误信息
     */
    function handleOracleFulfillment(
        bytes32 requestId,
        bytes memory response,
        bytes memory err
    ) external override {
        // 验证调用者是否为router
        require(msg.sender == address(router), "Only router can fulfill");

        string memory productId = requestIdToProductId[requestId];
        require(bytes(productId).length > 0, "Request not found");

        if (err.length > 0) {
            // 处理错误情况
            emit RequestFulfilled(requestId);
            return;
        }

        // 确保响应数据长度正确 (uint256 + address = 32 + 20 = 52 bytes)
        require(response.length >= 52, "Invalid response length");

        // 解析响应数据
        uint256 price;
        address owner;

        // 从response中提取price (前32字节)
        assembly {
            price := mload(add(response, 32))
        }

        // 从response中提取owner (后20字节)
        bytes memory ownerBytes = new bytes(20);
        for (uint i = 0; i < 20; i++) {
            ownerBytes[i] = response[i + 32];
        }
        assembly {
            owner := mload(add(ownerBytes, 20))
        }

        require(owner != address(0), "Invalid owner address");

        // 更新商品信息
        products[productId] = ProductInfo({
            price: price,
            owner: owner,
            exists: true
        });

        emit RequestFulfilled(requestId);
        emit ProductInfoUpdated(productId, price, owner);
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
